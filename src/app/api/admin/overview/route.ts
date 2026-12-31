import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { isCloudinaryConfigured } from "@/lib/cloudinary";
import { COLLECTIONS, getDb, isDbConfigured } from "@/lib/db";
import { getPortfolioBundleLive } from "@/lib/portfolio-data";
import { getActiveTelegramChatId } from "@/lib/telegram";

export async function GET(req: NextRequest) {
    const auth = await requireAdminApi(req);
    if (!auth.ok) return auth.response;

    const bundle = await getPortfolioBundleLive();
    const chatId = await getActiveTelegramChatId();

    let sessionCount = 0;
    let auditCount = 0;
    if (isDbConfigured()) {
        try {
            const db = await getDb();
            [sessionCount, auditCount] = await Promise.all([
                db.collection(COLLECTIONS.sessions).countDocuments({}),
                db.collection(COLLECTIONS.auditLogs).countDocuments({}),
            ]);
        } catch {
            // ignore
        }
    }

    return NextResponse.json({
        ...bundle,
        status: {
            dbConfigured: isDbConfigured(),
            cloudinaryConfigured: isCloudinaryConfigured(),
            geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
            telegramBotConfigured: Boolean(process.env.TELEGRAM_BOT_TOKEN),
            telegramLinked: Boolean(chatId),
            maskedChatId: chatId ? `***${chatId.slice(-4)}` : null,
            sessionCount,
            auditCount,
            currentSessionShort: auth.session.sessionId.slice(0, 8),
        },
    });
}
