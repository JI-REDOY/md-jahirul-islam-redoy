import { NextRequest, NextResponse } from "next/server";
import { COLLECTIONS, getDb, isDbConfigured } from "@/lib/db";
import { getClientMeta } from "@/lib/auth";
import { sendLiveChatAlert } from "@/lib/telegram";
import {
    authorizeVisitorToken,
    buildIpHistoryList,
    checkChatRateLimit,
    createThreadCredentials,
    ensureChatIndexes,
    mergeDuplicateEmailThreads,
    messagePreviewText,
    normalizeChatEmail,
    startChatSchema,
    toMessageDTO,
    toThreadDTO,
    VisitorTokenEntry,
} from "@/lib/live-chat";

export async function POST(req: NextRequest) {
    if (!isDbConfigured()) {
        return NextResponse.json(
            { error: "Live chat database is temporarily unavailable. Please email directly." },
            { status: 503 }
        );
    }

    const { ip, ua } = getClientMeta(req);
    const allowed = await checkChatRateLimit(`new:${ip}`, 10, 60 * 60 * 1000);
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
    const normalizedEmail = normalizeChatEmail(email);
    const now = new Date();

    await ensureChatIndexes();
    const db = await getDb();

    // Check if an active (undeleted) conversation already exists for this exact email
    let matches = (await db
        .collection(COLLECTIONS.chatThreads)
        .find({ email: normalizedEmail })
        .sort({ updatedAt: -1 })
        .toArray()) as Array<Record<string, unknown>>;

    if (matches.length > 1) {
        await mergeDuplicateEmailThreads(db);
        matches = (await db
            .collection(COLLECTIONS.chatThreads)
            .find({ email: normalizedEmail })
            .sort({ updatedAt: -1 })
            .toArray()) as Array<Record<string, unknown>>;
    }

    const existing = matches[0];
    if (existing && typeof existing.threadId === "string" && existing.threadId) {
        const threadId = existing.threadId;
        const headerToken = req.headers.get("x-chat-token")?.trim() || "";
        const authCheck = headerToken
            ? authorizeVisitorToken(headerToken, existing)
            : { ok: false as const };

        const msgDoc = {
            threadId,
            sender: "visitor" as const,
            text: message,
            createdAt: now,
        };
        const msgRes = await db.collection(COLLECTIONS.chatMessages).insertOne(msgDoc);

        let tokenToReturn = headerToken;
        const nextIpHistory = buildIpHistoryList(
            existing.ipHistory,
            { ip, ua, lastSeenAt: now }
        );
        // Ensure legacy single-IP threads retain their previous IP as dimmed history!
        const mergedIpHistory =
            typeof existing.ip === "string" && existing.ip.trim()
                ? buildIpHistoryList(nextIpHistory, {
                      ip: existing.ip,
                      ua: typeof existing.ua === "string" ? existing.ua : undefined,
                      lastSeenAt:
                          existing.updatedAt instanceof Date
                              ? existing.updatedAt
                              : String(existing.updatedAt || existing.createdAt || ""),
                  })
                : nextIpHistory;
        // Put the brand-new sender IP first as active (in case timestamps tie)
        const orderedIpHistory = buildIpHistoryList(mergedIpHistory, {
            ip,
            ua,
            lastSeenAt: now,
        });

        const updateSet: Record<string, unknown> = {
            name,
            email: normalizedEmail,
            status: "open",
            lastMessageText: messagePreviewText(message),
            lastSender: "visitor",
            unreadByVisitor: 0,
            updatedAt: now,
            ip,
            ua,
            ipHistory: orderedIpHistory,
        };

        const updateOps: Record<string, unknown> = {
            $set: updateSet,
            $inc: { unreadByAdmin: 1 },
        };

        if (!authCheck.ok) {
            // Same email entered from a new tab/device or after clicking New:
            // keep routing into the SAME admin thread, while protecting old history with `since: now`.
            const { rawToken, tokenHash } = createThreadCredentials();
            tokenToReturn = rawToken;
            const entry: VisitorTokenEntry = { hash: tokenHash, since: now };
            updateOps.$push = {
                visitorTokens: {
                    $each: [entry],
                    $slice: -10,
                },
            };
        }

        await db.collection(COLLECTIONS.chatThreads).updateOne({ threadId }, updateOps);

        const updatedThreadDoc = {
            ...existing,
            ...updateSet,
            unreadByAdmin:
                (typeof existing.unreadByAdmin === "number" ? existing.unreadByAdmin : 0) + 1,
        };

        let messagesToReturn = [toMessageDTO({ ...msgDoc, _id: msgRes.insertedId })];
        if (authCheck.ok) {
            const histQuery: Record<string, unknown> = { threadId };
            if (authCheck.since) {
                histQuery.createdAt = { $gte: authCheck.since };
            }
            const docs = await db
                .collection(COLLECTIONS.chatMessages)
                .find(histQuery)
                .sort({ createdAt: -1 })
                .limit(120)
                .toArray();
            docs.reverse();
            messagesToReturn = docs.map((d) => toMessageDTO(d as Record<string, unknown>));
        }

        void sendLiveChatAlert({
            name,
            email: normalizedEmail,
            text: message,
            isNew: false,
        }).catch(() => {});

        return NextResponse.json({
            ok: true,
            reused: true,
            threadId,
            token: tokenToReturn,
            thread: toThreadDTO(updatedThreadDoc, false),
            messages: messagesToReturn,
        });
    }

    // No existing thread for this email — create a brand new conversation
    const { threadId, rawToken, tokenHash } = createThreadCredentials();

    const threadDoc = {
        threadId,
        visitorTokenHash: tokenHash,
        visitorTokens: [{ hash: tokenHash, since: null }] as VisitorTokenEntry[],
        name,
        email: normalizedEmail,
        status: "open" as const,
        lastMessageText: messagePreviewText(message),
        lastSender: "visitor" as const,
        unreadByAdmin: 1,
        unreadByVisitor: 0,
        ip,
        ua,
        ipHistory: [{ ip, ua: ua.slice(0, 140), lastSeenAt: now }],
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
    void sendLiveChatAlert({ name, email: normalizedEmail, text: message, isNew: true }).catch(
        () => {}
    );

    return NextResponse.json({
        ok: true,
        reused: false,
        threadId,
        token: rawToken,
        thread: toThreadDTO(threadDoc, false),
        messages: [toMessageDTO({ ...msgDoc, _id: msgRes.insertedId })],
    });
}
