import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { COLLECTIONS, getDb, isDbConfigured } from "@/lib/db";
import {
    chatMessageSchema,
    ensureChatIndexes,
    toMessageDTO,
    toThreadDTO,
} from "@/lib/live-chat";

type RouteCtx = { params: Promise<{ threadId: string }> };

export async function GET(req: NextRequest, ctx: RouteCtx) {
    const auth = await requireAdminApi(req);
    if (!auth.ok) return auth.response;
    if (!isDbConfigured()) {
        return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
    }

    const { threadId } = await ctx.params;
    const afterRaw = req.nextUrl.searchParams.get("after")?.trim() || "";
    const markRead = req.nextUrl.searchParams.get("read") === "1";

    await ensureChatIndexes();
    const db = await getDb();
    const thread = await db
        .collection(COLLECTIONS.chatThreads)
        .findOne({ threadId }, { projection: { visitorTokenHash: 0 } });
    if (!thread) {
        return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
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
        .limit(200)
        .toArray();

    if (markRead && (typeof thread.unreadByAdmin === "number" ? thread.unreadByAdmin : 0) > 0) {
        await db
            .collection(COLLECTIONS.chatThreads)
            .updateOne({ threadId }, { $set: { unreadByAdmin: 0 } });
    }

    return NextResponse.json({
        ok: true,
        thread: toThreadDTO(
            { ...(thread as Record<string, unknown>), unreadByAdmin: markRead ? 0 : thread.unreadByAdmin },
            true
        ),
        messages: docs.map((d) => toMessageDTO(d as Record<string, unknown>)),
    });
}

export async function POST(req: NextRequest, ctx: RouteCtx) {
    const auth = await requireAdminApi(req);
    if (!auth.ok) return auth.response;
    if (!isDbConfigured()) {
        return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
    }

    const { threadId } = await ctx.params;
    let rawBody: Record<string, unknown>;
    try {
        rawBody = (await req.json()) as Record<string, unknown>;
    } catch {
        return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }

    await ensureChatIndexes();
    const db = await getDb();
    const thread = await db.collection(COLLECTIONS.chatThreads).findOne({ threadId });
    if (!thread) {
        return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }

    if (rawBody.action === "close" || rawBody.action === "reopen") {
        const nextStatus = rawBody.action === "close" ? "closed" : "open";
        await db.collection(COLLECTIONS.chatThreads).updateOne(
            { threadId },
            { $set: { status: nextStatus, updatedAt: new Date() } }
        );
        return NextResponse.json({ ok: true, status: nextStatus });
    }

    const parsed = chatMessageSchema.safeParse(rawBody);
    if (!parsed.success) {
        return NextResponse.json(
            { error: parsed.error.issues[0]?.message || "Invalid reply." },
            { status: 400 }
        );
    }

    const now = new Date();
    const msgDoc = {
        threadId,
        sender: "admin" as const,
        text: parsed.data.text,
        createdAt: now,
    };

    const insertRes = await db.collection(COLLECTIONS.chatMessages).insertOne(msgDoc);
    await db.collection(COLLECTIONS.chatThreads).updateOne(
        { threadId },
        {
            $set: {
                status: "open",
                lastMessageText: parsed.data.text.slice(0, 180),
                lastSender: "admin",
                unreadByAdmin: 0,
                updatedAt: now,
            },
            $inc: { unreadByVisitor: 1 },
        }
    );

    return NextResponse.json({
        ok: true,
        status: "open",
        message: toMessageDTO({ ...msgDoc, _id: insertRes.insertedId }),
    });
}

export async function DELETE(req: NextRequest, ctx: RouteCtx) {
    const auth = await requireAdminApi(req);
    if (!auth.ok) return auth.response;
    if (!isDbConfigured()) {
        return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
    }

    const { threadId } = await ctx.params;
    await ensureChatIndexes();
    const db = await getDb();
    await Promise.all([
        db.collection(COLLECTIONS.chatMessages).deleteMany({ threadId }),
        db.collection(COLLECTIONS.chatThreads).deleteOne({ threadId }),
    ]);

    return NextResponse.json({ ok: true });
}
