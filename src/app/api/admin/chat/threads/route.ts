import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { COLLECTIONS, getDb, isDbConfigured } from "@/lib/db";
import { ensureChatIndexes, toThreadDTO } from "@/lib/live-chat";

export async function GET(req: NextRequest) {
    const auth = await requireAdminApi(req);
    if (!auth.ok) return auth.response;

    if (!isDbConfigured()) {
        return NextResponse.json({ ok: true, threads: [], totalUnread: 0 });
    }

    await ensureChatIndexes();
    const db = await getDb();
    const docs = await db
        .collection(COLLECTIONS.chatThreads)
        .find({}, { projection: { visitorTokenHash: 0 } })
        .sort({ updatedAt: -1 })
        .limit(100)
        .toArray();

    const threads = docs.map((d) => toThreadDTO(d as Record<string, unknown>, true));
    const totalUnread = threads.reduce((sum, t) => sum + t.unreadByAdmin, 0);

    return NextResponse.json({ ok: true, threads, totalUnread });
}
