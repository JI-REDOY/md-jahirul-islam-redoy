import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { getClientMeta, logAuditEvent, requireAdminApi } from "@/lib/auth";
import { uploadBufferToCloudinary } from "@/lib/cloudinary";
import { COLLECTIONS, getDb } from "@/lib/db";
import { detectImageMime } from "@/lib/validation";
import { removeSolidBgServer } from "@/lib/bg-remove-server";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB
const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10MB

const SLOT_SPECS: Record<string, { w: number; h: number; fit: "cover" | "inside" | "contain" }> = {
    desktop: { w: 1440, h: 900, fit: "cover" },
    tablet: { w: 1024, h: 768, fit: "cover" },
    mobile: { w: 540, h: 1170, fit: "cover" },
    portrait: { w: 1200, h: 1500, fit: "inside" },
    logo: { w: 512, h: 512, fit: "inside" },
    qr: { w: 512, h: 512, fit: "contain" },
    favicon: { w: 128, h: 128, fit: "contain" },
    chat: { w: 1400, h: 1400, fit: "inside" },
};

export async function POST(req: NextRequest) {
    const auth = await requireAdminApi(req);
    if (!auth.ok) return auth.response;

    try {
        const form = await req.formData();
        const file = form.get("file");
        const folder = String(form.get("folder") || "misc").replace(/[^a-z0-9-_]/gi, "");
        const slot = String(form.get("slot") || "raw");
        const removeBgFlag = String(form.get("removeBg") || "auto");

        if (!(file instanceof File)) {
            return NextResponse.json({ error: "No file uploaded." }, { status: 400 });
        }

        const rawBuf = Buffer.from(await file.arrayBuffer());
        const detected = detectImageMime(rawBuf);
        if (!detected) {
            return NextResponse.json(
                { error: "Unsupported file type. Allowed: PNG, JPEG, WebP, PDF." },
                { status: 400 }
            );
        }

        let uploaded;
        if (detected === "pdf") {
            if (rawBuf.length > MAX_PDF_BYTES) {
                return NextResponse.json({ error: "PDF max size is 10MB." }, { status: 400 });
            }
            uploaded = await uploadBufferToCloudinary(rawBuf, {
                folder: folder || "cv",
                resourceType: "raw",
                format: "pdf",
            });
        } else {
            if (rawBuf.length > MAX_IMAGE_BYTES) {
                return NextResponse.json({ error: "Image max size is 5MB." }, { status: 400 });
            }

            // Auto background removal for cutout slots (NEVER touch QR, screenshots, or certificates!)
            let processedBuf: Buffer = rawBuf;
            let bgRemoved = false;
            if (
                (slot === "logo" && removeBgFlag !== "false") ||
                (slot === "favicon" && removeBgFlag === "true")
            ) {
                const resBg = await removeSolidBgServer(rawBuf, { tolerance: 38, trim: true, pad: 12 });
                processedBuf = resBg.buffer;
                bgRemoved = resBg.removed;
            } else if (slot === "portrait" && removeBgFlag === "server-fallback") {
                const resBg = await removeSolidBgServer(rawBuf, { tolerance: 46, trim: false });
                processedBuf = resBg.buffer;
                bgRemoved = resBg.removed;
            }

            // Re-encode via sharp to strip EXIF & payloads and optimize to crisp WebP/PNG
            const spec = SLOT_SPECS[slot];
            let pipeline = sharp(processedBuf).rotate();
            if (spec) {
                pipeline = pipeline.resize(spec.w, spec.h, {
                    fit: spec.fit,
                    position: slot === "mobile" || slot === "desktop" || slot === "tablet" ? "top" : "centre",
                    background:
                        slot === "qr"
                            ? { r: 255, g: 255, b: 255, alpha: 1 }
                            : { r: 0, g: 0, b: 0, alpha: 0 },
                    withoutEnlargement: spec.fit === "inside",
                });
            } else {
                pipeline = pipeline.resize(1600, 1600, { fit: "inside", withoutEnlargement: true });
            }

            const keepPng =
                slot === "logo" || slot === "qr" || slot === "favicon" || slot === "portrait";
            const outBuf = keepPng
                ? await pipeline.png({ compressionLevel: 9 }).toBuffer()
                : await pipeline.webp({ quality: 86 }).toBuffer();

            uploaded = await uploadBufferToCloudinary(outBuf, {
                folder: folder || "images",
                resourceType: "image",
                format: keepPng ? "png" : "webp",
            });

            const db = await getDb();
            await db.collection(COLLECTIONS.media).insertOne({
                ...uploaded,
                folder,
                slot,
                bgRemoved,
                originalName: file.name.slice(0, 120),
                createdAt: new Date(),
            });

            const { ip, ua } = getClientMeta(req);
            await logAuditEvent(
                "UPLOAD_MEDIA",
                `Uploaded ${detected} (${slot}${bgRemoved ? ", bg removed" : ""}) -> ${folder}`,
                ip,
                ua
            );
            return NextResponse.json({ ok: true, asset: uploaded, bgRemoved });
        }

        const db = await getDb();
        await db.collection(COLLECTIONS.media).insertOne({
            ...uploaded,
            folder,
            slot,
            originalName: file.name.slice(0, 120),
            createdAt: new Date(),
        });

        const { ip, ua } = getClientMeta(req);
        await logAuditEvent("UPLOAD_MEDIA", `Uploaded ${detected} (${slot}) -> ${folder}`, ip, ua);
        return NextResponse.json({ ok: true, asset: uploaded });
    } catch (err) {
        console.error("[admin/upload]", err);
        return NextResponse.json({ error: "Upload failed." }, { status: 500 });
    }
}
