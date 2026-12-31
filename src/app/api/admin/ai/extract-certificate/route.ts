import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { requireAdminApi } from "@/lib/auth";
import { isCloudinaryConfigured, uploadBufferToCloudinary } from "@/lib/cloudinary";
import { extractCertificateWithVision } from "@/lib/ai";

export async function POST(req: NextRequest) {
    const auth = await requireAdminApi(req);
    if (!auth.ok) return auth.response;

    try {
        const fd = await req.formData();
        const file = fd.get("file");
        if (!(file instanceof File)) {
            return NextResponse.json({ error: "No certificate image provided." }, { status: 400 });
        }

        const rawBuf = Buffer.from(await file.arrayBuffer());
        // Optimize for crisp diploma readability while staying lightweight
        const webpBuf = await sharp(rawBuf)
            .rotate()
            .resize({ width: 1600, height: 1200, fit: "inside", withoutEnlargement: true })
            .webp({ quality: 88 })
            .toBuffer();

        const base64 = webpBuf.toString("base64");
        const extracted = await extractCertificateWithVision(base64, "image/webp");

        let url: string | null = null;
        if (isCloudinaryConfigured()) {
            const uploaded = await uploadBufferToCloudinary(webpBuf, {
                folder: "portfolio/certificates",
                resourceType: "image",
                format: "webp",
            });
            url = uploaded.url;
        }

        return NextResponse.json({
            ok: true,
            url,
            extracted,
        });
    } catch (err) {
        console.error("[ai/extract-certificate]", err);
        return NextResponse.json(
            { error: "Failed to process certificate image." },
            { status: 500 }
        );
    }
}
