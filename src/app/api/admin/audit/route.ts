import { NextRequest, NextResponse } from "next/server";
import {
    clearSessionCookie,
    getClientMeta,
    logAuditEvent,
    requireAdminApi,
    revokeAllSessions,
    revokeSessionById,
} from "@/lib/auth";
import { COLLECTIONS, getDb } from "@/lib/db";

export async function GET(req: NextRequest) {
    const auth = await requireAdminApi(req);
    if (!auth.ok) return auth.response;

    const db = await getDb();
    const [logs, sessions] = await Promise.all([
        db
            .collection(COLLECTIONS.auditLogs)
            .find({})
            .sort({ createdAt: -1 })
            .limit(40)
            .toArray(),
        db
            .collection(COLLECTIONS.sessions)
            .find({})
            .sort({ createdAt: -1 })
            .toArray(),
    ]);

    return NextResponse.json({
        currentSessionId: auth.session.sessionId,
        logs: logs.map((l) => ({
            id: String(l._id),
            action: l.action,
            detail: l.detail,
            ip: l.ip,
            ua: l.ua,
            level: l.level,
            createdAt: l.createdAt,
        })),
        sessions: sessions.map((s) => ({
            sessionId: s.sessionId,
            shortId: String(s.sessionId).slice(0, 8),
            ip: s.ip,
            ua: s.ua,
            createdAt: s.createdAt,
            expiresAt: s.expiresAt,
            isCurrent: s.sessionId === auth.session.sessionId,
        })),
    });
}

export async function DELETE(req: NextRequest) {
    const auth = await requireAdminApi(req);
    if (!auth.ok) return auth.response;

    const sessionId = req.nextUrl.searchParams.get("sessionId");
    const all = req.nextUrl.searchParams.get("all") === "true";
    const { ip, ua } = getClientMeta(req);

    if (all) {
        await revokeAllSessions();
        await logAuditEvent("REVOKE_ALL_SESSIONS", "Revoked all active sessions", ip, ua, "warn");
        const res = NextResponse.json({ ok: true, signedOut: true });
        clearSessionCookie(res);
        return res;
    }

    if (!sessionId) {
        return NextResponse.json({ error: "sessionId required" }, { status: 400 });
    }

    await revokeSessionById(sessionId);
    await logAuditEvent("REVOKE_SESSION", `Revoked ${sessionId.slice(0, 8)}`, ip, ua, "warn");
    const signedOut = sessionId === auth.session.sessionId;
    const res = NextResponse.json({ ok: true, signedOut });
    if (signedOut) clearSessionCookie(res);
    return res;
}
