import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { COLLECTIONS, getDb, isDbConfigured } from "./db";
import { sendSecurityWarningAlert } from "./telegram";

export const SESSION_COOKIE_NAME = "jir_studio_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 1000 * 60 * 15; // 15 minutes
export const OTP_TTL_MS = 1000 * 60; // 60 seconds

function getSessionSecret(): string {
    return process.env.SESSION_SECRET?.trim() || "";
}

export function getClientMeta(req: NextRequest | Request): { ip: string; ua: string } {
    const fwd = req.headers.get("x-forwarded-for");
    const real = req.headers.get("x-real-ip");
    const ip = (fwd?.split(",")[0]?.trim() || real?.trim() || "127.0.0.1").slice(0, 64);
    const ua = (req.headers.get("user-agent") || "Unknown device").slice(0, 220);
    return { ip, ua };
}

export function isValidAdminSlug(slug: string): boolean {
    const secret = process.env.ADMIN_SECRET_PATH?.trim();
    if (!secret || secret.length < 6) return false;
    const a = Buffer.from(slug);
    const b = Buffer.from(secret);
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
}

export function verifyMasterPassword(candidate: string): boolean {
    const stored = process.env.ADMIN_PASSWORD_HASH?.trim() || "";
    const parts = stored.split(":");
    if (parts.length !== 2) return false;
    const [salt, keyHex] = parts;
    if (!salt || !keyHex) return false;

    const derived = crypto.scryptSync(candidate, salt, 64);
    const expected = Buffer.from(keyHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
}

export function hashOtp(code: string, challengeId: string): string {
    const secret = getSessionSecret() || "otp-fallback";
    return crypto.createHmac("sha256", secret).update(`${challengeId}:${code}`).digest("hex");
}

function signToken(sessionId: string): string {
    const secret = getSessionSecret();
    if (!secret) throw new Error("SESSION_SECRET missing");
    const sig = crypto.createHmac("sha256", secret).update(sessionId).digest("base64url");
    return `${sessionId}.${sig}`;
}

function verifySignedToken(raw: string): string | null {
    const secret = getSessionSecret();
    if (!secret) return null;
    const dot = raw.indexOf(".");
    if (dot <= 0) return null;
    const sid = raw.slice(0, dot);
    const sig = raw.slice(dot + 1);
    const expected = crypto.createHmac("sha256", secret).update(sid).digest("base64url");
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length) return null;
    return crypto.timingSafeEqual(a, b) ? sid : null;
}

export async function logAuditEvent(
    action: string,
    detail: string,
    ip: string,
    ua: string,
    level: "info" | "warn" | "danger" = "info"
): Promise<void> {
    if (!isDbConfigured()) return;
    try {
        const db = await getDb();
        await db.collection(COLLECTIONS.auditLogs).insertOne({
            action,
            detail,
            ip,
            ua,
            level,
            createdAt: new Date(),
        });
    } catch {
        // non-blocking
    }
}

export async function checkRateLimit(ip: string): Promise<{ allowed: boolean; retryAfterSec?: number }> {
    if (!isDbConfigured()) return { allowed: true };
    try {
        const db = await getDb();
        const doc = await db.collection(COLLECTIONS.rateLimits).findOne({ _key: `login:${ip}` });
        if (!doc) return { allowed: true };
        const lockedUntil = doc.lockedUntil ? new Date(doc.lockedUntil).getTime() : 0;
        if (lockedUntil > Date.now()) {
            return {
                allowed: false,
                retryAfterSec: Math.ceil((lockedUntil - Date.now()) / 1000),
            };
        }
        return { allowed: true };
    } catch {
        return { allowed: true };
    }
}

export async function recordFailedAttempt(ip: string, ua: string, reason: string): Promise<boolean> {
    if (!isDbConfigured()) return false;
    try {
        const db = await getDb();
        const key = `login:${ip}`;
        const existing = await db.collection(COLLECTIONS.rateLimits).findOne({ _key: key });
        const attempts = ((existing?.attempts as number) || 0) + 1;
        const locked = attempts >= MAX_FAILED_ATTEMPTS;
        const expiresAt = new Date(Date.now() + LOCKOUT_MS);

        await db.collection(COLLECTIONS.rateLimits).updateOne(
            { _key: key },
            {
                $set: {
                    _key: key,
                    attempts,
                    lockedUntil: locked ? expiresAt : null,
                    expiresAt,
                    updatedAt: new Date(),
                },
            },
            { upsert: true }
        );

        await logAuditEvent(
            locked ? "IP_LOCKED" : "AUTH_FAILED",
            `${reason} (attempt ${attempts}/${MAX_FAILED_ATTEMPTS})`,
            ip,
            ua,
            locked ? "danger" : "warn"
        );

        if (locked) {
            await sendSecurityWarningAlert(
                `IP LOCKED 15m after ${attempts} failed attempts (${reason})`,
                ip,
                ua
            );
        } else {
            await sendSecurityWarningAlert(
                `Failed login attempt ${attempts}/${MAX_FAILED_ATTEMPTS}: ${reason}`,
                ip,
                ua
            );
        }
        return locked;
    } catch {
        return false;
    }
}

export async function clearRateLimit(ip: string): Promise<void> {
    if (!isDbConfigured()) return;
    try {
        const db = await getDb();
        await db.collection(COLLECTIONS.rateLimits).deleteOne({ _key: `login:${ip}` });
    } catch {
        // ignore
    }
}

export async function createAdminSession(ip: string, ua: string): Promise<{
    token: string;
    sessionId: string;
    expiresAt: Date;
}> {
    const sessionId = crypto.randomBytes(24).toString("hex");
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    const db = await getDb();
    await db.collection(COLLECTIONS.sessions).insertOne({
        sessionId,
        ip,
        ua,
        createdAt: new Date(),
        lastSeenAt: new Date(),
        expiresAt,
    });
    return { token: signToken(sessionId), sessionId, expiresAt };
}

export function attachSessionCookie(res: NextResponse, token: string, expiresAt: Date): void {
    res.cookies.set(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/",
        expires: expiresAt,
    });
}

export function clearSessionCookie(res: NextResponse): void {
    res.cookies.set(SESSION_COOKIE_NAME, "", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/",
        maxAge: 0,
    });
}

export async function getActiveAdminSession(
    req?: NextRequest,
    options?: { cancelPendingLogout?: boolean }
): Promise<{
    sessionId: string;
    ip: string;
    ua: string;
} | null> {
    if (!isDbConfigured()) return null;
    try {
        let rawToken: string | undefined;
        if (req) {
            rawToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
        } else {
            const jar = await cookies();
            rawToken = jar.get(SESSION_COOKIE_NAME)?.value;
        }
        if (!rawToken) return null;

        const sessionId = verifySignedToken(rawToken);
        if (!sessionId) return null;

        const db = await getDb();
        const doc = await db.collection(COLLECTIONS.sessions).findOne({ sessionId });
        if (!doc) return null;
        if (new Date(doc.expiresAt).getTime() <= Date.now()) {
            await db.collection(COLLECTIONS.sessions).deleteOne({ sessionId });
            return null;
        }
        if (doc.logoutAt) {
            const logoutMs = new Date(doc.logoutAt).getTime();
            if (logoutMs <= Date.now()) {
                await db.collection(COLLECTIONS.sessions).deleteOne({ sessionId });
                await logAuditEvent(
                    "AUTO_LOGOUT",
                    `Session revoked after leaving Admin [${sessionId.slice(0, 8)}]`,
                    String(doc.ip || ""),
                    String(doc.ua || "")
                );
                return null;
            }
            // Refreshing the Admin page inside the 4.5s grace window cancels auto-logout seamlessly.
            if (options?.cancelPendingLogout) {
                await db
                    .collection(COLLECTIONS.sessions)
                    .updateOne({ sessionId }, { $unset: { logoutAt: "" } });
            }
        }
        return {
            sessionId,
            ip: String(doc.ip || ""),
            ua: String(doc.ua || ""),
        };
    } catch {
        return null;
    }
}

export async function scheduleSessionLogout(
    sessionId: string,
    delayMs = 4500
): Promise<void> {
    if (!isDbConfigured()) return;
    const db = await getDb();
    await db.collection(COLLECTIONS.sessions).updateOne(
        { sessionId },
        { $set: { logoutAt: new Date(Date.now() + delayMs) } }
    );
}

export async function requireAdminApi(req: NextRequest): Promise<
    | { ok: true; session: { sessionId: string; ip: string; ua: string } }
    | { ok: false; response: NextResponse }
> {
    const session = await getActiveAdminSession(req);
    if (!session) {
        return {
            ok: false,
            response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
        };
    }
    return { ok: true, session };
}

export async function revokeSessionById(sessionId: string): Promise<void> {
    if (!isDbConfigured()) return;
    const db = await getDb();
    await db.collection(COLLECTIONS.sessions).deleteOne({ sessionId });
}

export async function revokeAllSessions(): Promise<void> {
    if (!isDbConfigured()) return;
    const db = await getDb();
    await db.collection(COLLECTIONS.sessions).deleteMany({});
}
