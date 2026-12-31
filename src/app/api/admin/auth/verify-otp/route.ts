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
    recordFailedAttempt,
} from "@/lib/auth";
import { COLLECTIONS, getDb } from "@/lib/db";
import { sendSuccessfulLoginAlert } from "@/lib/telegram";

export async function POST(req: NextRequest) {
    const { ip, ua } = getClientMeta(req);

    try {
        const body = (await req.json()) as {
            slug?: string;
            challengeId?: string;
            code?: string;
        };
        const slug = typeof body.slug === "string" ? body.slug.trim() : "";
        const challengeId = typeof body.challengeId === "string" ? body.challengeId.trim() : "";
        const code = typeof body.code === "string" ? body.code.replace(/\D/g, "").slice(0, 6) : "";

        if (!isValidAdminSlug(slug)) {
            return NextResponse.json({ error: "Not found" }, { status: 404 });
        }

        const rate = await checkRateLimit(ip);
        if (!rate.allowed) {
            return NextResponse.json(
                { error: `Locked for ${rate.retryAfterSec}s.`, locked: true },
                { status: 429 }
            );
        }

        if (!challengeId || code.length !== 6) {
            return NextResponse.json({ error: "Enter the 6-digit code." }, { status: 400 });
        }

        const db = await getDb();
        const challenge = await db.collection(COLLECTIONS.otps).findOne({ challengeId });
        if (!challenge) {
            return NextResponse.json(
                { error: "OTP expired or invalid. Please log in again." },
                { status: 401 }
            );
        }

        if (new Date(challenge.expiresAt).getTime() <= Date.now()) {
            await db.collection(COLLECTIONS.otps).deleteOne({ challengeId });
            return NextResponse.json(
                { error: "OTP expired (60s limit). Please request a new code." },
                { status: 401 }
            );
        }

        const expectedHash = String(challenge.otpHash || "");
        const gotHash = hashOtp(code, challengeId);
        const a = Buffer.from(expectedHash, "hex");
        const b = Buffer.from(gotHash, "hex");
        const valid = a.length === b.length && crypto.timingSafeEqual(a, b);

        if (!valid) {
            const tries = ((challenge.attempts as number) || 0) + 1;
            if (tries >= 3) {
                await db.collection(COLLECTIONS.otps).deleteOne({ challengeId });
            } else {
                await db
                    .collection(COLLECTIONS.otps)
                    .updateOne({ challengeId }, { $set: { attempts: tries } });
            }
            const locked = await recordFailedAttempt(ip, ua, "Invalid Telegram OTP");
            return NextResponse.json(
                { error: locked ? "IP locked for 15 minutes." : "Invalid OTP code." },
                { status: locked ? 429 : 401 }
            );
        }

        // Single-use OTP: delete immediately
        await db.collection(COLLECTIONS.otps).deleteOne({ challengeId });
        await clearRateLimit(ip);

        const { token, sessionId, expiresAt } = await createAdminSession(ip, ua);
        await logAuditEvent(
            "LOGIN_SUCCESS",
            `Verified via Telegram OTP [${sessionId.slice(0, 8)}]`,
            ip,
            ua,
            "info"
        );
        await sendSuccessfulLoginAlert(ip, ua, sessionId.slice(0, 8));

        const res = NextResponse.json({ step: "authenticated" });
        attachSessionCookie(res, token, expiresAt);
        return res;
    } catch {
        return NextResponse.json({ error: "OTP verification failed." }, { status: 400 });
    }
}
