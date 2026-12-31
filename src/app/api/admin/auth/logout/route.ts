import { NextRequest, NextResponse } from "next/server";
import {
    clearSessionCookie,
    getActiveAdminSession,
    getClientMeta,
    logAuditEvent,
    revokeSessionById,
    scheduleSessionLogout,
} from "@/lib/auth";

export async function POST(req: NextRequest) {
    const { ip, ua } = getClientMeta(req);
    const isGrace = req.nextUrl.searchParams.get("grace") === "1";
    const session = await getActiveAdminSession(req);

    if (session) {
        if (isGrace) {
            await scheduleSessionLogout(session.sessionId, 4500);
            // Keep cookie intact briefly so an F5 reload cancels the pending logout seamlessly.
            return NextResponse.json({ ok: true, pending: true });
        }
        await revokeSessionById(session.sessionId);
        await logAuditEvent("LOGOUT", `Session revoked [${session.sessionId.slice(0, 8)}]`, ip, ua);
    }

    const res = NextResponse.json({ ok: true });
    clearSessionCookie(res);
    return res;
}
