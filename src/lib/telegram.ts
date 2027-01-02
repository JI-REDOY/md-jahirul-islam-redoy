import { COLLECTIONS, getDb, isDbConfigured } from "./db";

function botToken(): string {
    return process.env.TELEGRAM_BOT_TOKEN?.trim() || "";
}

let lastKnownChatId = "";

export async function getActiveTelegramChatId(): Promise<string> {
    const envChat = process.env.TELEGRAM_CHAT_ID?.trim();
    if (envChat) return envChat;
    if (!isDbConfigured()) return "";

    for (let attempt = 0; attempt < 2; attempt++) {
        try {
            const db = await getDb();
            const doc = await db
                .collection(COLLECTIONS.siteConfig)
                .findOne({ _key: "telegram_link" });
            const chatId = typeof doc?.chatId === "string" ? doc.chatId.trim() : "";
            if (chatId) lastKnownChatId = chatId;
            return chatId;
        } catch (err) {
            if (attempt === 1) {
                console.error("[telegram] Failed to read telegram_link from DB:", err);
                return lastKnownChatId;
            }
        }
    }
    return lastKnownChatId;
}

export async function saveLinkedTelegramChatId(chatId: string, username?: string): Promise<void> {
    const clean = chatId.trim();
    const db = await getDb();
    await db.collection(COLLECTIONS.siteConfig).updateOne(
        { _key: "telegram_link" },
        {
            $set: {
                _key: "telegram_link",
                chatId: clean,
                username: username ?? "",
                linkedAt: new Date(),
            },
        },
        { upsert: true }
    );
    lastKnownChatId = clean;
}

export async function sendTelegramMessage(
    text: string,
    overrideChatId?: string
): Promise<{ sent: boolean; reason?: string }> {
    const token = botToken();
    if (!token) return { sent: false, reason: "Missing TELEGRAM_BOT_TOKEN" };

    const chatId = overrideChatId || (await getActiveTelegramChatId());
    if (!chatId) return { sent: false, reason: "Missing TELEGRAM_CHAT_ID" };

    try {
        const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                chat_id: chatId,
                text,
                parse_mode: "HTML",
                disable_web_page_preview: true,
            }),
            cache: "no-store",
        });
        if (!res.ok) {
            return { sent: false, reason: `Telegram HTTP ${res.status}` };
        }
        return { sent: true };
    } catch {
        return { sent: false, reason: "Telegram network error" };
    }
}

export async function detectLatestBotChatId(): Promise<{
    chatId: string;
    username?: string;
    firstName?: string;
} | null> {
    const token = botToken();
    if (!token) return null;
    try {
        const res = await fetch(`https://api.telegram.org/bot${token}/getUpdates?limit=10`, {
            cache: "no-store",
        });
        if (!res.ok) return null;
        const json = (await res.json()) as {
            ok?: boolean;
            result?: Array<{
                message?: {
                    chat?: { id?: number; username?: string; first_name?: string; type?: string };
                };
            }>;
        };
        const items = json.result ?? [];
        for (let i = items.length - 1; i >= 0; i--) {
            const chat = items[i]?.message?.chat;
            if (chat?.id && chat.type === "private") {
                return {
                    chatId: String(chat.id),
                    username: chat.username,
                    firstName: chat.first_name,
                };
            }
        }
        return null;
    } catch {
        return null;
    }
}

function escapeHtml(raw: string): string {
    return raw
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

export function formatDhakaNowString(): string {
    try {
        return new Intl.DateTimeFormat("en-GB", {
            timeZone: "Asia/Dhaka",
            dateStyle: "medium",
            timeStyle: "medium",
            hour12: true,
        }).format(new Date());
    } catch {
        return new Date().toISOString();
    }
}

export async function sendLoginOtpAlert(code: string, ip: string, ua: string) {
    const msg = [
        "🔐 <b>Portfolio Admin OTP</b>",
        `Your 6-digit login code: <code>${escapeHtml(code)}</code>`,
        "Expires in <b>60 seconds</b> (single use).",
        "",
        `🌐 IP: <code>${escapeHtml(ip)}</code>`,
        `📱 Device: <code>${escapeHtml(ua.slice(0, 120))}</code>`,
        `🕒 Time: ${escapeHtml(formatDhakaNowString())} BST`,
    ].join("\n");
    return sendTelegramMessage(msg);
}

export async function sendSuccessfulLoginAlert(ip: string, ua: string, sessionIdShort: string) {
    const msg = [
        "✅ <b>Admin Login Successful</b>",
        "Someone just signed into your Portfolio Studio CMS.",
        "",
        `🆔 Session: <code>${escapeHtml(sessionIdShort)}</code>`,
        `🌐 IP: <code>${escapeHtml(ip)}</code>`,
        `📱 Device: <code>${escapeHtml(ua.slice(0, 140))}</code>`,
        `🕒 Time: ${escapeHtml(formatDhakaNowString())} BST`,
    ].join("\n");
    return sendTelegramMessage(msg);
}

export async function sendSecurityWarningAlert(event: string, ip: string, ua: string) {
    const msg = [
        "⚠️ <b>Portfolio Security Alert</b>",
        `Event: <b>${escapeHtml(event)}</b>`,
        "",
        `🌐 IP: <code>${escapeHtml(ip)}</code>`,
        `📱 Device: <code>${escapeHtml(ua.slice(0, 140))}</code>`,
        `🕒 Time: ${escapeHtml(formatDhakaNowString())} BST`,
    ].join("\n");
    return sendTelegramMessage(msg);
}

export async function sendLiveChatAlert(params: {
    name: string;
    email: string;
    text: string;
    imageUrl?: string;
    isNew: boolean;
}) {
    const cleanText = params.text.trim().slice(0, 500);
    const bodyLine = cleanText
        ? `“${escapeHtml(cleanText)}”${params.imageUrl ? "\n📷 <i>Photo attached</i>" : ""}`
        : params.imageUrl
          ? "📷 <i>Sent a photo</i>"
          : "<i>(empty)</i>";
    const heading = params.isNew
        ? "💬 <b>New Live Chat Started</b>"
        : "💬 <b>New Live Chat Reply</b>";
    const msg = [
        heading,
        `👤 <b>${escapeHtml(params.name)}</b>`,
        `📧 <code>${escapeHtml(params.email)}</code>`,
        "",
        bodyLine,
        "",
        `🕒 ${escapeHtml(formatDhakaNowString())} BST`,
        "Open <b>Studio Admin → Live Chat</b> to reply in real time.",
    ].join("\n");
    return sendTelegramMessage(msg);
}
