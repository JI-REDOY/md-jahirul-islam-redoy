import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { COLLECTIONS, getDb, isDbConfigured } from "@/lib/db";
import { getClientMeta } from "@/lib/auth";
import { isCloudinaryConfigured, uploadBufferToCloudinary } from "@/lib/cloudinary";
import { detectImageMime } from "@/lib/validation";
import {
    authorizeVisitorToken,
    checkChatRateLimit,
    ensureChatIndexes,
    findThreadByIdOrMerged,
} from "@/lib/live-chat";

const MAX_CHAT_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB raw limit

export async function POST(req: NextRequest) {
    if (!isDbConfigured() || !isCloudinaryConfigured()) {
        return NextResponse.json(
            { error: "Image upload is temporarily unavailable." },
            { status: 503 }
        );
    }

    const rawToken = req.headers.get("x-chat-token")?.trim() || "";
    if (!rawToken) {
        return NextResponse.json({ error: "Missing chat session token." }, { status: 401 });
    }

    const { ip } = getClientMeta(req);
    const allowed = await checkChatRateLimit(`img:${ip}`, 10, 10 * 60 * 1000);
    if (!allowed) {
        return NextResponse.json(
            { error: "Too many images uploaded recently. Please wait a bit." },
            { status: 429 }
        );
    }

    let form: FormData;
    try {
        form = await req.formData();
    } catch {
        return NextResponse.json({ error: "Invalid upload payload." }, { status: 400 });
    }

    const reqThreadId = String(form.get("threadId") || "").trim();
    const file = form.get("file");

    if (!reqThreadId) {
        return NextResponse.json({ error: "Missing chat thread." }, { status: 400 });
    }
    if (!(file instanceof File)) {
        return NextResponse.json({ error: "No image file provided." }, { status: 400 });
    }

    await ensureChatIndexes();
    const db = await getDb();
    const thread = await findThreadByIdOrMerged(db, reqThreadId);
    if (!thread) {
        return NextResponse.json({ error: "Chat session not found." }, { status: 404 });
    }
    const authCheck = authorizeVisitorToken(rawToken, thread);
    if (!authCheck.ok) {
        return NextResponse.json({ error: "Unauthorized chat session." }, { status: 401 });
    }

    const rawBuf = Buffer.from(await file.arrayBuffer());
    if (rawBuf.length > MAX_CHAT_IMAGE_BYTES) {
        return NextResponse.json({ error: "Image max size is 5MB." }, { status: 400 });
    }

    const detected = detectImageMime(rawBuf);
    if (detected !== "png" && detected !== "jpeg" && detected !== "webp") {
        return NextResponse.json(
            { error: "Only PNG, JPEG, or WebP images are allowed." },
            { status: 400 }
        );
    }

    try {
        // Re-encode to WebP & strip EXIF metadata for safety and fast loading
        const optimized = await sharp(rawBuf)
            .rotate()
            .resize(1400, 1400, { fit: "inside", withoutEnlargement: true })
            .webp({ quality: 82 })
            .toBuffer({ resolveWithObject: true });

        const uploaded = await uploadBufferToCloudinary(optimized.data, {
            folder: "live-chat",
            resourceType: "image",
            format: "webp",
        });

        await db.collection(COLLECTIONS.media).insertOne({
            ...uploaded,
            folder: "live-chat",
            slot: "chat",
            threadId: String(thread.threadId || reqThreadId),
            originalName: file.name.slice(0, 120),
            createdAt: new Date(),
        });

        return NextResponse.json({
            ok: true,
            image: {
                url: uploaded.url,
                width: optimized.info.width,
                height: optimized.info.height,
                bytes: uploaded.bytes,
            },
        });
    } catch (err) {
        console.error("[chat/upload]", err);
        return NextResponse.json({ error: "Could not upload image. Try again." }, { status: 500 });
    }
}
