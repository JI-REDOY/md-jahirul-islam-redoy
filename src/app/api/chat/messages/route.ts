import { NextRequest, NextResponse } from "next/server";
import { COLLECTIONS, getDb, isDbConfigured } from "@/lib/db";
import { getClientMeta } from "@/lib/auth";
import { sendLiveChatAlert } from "@/lib/telegram";
import {
    checkChatRateLimit,
    ensureChatIndexes,
    toMessageDTO,
    toThreadDTO,
    verifyVisitorToken,
    visitorSendSchema,
} from "@/lib/live-chat";

export async function GET(req: NextRequest) {
    if (!isDbConfigured()) {
        return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
    }

    const threadId = req.nextUrl.searchParams.get("threadId")?.trim() || "";
    const afterRaw = req.nextUrl.searchParams.get("after")?.trim() || "";
    const markRead = req.nextUrl.searchParams.get("read") === "1";
    const rawToken = req.headers.get("x-chat-token")?.trim() || "";

    if (!threadId || !rawToken) {
        return NextResponse.json({ error: "Missing chat credentials." }, { status: 401 });
    }

    await ensureChatIndexes();
    const db = await getDb();
    const thread = await db.collection(COLLECTIONS.chatThreads).findOne({ threadId });
    if (!thread) {
        return NextResponse.json({ error: "Chat session not found." }, { status: 404 });
    }

    const storedHash = typeof thread.visitorTokenHash === "string" ? thread.visitorTokenHash : "";
    if (!verifyVisitorToken(rawToken, storedHash)) {
        return NextResponse.json({ error: "Unauthorized chat session." }, { status: 401 });
    }

    const query: Record<string, unknown> = { threadId };
    if (afterRaw) {
        const afterDate = new Date(afterRaw);
        if (!Number.isNaN(afterDate.getTime())) {
            query.createdAt = { $gt: afterDate };
        }
    }

    const docs = await db
        .collection(COLLECTIONS.chatMessages)
        .find(query)
        .sort({ createdAt: 1 })
        .limit(120)
        .toArray();

    if (markRead && (typeof thread.unreadByVisitor === "number" ? thread.unreadByVisitor : 0) > 0) {
        await db
            .collection(COLLECTIONS.chatThreads)
            .updateOne({ threadId }, { $set: { unreadByVisitor: 0 } });
    }

    return NextResponse.json({
        ok: true,
        thread: toThreadDTO(thread as Record<string, unknown>, false),
        messages: docs.map((d) => toMessageDTO(d as Record<string, unknown>)),
    });
}

export async function POST(req: NextRequest) {
    if (!isDbConfigured()) {
        return NextResponse.json(
            { error: "Live chat database is temporarily unavailable." },
            { status: 503 }
        );
    }

    const rawToken = req.headers.get("x-chat-token")?.trim() || "";
    if (!rawToken) {
        return NextResponse.json({ error: "Missing chat session token." }, { status: 401 });
    }

    const { ip } = getClientMeta(req);
    const allowed = await checkChatRateLimit(`msg:${ip}`, 20, 60 * 1000);
    if (!allowed) {
        return NextResponse.json(
            { error: "Slow down a second — too many messages sent in a row." },
            { status: 429 }
        );
    }

    let rawBody: unknown;
    try {
        rawBody = await req.json();
    } catch {
        return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }

    const parsed = visitorSendSchema.safeParse(rawBody);
    if (!parsed.success) {
        return NextResponse.json(
            { error: parsed.error.issues[0]?.message || "Invalid message." },
            { status: 400 }
        );
    }

    const { threadId, text } = parsed.data;
    await ensureChatIndexes();
    const db = await getDb();
    const thread = await db.collection(COLLECTIONS.chatThreads).findOne({ threadId });
    if (!thread) {
        return NextResponse.json({ error: "Chat session not found." }, { status: 404 });
    }

    const storedHash = typeof thread.visitorTokenHash === "string" ? thread.visitorTokenHash : "";
    if (!verifyVisitorToken(rawToken, storedHash)) {
        return NextResponse.json({ error: "Unauthorized chat session." }, { status: 401 });
    }

    const now = new Date();
    const msgDoc = {
        threadId,
        sender: "visitor" as const,
        text,
        createdAt: now,
    };

    const insertRes = await db.collection(COLLECTIONS.chatMessages).insertOne(msgDoc);
    await db.collection(COLLECTIONS.chatThreads).updateOne(
        { threadId },
        {
            $set: {
                status: "open",
                lastMessageText: text.slice(0, 180),
                lastSender: "visitor",
                unreadByVisitor: 0,
                updatedAt: now,
            },
            $inc: { unreadByAdmin: 1 },
        }
    );

    void sendLiveChatAlert({
        name: String(thread.name || "Visitor"),
        email: String(thread.email || ""),
        text,
        isNew: false,
    }).catch(() => {});

    return NextResponse.json({
        ok: true,
        status: "open",
        message: toMessageDTO({ ...msgDoc, _id: insertRes.insertedId }),
    });
}

export async function DELETE(req: NextRequest) {
    if (!isDbConfigured()) {
        return NextResponse.json(
            { error: "Live chat database is temporarily unavailable." },
            { status: 503 }
        );
    }

    const threadId = req.nextUrl.searchParams.get("threadId")?.trim() || "";
    const rawToken = req.headers.get("x-chat-token")?.trim() || "";
    if (!threadId || !rawToken) {
        return NextResponse.json({ error: "Missing chat credentials." }, { status: 401 });
    }

    await ensureChatIndexes();
    const db = await getDb();
    const thread = await db.collection(COLLECTIONS.chatThreads).findOne({ threadId });
    if (!thread) {
        return NextResponse.json({ ok: true, deleted: false });
    }

    const storedHash = typeof thread.visitorTokenHash === "string" ? thread.visitorTokenHash : "";
    if (!verifyVisitorToken(rawToken, storedHash)) {
        return NextResponse.json({ error: "Unauthorized chat session." }, { status: 401 });
    }

    await Promise.all([
        db.collection(COLLECTIONS.chatMessages).deleteMany({ threadId }),
        db.collection(COLLECTIONS.chatThreads).deleteOne({ threadId }),
    ]);

    return NextResponse.json({ ok: true, deleted: true });
}
