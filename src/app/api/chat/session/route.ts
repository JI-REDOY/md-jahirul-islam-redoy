import { NextRequest, NextResponse } from "next/server";
import { COLLECTIONS, getDb, isDbConfigured } from "@/lib/db";
import { getPortfolioBundleLive } from "@/lib/portfolio-data";
import { getClientMeta } from "@/lib/auth";
import { sendLiveChatAlert } from "@/lib/telegram";
import {
    checkChatRateLimit,
    createThreadCredentials,
    ensureChatIndexes,
    startChatSchema,
    toMessageDTO,
    toThreadDTO,
} from "@/lib/live-chat";

export async function POST(req: NextRequest) {
    if (!isDbConfigured()) {
        return NextResponse.json(
            { error: "Live chat database is temporarily unavailable. Please email directly." },
            { status: 503 }
        );
    }

    const bundle = await getPortfolioBundleLive();
    if (bundle.siteConfig.sections?.liveChat === false) {
        return NextResponse.json(
            { error: "Live chat is currently turned off. Please send an email instead." },
            { status: 403 }
        );
    }

    const { ip, ua } = getClientMeta(req);
    const allowed = await checkChatRateLimit(`new:${ip}`, 6, 60 * 60 * 1000);
    if (!allowed) {
        return NextResponse.json(
            { error: "Too many new chats started recently. Please wait a bit or send an email." },
            { status: 429 }
        );
    }

    let rawBody: unknown;
    try {
        rawBody = await req.json();
    } catch {
        return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }

    const parsed = startChatSchema.safeParse(rawBody);
    if (!parsed.success) {
        const firstErr = parsed.error.issues[0]?.message || "Invalid chat details.";
        return NextResponse.json({ error: firstErr }, { status: 400 });
    }

    const { name, email, message } = parsed.data;
    const { threadId, rawToken, tokenHash } = createThreadCredentials();
    const now = new Date();

    await ensureChatIndexes();
    const db = await getDb();

    const threadDoc = {
        threadId,
        visitorTokenHash: tokenHash,
        name,
        email: email.toLowerCase(),
        status: "open" as const,
        lastMessageText: message.slice(0, 180),
        lastSender: "visitor" as const,
        unreadByAdmin: 1,
        unreadByVisitor: 0,
        ip,
        ua,
        createdAt: now,
        updatedAt: now,
    };

    const msgDoc = {
        threadId,
        sender: "visitor" as const,
        text: message,
        createdAt: now,
    };

    await db.collection(COLLECTIONS.chatThreads).insertOne(threadDoc);
    const msgRes = await db.collection(COLLECTIONS.chatMessages).insertOne(msgDoc);

    // Non-blocking instant Telegram push alert so the owner sees it right away on mobile
    void sendLiveChatAlert({ name, email: email.toLowerCase(), text: message, isNew: true }).catch(
        () => {}
    );

    return NextResponse.json({
        ok: true,
        threadId,
        token: rawToken,
        thread: toThreadDTO(threadDoc, false),
        messages: [toMessageDTO({ ...msgDoc, _id: msgRes.insertedId })],
    });
}
