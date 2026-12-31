import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { getClientMeta, logAuditEvent, requireAdminApi } from "@/lib/auth";
import { classifyScreenshotWithVision } from "@/lib/ai";
import { uploadBufferToCloudinary } from "@/lib/cloudinary";
import { COLLECTIONS, getDb } from "@/lib/db";
import { detectImageMime } from "@/lib/validation";

const MAX_BYTES = 5 * 1024 * 1024;

const DEVICE_TARGETS = {
    desktop: { w: 1440, h: 900 },
    tablet: { w: 1024, h: 768 },
    mobile: { w: 540, h: 1170 },
} as const;

function rgbToHex(r: number, g: number, b: number): string {
    return `#${[r, g, b].map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0")).join("")}`;
}

export async function POST(req: NextRequest) {
    const auth = await requireAdminApi(req);
    if (!auth.ok) return auth.response;

    try {
        const form = await req.formData();
        const file = form.get("file");
        const forcedSlot = String(form.get("slot") || "auto");

        if (!(file instanceof File)) {
            return NextResponse.json({ error: "No screenshot provided." }, { status: 400 });
        }

        const rawBuf = Buffer.from(await file.arrayBuffer());
        if (rawBuf.length > MAX_BYTES) {
            return NextResponse.json({ error: "Max screenshot size is 5MB." }, { status: 400 });
        }

        const detected = detectImageMime(rawBuf);
        if (!detected || detected === "pdf") {
            return NextResponse.json(
                { error: "Only PNG, JPEG, or WebP screenshots are allowed." },
                { status: 400 }
            );
        }

        const rotated = await sharp(rawBuf).rotate().toBuffer();
        const meta = await sharp(rotated).metadata();
        const origW = meta.width || 1280;
        const origH = meta.height || 800;
        const ratio = origW / Math.max(1, origH);

        const aspectDevice: "desktop" | "tablet" | "mobile" =
            ratio < 0.72 ? "mobile" : ratio < 1.38 ? "tablet" : "desktop";

        // Fast deterministic top-bar pixel color sample
        const topStrip = await sharp(rotated)
            .extract({
                left: 0,
                top: 0,
                width: origW,
                height: Math.max(2, Math.min(24, Math.round(origH * 0.03))),
            })
            .resize(16, 1)
            .raw()
            .toBuffer();

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        const ch = topStrip.length / 16;
        for (let i = 0; i < 16; i++) {
            rSum += topStrip[i * ch];
            gSum += topStrip[i * ch + 1];
            bSum += topStrip[i * ch + 2];
        }
        const rAvg = rSum / 16;
        const gAvg = gSum / 16;
        const bAvg = bSum / 16;
        const pixelBgHex = rgbToHex(rAvg, gAvg, bAvg);
        const lum = (0.299 * rAvg + 0.587 * gAvg + 0.114 * bAvg) / 255;
        const pixelDarkText = lum > 0.6;

        // Compact preview sent to Gemini Vision
        const previewBuf = await sharp(rotated)
            .resize(720, 720, { fit: "inside", withoutEnlargement: true })
            .webp({ quality: 75 })
            .toBuffer();

        const vision = await classifyScreenshotWithVision(
            previewBuf.toString("base64"),
            "image/webp",
            aspectDevice,
            pixelBgHex,
            pixelDarkText
        );

        const finalDevice: "desktop" | "tablet" | "mobile" =
            forcedSlot === "desktop" || forcedSlot === "tablet" || forcedSlot === "mobile"
                ? forcedSlot
                : vision.device;

        const target = DEVICE_TARGETS[finalDevice];
        const optimized = await sharp(rotated)
            .resize(target.w, target.h, { fit: "cover", position: "top" })
            .webp({ quality: 86 })
            .toBuffer();

        const asset = await uploadBufferToCloudinary(optimized, {
            folder: `projects/${finalDevice}`,
            resourceType: "image",
            format: "webp",
        });

        const db = await getDb();
        await db.collection(COLLECTIONS.media).insertOne({
            ...asset,
            folder: `projects/${finalDevice}`,
            slot: finalDevice,
            originalName: file.name.slice(0, 120),
            createdAt: new Date(),
        });

        const { ip, ua } = getClientMeta(req);
        await logAuditEvent(
            "AI_IMAGE_AUTOFIT",
            `Auto-fitted ${finalDevice} (${target.w}x${target.h}, bg=${vision.statusBarBg})`,
            ip,
            ua
        );

        return NextResponse.json({
            ok: true,
            asset,
            analysis: {
                device: finalDevice,
                detectedDevice: vision.device,
                statusBarBg: vision.statusBarBg,
                statusBarDarkText: vision.statusBarDarkText,
                summary: vision.summary,
                usedAi: vision.usedAi,
                originalDimensions: `${origW}×${origH}`,
                outputDimensions: `${target.w}×${target.h}`,
            },
        });
    } catch (err) {
        console.error("[ai/analyze-image]", err);
        return NextResponse.json({ error: "Screenshot analysis failed." }, { status: 500 });
    }
}
