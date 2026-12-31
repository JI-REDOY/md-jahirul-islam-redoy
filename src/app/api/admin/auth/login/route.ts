import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
    attachSessionCookie,
    checkRateLimit,
    clearRateLimit,
    createAdminSession,
    getClientMeta,
    hashOtp,
    isValidAdminSlug,
    logAuditEvent,
    OTP_TTL_MS,
    recordFailedAttempt,
    verifyMasterPassword,
} from "@/lib/auth";
import { COLLECTIONS, getDb, isDbConfigured } from "@/lib/db";
import {
    getActiveTelegramChatId,
    sendLoginOtpAlert,
    sendSuccessfulLoginAlert,
} from "@/lib/telegram";

export async function POST(req: NextRequest) {
    const { ip, ua } = getClientMeta(req);

    try {
        const body = (await req.json()) as { slug?: string; password?: string };
        const slug = typeof body.slug === "string" ? body.slug.trim() : "";
        const password = typeof body.password === "string" ? body.password : "";

        // Double-check secret path even at API level
        if (!isValidAdminSlug(slug)) {
            return NextResponse.json({ error: "Not found" }, { status: 404 });
        }

        const rate = await checkRateLimit(ip);
        if (!rate.allowed) {
            return NextResponse.json(
                {
                    error: `Too many failed attempts. Locked for ${rate.retryAfterSec}s.`,
                    locked: true,
                    retryAfterSec: rate.retryAfterSec,
                },
                { status: 429 }
            );
        }

        if (!password || !verifyMasterPassword(password)) {
            const locked = await recordFailedAttempt(ip, ua, "Invalid master password");
            return NextResponse.json(
                {
                    error: locked
                        ? "Too many wrong attempts. IP locked for 15 minutes."
                        : "Invalid password.",
                    locked,
                },
                { status: locked ? 429 : 401 }
            );
        }

        if (!isDbConfigured()) {
            return NextResponse.json(
                { error: "Database not configured." },
                { status: 500 }
            );
        }

        const chatId = await getActiveTelegramChatId();
        const isDev = process.env.NODE_ENV !== "production";

        // If Telegram Chat ID isn't linked yet during initial setup in dev, allow direct setup login
        // with clear warning inside the dashboard so the user can link Telegram in 1 click.
        if (!chatId && isDev) {
            await clearRateLimit(ip);
            const { token, sessionId, expiresAt } = await createAdminSession(ip, ua);
            await logAuditEvent(
                "LOGIN_SETUP_MODE",
                `Dev login without Telegram 2FA (chat ID not yet linked) [${sessionId.slice(0, 8)}]`,
                ip,
                ua,
                "warn"
            );
            const res = NextResponse.json({
                step: "authenticated",
                warning: "Telegram Chat ID is not linked yet. Link it in Security tab to enable 2FA OTP.",
            });
            attachSessionCookie(res, token, expiresAt);
            return res;
        }

        // Generate single-use 6-digit OTP expiring in 60 seconds
        const code = String(crypto.randomInt(100000, 999999));
        const challengeId = crypto.randomBytes(16).toString("hex");
        const otpHash = hashOtp(code, challengeId);
        const expiresAt = new Date(Date.now() + OTP_TTL_MS);

        const db = await getDb();
        await db.collection(COLLECTIONS.otps).insertOne({
            challengeId,
            otpHash,
            ip,
            ua,
            attempts: 0,
            expiresAt,
            createdAt: new Date(),
        });

        const tgRes = await sendLoginOtpAlert(code, ip, ua);

        if (!tgRes.sent) {
            if (!isDev) {
                return NextResponse.json(
                    {
                        error: "Telegram OTP delivery failed. Check TELEGRAM_BOT_TOKEN & TELEGRAM_CHAT_ID.",
                    },
                    { status: 503 }
                );
            }
            console.warn(`[DEV ONLY] Telegram OTP fallback code: ${code} (reason: ${tgRes.reason})`);
        }

        await logAuditEvent(
            "OTP_SENT",
            tgRes.sent ? "6-digit OTP sent to Telegram" : `OTP console fallback (${tgRes.reason})`,
            ip,
            ua,
            "info"
        );

        // If user signs in later with a valid session alert helper ready
        void sendSuccessfulLoginAlert;

        return NextResponse.json({
            step: "otp",
            challengeId,
            expiresInSec: Math.round(OTP_TTL_MS / 1000),
            delivery: tgRes.sent ? "telegram" : "dev-console",
        });
    } catch {
        return NextResponse.json({ error: "Login request failed." }, { status: 400 });
    }
}
