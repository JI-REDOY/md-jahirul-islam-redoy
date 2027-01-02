import { NextRequest, NextResponse } from "next/server";
import { COLLECTIONS, getDb, isDbConfigured } from "@/lib/db";
import { getClientMeta } from "@/lib/auth";
import { sendLiveChatAlert } from "@/lib/telegram";
import {
    authorizeVisitorToken,
    buildIpHistoryList,
    checkChatRateLimit,
    ensureChatIndexes,
    findThreadByIdOrMerged,
    getIpClearedAt,
    messagePreviewText,
    toMessageDTO,
    toThreadDTO,
    upsertClearedIpList,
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

    const { ip } = getClientMeta(req);
    const threadId = String(thread.threadId || reqThreadId);
    const query: Record<string, unknown> = {
        threadId,
        // Never leak admin-only system notices (like IP switch / delete events) or soft-deleted msgs to public!
        sender: { $in: ["visitor", "admin"] },
        deletedByVisitor: { $ne: true },
    };

    // If token is bound to a specific IP, isolate visitor messages to that IP only
    const scopedIp = authCheck.ip || ip;
    const hasDifferentTokenIp = Boolean(authCheck.ip && authCheck.ip !== ip);
    if (hasDifferentTokenIp) {
        query.$or = [{ sender: "admin" }, { senderIp: ip }];
    } else if (scopedIp) {
        query.$or = [
            { sender: "admin" },
            { senderIp: scopedIp },
            { senderIp: { $exists: false } },
        ];
    }

    const clearedAt = getIpClearedAt(thread, ip);
    let minDate: Date | null = authCheck.since ?? null;
    if (clearedAt) {
        minDate = minDate && minDate > clearedAt ? minDate : clearedAt;
    }
    if (afterRaw) {
        const afterDate = new Date(afterRaw);
        if (!Number.isNaN(afterDate.getTime())) {
            minDate = minDate && minDate > afterDate ? minDate : afterDate;
        }
    }
    if (minDate) {
        // Strictly after clearedAt so cleared messages never reappear on public poll
        query.createdAt = clearedAt && minDate.getTime() === clearedAt.getTime()
            ? { $gt: minDate }
            : { $gte: minDate };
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
    const previousActiveIp =
        typeof thread.ip === "string" && thread.ip.trim() ? thread.ip.trim() : "";
    const isIpSwitch = Boolean(previousActiveIp && previousActiveIp !== ip);

    // If visitor switched network/IP mid-conversation, drop an Admin-only system marker right above the new msg
    if (isIpSwitch) {
        await db.collection(COLLECTIONS.chatMessages).insertOne({
            threadId,
            sender: "system" as const,
            kind: "ip_switch",
            prevIp: previousActiveIp,
            newIp: ip,
            text: `New IP active: ${ip} (previous: ${previousActiveIp})`,
            createdAt: new Date(now.getTime() - 1),
        });
    }

    const msgDoc: Record<string, unknown> = {
        threadId,
        sender: "visitor" as const,
        senderIp: ip,
        text: text.trim(),
        createdAt: now,
    };
    if (imageUrl) {
        msgDoc.imageUrl = imageUrl;
        if (imageWidth) msgDoc.imageWidth = imageWidth;
        if (imageHeight) msgDoc.imageHeight = imageHeight;
    }

    const insertRes = await db.collection(COLLECTIONS.chatMessages).insertOne(msgDoc);
    const seedHistory = buildIpHistoryList(
        thread.ipHistory,
        previousActiveIp
            ? {
                  ip: previousActiveIp,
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
        text: isIpSwitch ? `[New IP: ${ip}] ${text}` : text,
        imageUrl,
        isNew: false,
    }).catch(() => {});

    return NextResponse.json({
        ok: true,
        threadId,
        status: "open",
        ipSwitched: isIpSwitch,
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
    const { ip } = getClientMeta(req);
    const now = new Date();

    // SOFT-DELETE ONLY THIS VISITOR IP'S MESSAGES — NEVER wipe the thread, other IPs, or Admin's copy!
    const legacyIpOwner =
        typeof thread.primaryIp === "string" && thread.primaryIp.trim()
            ? thread.primaryIp.trim()
            : typeof thread.ip === "string" && thread.ip.trim()
              ? thread.ip.trim()
              : "";
    const visitorMsgFilter: Record<string, unknown> =
        legacyIpOwner === ip
            ? {
                  threadId,
                  sender: "visitor",
                  deletedByVisitor: { $ne: true },
                  $or: [{ senderIp: ip }, { senderIp: { $exists: false } }],
              }
            : {
                  threadId,
                  sender: "visitor",
                  senderIp: ip,
                  deletedByVisitor: { $ne: true },
              };

    const softRes = await db.collection(COLLECTIONS.chatMessages).updateMany(visitorMsgFilter, {
        $set: {
            deletedByVisitor: true,
            deletedByVisitorAt: now,
        },
    });

    // Drop an Admin-only system marker so Redoy sees immediately which IP deleted their side
    await db.collection(COLLECTIONS.chatMessages).insertOne({
        threadId,
        sender: "system" as const,
        kind: "visitor_deleted",
        prevIp: ip,
        text: `Visitor deleted their chat (IP: ${ip})`,
        createdAt: now,
    });

    // Record clearedAt cutoff for THIS IP only (other IPs stay 100% untouched!)
    const nextClearedIps = upsertClearedIpList(thread.visitorClearedIps, ip, now);
    await db.collection(COLLECTIONS.chatThreads).updateOne(
        { threadId },
        {
            $set: {
                visitorClearedIps: nextClearedIps,
            },
        }
    );

    return NextResponse.json({
        ok: true,
        deleted: true,
        softDeletedCount: softRes.modifiedCount,
    });
}
