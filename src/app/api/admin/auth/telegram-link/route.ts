import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import {
    detectLatestBotChatId,
    getActiveTelegramChatId,
    saveLinkedTelegramChatId,
    sendTelegramMessage,
} from "@/lib/telegram";

export async function GET(req: NextRequest) {
    const auth = await requireAdminApi(req);
    if (!auth.ok) return auth.response;
    const chatId = await getActiveTelegramChatId();
    return NextResponse.json({
        linked: Boolean(chatId),
        maskedChatId: chatId ? `***${chatId.slice(-4)}` : null,
        hasBotToken: Boolean(process.env.TELEGRAM_BOT_TOKEN),
    });
}

export async function POST(req: NextRequest) {
    const auth = await requireAdminApi(req);
    if (!auth.ok) return auth.response;

    const body = (await req.json().catch(() => ({}))) as {
        action?: "detect" | "test" | "manual";
        chatId?: string;
    };

    if (body.action === "test") {
        const res = await sendTelegramMessage(
            "✅ <b>Test Alert</b>\nYour Portfolio Studio Telegram security bot is connected and working!"
        );
        return NextResponse.json(res, { status: res.sent ? 200 : 400 });
    }

    if (body.action === "manual" && body.chatId) {
        const clean = body.chatId.replace(/[^\d-]/g, "").trim();
        if (!clean) {
            return NextResponse.json({ error: "Invalid chat ID" }, { status: 400 });
        }
        await saveLinkedTelegramChatId(clean);
        const test = await sendTelegramMessage(
            "🔗 <b>Telegram 2FA Linked!</b>\nFuture logins will require a 6-digit OTP sent here.",
            clean
        );
        return NextResponse.json({ ok: true, maskedChatId: `***${clean.slice(-4)}`, testSent: test.sent });
    }

    // Default: auto-detect from latest /start message sent to the bot
    const detected = await detectLatestBotChatId();
    if (!detected) {
        return NextResponse.json(
            {
                error:
                    "No private message found yet. Open your Telegram bot, press Start (or send /start), then click Detect again.",
            },
            { status: 404 }
        );
    }

    await saveLinkedTelegramChatId(detected.chatId, detected.username);
    const test = await sendTelegramMessage(
        `🔗 <b>Telegram 2FA Linked!</b>\nHi ${detected.firstName || "Admin"}, your Portfolio Studio OTP & login alerts are now active.`,
        detected.chatId
    );
    return NextResponse.json({
        ok: true,
        maskedChatId: `***${detected.chatId.slice(-4)}`,
        username: detected.username ?? null,
        testSent: test.sent,
    });
}
