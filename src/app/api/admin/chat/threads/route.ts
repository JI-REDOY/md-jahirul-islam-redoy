import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { COLLECTIONS, getDb, isDbConfigured } from "@/lib/db";
import { ensureChatIndexes, mergeDuplicateEmailThreads, toThreadDTO } from "@/lib/live-chat";

export async function GET(req: NextRequest) {
    const auth = await requireAdminApi(req);
    if (!auth.ok) return auth.response;

    if (!isDbConfigured()) {
        return NextResponse.json({ ok: true, threads: [], totalUnread: 0 });
    }

    await ensureChatIndexes();
    const db = await getDb();

    // Consolidate any legacy duplicate threads sharing the same normalized email (zero message loss)
    await mergeDuplicateEmailThreads(db);

    const docs = await db
        .collection(COLLECTIONS.chatThreads)
        .find({}, { projection: { visitorTokenHash: 0, visitorTokenHashes: 0, visitorTokens: 0 } })
        .sort({ starred: -1, updatedAt: -1 })
        .limit(100)
        .toArray();

    const threads = docs.map((d) => toThreadDTO(d as Record<string, unknown>, true));
    const totalUnread = threads.reduce((sum, t) => sum + t.unreadByAdmin, 0);

    return NextResponse.json({ ok: true, threads, totalUnread });
}
