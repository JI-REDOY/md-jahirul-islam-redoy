import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { getClientMeta, logAuditEvent, requireAdminApi } from "@/lib/auth";
import { uploadBufferToCloudinary } from "@/lib/cloudinary";
import { detectImageMime } from "@/lib/validation";

const MAX_BYTES = 5 * 1024 * 1024; // 5MB

function clamp(n: number, min: number, max: number): number {
    return n < min ? min : n > max ? max : n;
}

/**
 * Automatic Handwritten Signature Background Remover:
 * - Samples the border ring luminance to adapt cleanly to white, cream, or shadowed phone photos
 * - Uses a smooth anti-aliased alpha curve so pen strokes stay crisp without jagged halos
 * - Preserves already-transparent PNGs
 * - Recolors ink to crisp pure white (#ffffff) for dark anodized metal ID cards
 * - Trims extra whitespace and uploads lossless transparent PNG to Cloudinary
 */
export async function POST(req: NextRequest) {
    const auth = await requireAdminApi(req);
    if (!auth.ok) return auth.response;

    try {
        const form = await req.formData();
        const file = form.get("file");
        const rawSensitivity = Number(form.get("sensitivity") ?? 24);
        const sensitivity = Number.isFinite(rawSensitivity)
            ? clamp(rawSensitivity, 8, 65)
            : 24;

        if (!(file instanceof File)) {
            return NextResponse.json({ error: "No signature image uploaded." }, { status: 400 });
        }

        const rawBuf = Buffer.from(await file.arrayBuffer());
        if (rawBuf.length > MAX_BYTES) {
            return NextResponse.json({ error: "Image max size is 5MB." }, { status: 400 });
        }

        const detected = detectImageMime(rawBuf);
        if (!detected || detected === "pdf") {
            return NextResponse.json(
                { error: "Allowed formats: PNG, JPEG, WebP." },
                { status: 400 }
            );
        }

        const { data, info } = await sharp(rawBuf)
            .rotate()
            .resize(1000, 420, { fit: "inside", withoutEnlargement: false })
            .ensureAlpha()
            .raw()
            .toBuffer({ resolveWithObject: true });

        const { width, height, channels } = info;
        const borderAlphas: number[] = [];
        const borderLums: number[] = [];

        const sampleBorder = (x: number, y: number) => {
            const idx = (y * width + x) * channels;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];
            const a = data[idx + 3];
            borderAlphas.push(a);
            if (a > 200) {
                borderLums.push(0.299 * r + 0.587 * g + 0.114 * b);
            }
        };

        for (let x = 0; x < width; x += Math.max(1, Math.floor(width / 80))) {
            sampleBorder(x, 0);
            sampleBorder(x, height - 1);
        }
        for (let y = 0; y < height; y += Math.max(1, Math.floor(height / 40))) {
            sampleBorder(0, y);
            sampleBorder(width - 1, y);
        }

        const transparentBorderCount = borderAlphas.filter((a) => a < 180).length;
        const alreadyTransparent =
            borderAlphas.length > 0 && transparentBorderCount / borderAlphas.length > 0.3;

        const out = Buffer.alloc(width * height * 4);
        let keptPixels = 0;

        if (alreadyTransparent) {
            // Preserve existing alpha cleanly, recolor ink to crisp white for dark metal ID card
            for (let i = 0; i < width * height; i++) {
                const idx = i * channels;
                const o = i * 4;
                const a = data[idx + 3];
                out[o] = 255;
                out[o + 1] = 255;
                out[o + 2] = 255;
                out[o + 3] = a;
                if (a > 40) keptPixels += 1;
            }
        } else {
            borderLums.sort((a, b) => a - b);
            const bgLum =
                borderLums.length > 0
                    ? borderLums[Math.floor(borderLums.length * 0.55)]
                    : 245;

            // Detect dark-on-light paper vs light-on-dark photo
            const isLightBg = bgLum >= 120;
            // Threshold in 0-255 luminance units: higher sensitivity => removes more faint shadows
            const lowCut = sensitivity * 1.45;
            const highCut = Math.max(lowCut + 28, sensitivity * 3.4);

            for (let i = 0; i < width * height; i++) {
                const idx = i * channels;
                const o = i * 4;
                const r = data[idx];
                const g = data[idx + 1];
                const b = data[idx + 2];
                const lum = 0.299 * r + 0.587 * g + 0.114 * b;
                // Also capture chromatic blue/black ink even on dim gray paper
                const sat = Math.max(r, g, b) - Math.min(r, g, b);
                const diff = (isLightBg ? bgLum - lum : lum - bgLum) + sat * 0.42;

                let norm = clamp((diff - lowCut) / (highCut - lowCut), 0, 1);
                // Smoothstep curve eliminates hazy paper halos while keeping crisp tapered strokes
                norm = norm * norm * (3 - 2 * norm);
                const alpha = Math.round(norm * 255);

                out[o] = 255;
                out[o + 1] = 255;
                out[o + 2] = 255;
                out[o + 3] = alpha;
                if (alpha > 40) keptPixels += 1;
            }
        }

        if (keptPixels < 20) {
            return NextResponse.json(
                {
                    error: "Signature ink could not be detected cleanly. Try lowering sensitivity or uploading a clearer photo.",
                },
                { status: 400 }
            );
        }

        // Trim transparent padding cleanly and add a crisp breathing border
        let pngBuf = await sharp(out, {
            raw: { width, height, channels: 4 },
        })
            .png({ compressionLevel: 9 })
            .toBuffer();

        try {
            pngBuf = await sharp(pngBuf)
                .trim({ threshold: 10 })
                .extend({
                    top: 16,
                    bottom: 16,
                    left: 22,
                    right: 22,
                    background: { r: 0, g: 0, b: 0, alpha: 0 },
                })
                .resize(640, 180, { fit: "inside", withoutEnlargement: true })
                .png({ compressionLevel: 9 })
                .toBuffer();
        } catch {
            // Keep untrimmed transparent PNG if trim finds edge-case bounds
        }

        const uploaded = await uploadBufferToCloudinary(pngBuf, {
            folder: "id-card-signature",
            resourceType: "image",
            format: "png",
        });

        const { ip, ua } = getClientMeta(req);
        await logAuditEvent(
            "UPLOAD_SIGNATURE",
            `Removed background (${alreadyTransparent ? "transparent" : "paper"}) & saved signature`,
            ip,
            ua
        );

        return NextResponse.json({
            ok: true,
            url: uploaded.url,
            mode: alreadyTransparent ? "already-transparent" : "auto-bg-removed",
            width: uploaded.width,
            height: uploaded.height,
        });
    } catch (err) {
        console.error("[admin/id-card/signature]", err);
        return NextResponse.json(
            { error: "Signature background removal failed." },
            { status: 500 }
        );
    }
}
