import { NextRequest, NextResponse } from "next/server";
import {
    clearSessionCookie,
    getActiveAdminSession,
    getClientMeta,
    logAuditEvent,
    revokeSessionById,
} from "@/lib/auth";

export async function POST(req: NextRequest) {
    const { ip, ua } = getClientMeta(req);
    const session = await getActiveAdminSession(req);
    if (session) {
        await revokeSessionById(session.sessionId);
        await logAuditEvent("LOGOUT", `Session revoked [${session.sessionId.slice(0, 8)}]`, ip, ua);
    }
    const res = NextResponse.json({ ok: true });
    clearSessionCookie(res);
    return res;
}
