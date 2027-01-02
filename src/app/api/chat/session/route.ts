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
    getIpClearedAt,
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

        const previousActiveIp =
            typeof existing.ip === "string" && existing.ip.trim() ? existing.ip.trim() : "";
        const isDifferentFromActiveIp = Boolean(previousActiveIp && previousActiveIp !== ip);
        const isSameAsActiveIp = Boolean(previousActiveIp && previousActiveIp === ip);

        // Admin-only IP switch notice inserted 1ms before the new message so sort order stays guaranteed
        if (isDifferentFromActiveIp) {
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

        const msgDoc = {
            threadId,
            sender: "visitor" as const,
            senderIp: ip,
            text: message,
            createdAt: now,
        };
        const msgRes = await db.collection(COLLECTIONS.chatMessages).insertOne(msgDoc);

        const seedHistory = buildIpHistoryList(
            existing.ipHistory,
            previousActiveIp
                ? {
                      ip: previousActiveIp,
                      ua: typeof existing.ua === "string" ? existing.ua : undefined,
                      lastSeenAt:
                          existing.updatedAt instanceof Date
                              ? existing.updatedAt
                              : String(existing.updatedAt || existing.createdAt || ""),
                  }
                : undefined
        );
        const orderedIpHistory = buildIpHistoryList(seedHistory, {
            ip,
            ua,
            lastSeenAt: now,
        });

        // Public visibility rule:
        // - Same IP as active IP (or matching valid token from same IP) => sees their own previous messages & admin replies.
        // - Different IP => sees ONLY new messages starting from `now`, while Admin still sees everything in this same thread!
        const shouldShowPrevious = isSameAsActiveIp || (authCheck.ok && !isDifferentFromActiveIp);

        let tokenToReturn = headerToken;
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

        if (isDifferentFromActiveIp || !authCheck.ok) {
            const { rawToken, tokenHash } = createThreadCredentials();
            tokenToReturn = rawToken;
            // For same IP restore, keep `since: null` only if they have NO prior IP-switch separation;
            // otherwise compute the start of this IP's visible history via senderIp filter below!
            const entry: VisitorTokenEntry = {
                hash: tokenHash,
                since: isDifferentFromActiveIp ? now : null,
                ip,
            };
            updateOps.$push = {
                visitorTokens: {
                    $each: [entry],
                    $slice: -12,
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
        if (shouldShowPrevious) {
            const clearedAt = getIpClearedAt(existing, ip);
            const docs = (await db
                .collection(COLLECTIONS.chatMessages)
                .find({
                    threadId,
                    sender: { $in: ["visitor", "admin"] },
                    deletedByVisitor: { $ne: true },
                    $or: [
                        { sender: "admin" },
                        { senderIp: ip },
                        { senderIp: { $exists: false } },
                    ],
                })
                .sort({ createdAt: -1 })
                .limit(120)
                .toArray()) as Array<Record<string, unknown>>;
            docs.reverse();

            // Respect BOTH IP clear cutoff (if this IP previously deleted its side) & secondary token `since`
            const authSince =
                authCheck.ok && authCheck.since && !isSameAsActiveIp ? authCheck.since : null;
            const cutoff =
                clearedAt && authSince
                    ? clearedAt > authSince
                        ? clearedAt
                        : authSince
                    : clearedAt || authSince;
            const filtered = cutoff
                ? docs.filter((d) => {
                      const dt = d.createdAt instanceof Date ? d.createdAt : new Date(String(d.createdAt));
                      return dt > cutoff;
                  })
                : docs;
            messagesToReturn = filtered.map((d) => toMessageDTO(d));
        }

        void sendLiveChatAlert({
            name,
            email: normalizedEmail,
            text: isDifferentFromActiveIp ? `[New IP: ${ip}] ${message}` : message,
            isNew: false,
        }).catch(() => {});

        return NextResponse.json({
            ok: true,
            reused: true,
            restored: shouldShowPrevious && messagesToReturn.length > 1,
            ipSwitched: isDifferentFromActiveIp,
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
        primaryIp: ip,
        visitorTokens: [{ hash: tokenHash, since: null, ip }] as VisitorTokenEntry[],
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
        senderIp: ip,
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
