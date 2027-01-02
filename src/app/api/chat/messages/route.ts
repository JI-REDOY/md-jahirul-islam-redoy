import { NextRequest, NextResponse } from "next/server";
import { COLLECTIONS, getDb, isDbConfigured } from "@/lib/db";
import { getClientMeta } from "@/lib/auth";
import { sendLiveChatAlert } from "@/lib/telegram";
import {
    authorizeVisitorToken,
    buildIpHistoryList,
    checkChatRateLimit,
    cleanupThreadImages,
    ensureChatIndexes,
    findThreadByIdOrMerged,
    messagePreviewText,
    toMessageDTO,
    toThreadDTO,
    visitorSendSchema,
} from "@/lib/live-chat";

export async function GET(req: NextRequest) {
    if (!isDbConfigured()) {
        return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
    }

    const reqThreadId = req.nextUrl.searchParams.get("threadId")?.trim() || "";
    const afterRaw = req.nextUrl.searchParams.get("after")?.trim() || "";
    const markRead = req.nextUrl.searchParams.get("read") === "1";
    const rawToken = req.headers.get("x-chat-token")?.trim() || "";

    if (!reqThreadId || !rawToken) {
        return NextResponse.json({ error: "Missing chat credentials." }, { status: 401 });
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

    const threadId = String(thread.threadId || reqThreadId);
    const query: Record<string, unknown> = { threadId };

    let minDate: Date | null = authCheck.since ?? null;
    if (afterRaw) {
        const afterDate = new Date(afterRaw);
        if (!Number.isNaN(afterDate.getTime())) {
            minDate = minDate && minDate > afterDate ? minDate : afterDate;
        }
    }
    if (minDate) {
        // Use $gte + client ID dedup so two messages arriving in the same millisecond are never dropped
        query.createdAt = { $gte: minDate };
    }

    let docs;
    if (afterRaw) {
        docs = await db
            .collection(COLLECTIONS.chatMessages)
            .find(query)
            .sort({ createdAt: 1 })
            .limit(120)
            .toArray();
    } else {
        // Full reload: always fetch the NEWEST 120 messages and reverse to chronological order
        docs = await db
            .collection(COLLECTIONS.chatMessages)
            .find(query)
            .sort({ createdAt: -1 })
            .limit(120)
            .toArray();
        docs.reverse();
    }

    if (markRead && (typeof thread.unreadByVisitor === "number" ? thread.unreadByVisitor : 0) > 0) {
        await db
            .collection(COLLECTIONS.chatThreads)
            .updateOne({ threadId }, { $set: { unreadByVisitor: 0 } });
    }

    return NextResponse.json({
        ok: true,
        thread: toThreadDTO(thread, false),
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

    const { ip, ua } = getClientMeta(req);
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

    const { threadId: reqThreadId, text, imageUrl, imageWidth, imageHeight } = parsed.data;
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

    const threadId = String(thread.threadId || reqThreadId);
    const now = new Date();
    const msgDoc: Record<string, unknown> = {
        threadId,
        sender: "visitor" as const,
        text: text.trim(),
        createdAt: now,
    };
    if (imageUrl) {
        msgDoc.imageUrl = imageUrl;
        if (imageWidth) msgDoc.imageWidth = imageWidth;
        if (imageHeight) msgDoc.imageHeight = imageHeight;
    }

    const insertRes = await db.collection(COLLECTIONS.chatMessages).insertOne(msgDoc);
    // Keep track of every unique IP sending under this email (index 0 = active latest IP)
    const seedHistory = buildIpHistoryList(
        thread.ipHistory,
        typeof thread.ip === "string" && thread.ip.trim()
            ? {
                  ip: thread.ip,
                  ua: typeof thread.ua === "string" ? thread.ua : undefined,
                  lastSeenAt:
                      thread.updatedAt instanceof Date
                          ? thread.updatedAt
                          : String(thread.updatedAt || thread.createdAt || ""),
              }
            : undefined
    );
    const nextIpHistory = buildIpHistoryList(seedHistory, { ip, ua, lastSeenAt: now });

    await db.collection(COLLECTIONS.chatThreads).updateOne(
        { threadId },
        {
            $set: {
                status: "open",
                lastMessageText: messagePreviewText(text, imageUrl),
                lastSender: "visitor",
                unreadByVisitor: 0,
                updatedAt: now,
                ip,
                ua,
                ipHistory: nextIpHistory,
            },
            $inc: { unreadByAdmin: 1 },
        }
    );

    void sendLiveChatAlert({
        name: String(thread.name || "Visitor"),
        email: String(thread.email || ""),
        text,
        imageUrl,
        isNew: false,
    }).catch(() => {});

    return NextResponse.json({
        ok: true,
        threadId,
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

    const reqThreadId = req.nextUrl.searchParams.get("threadId")?.trim() || "";
    const rawToken = req.headers.get("x-chat-token")?.trim() || "";
    if (!reqThreadId || !rawToken) {
        return NextResponse.json({ error: "Missing chat credentials." }, { status: 401 });
    }

    await ensureChatIndexes();
    const db = await getDb();
    const thread = await findThreadByIdOrMerged(db, reqThreadId);
    if (!thread) {
        return NextResponse.json({ ok: true, deleted: false });
    }

    const authCheck = authorizeVisitorToken(rawToken, thread);
    if (!authCheck.ok) {
        return NextResponse.json({ error: "Unauthorized chat session." }, { status: 401 });
    }

    const threadId = String(thread.threadId || reqThreadId);
    await cleanupThreadImages(db, threadId);
    await Promise.all([
        db.collection(COLLECTIONS.chatMessages).deleteMany({ threadId }),
        db.collection(COLLECTIONS.chatThreads).deleteOne({ threadId }),
    ]);

    return NextResponse.json({ ok: true, deleted: true });
}
