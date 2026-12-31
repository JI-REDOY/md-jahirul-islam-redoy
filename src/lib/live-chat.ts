import crypto from "node:crypto";
import { z } from "zod";
import { COLLECTIONS, getDb, isDbConfigured } from "./db";

export interface PublicChatThread {
    threadId: string;
    name: string;
    email: string;
    status: "open" | "closed";
    lastMessageText: string;
    lastSender: "visitor" | "admin";
    unreadByAdmin: number;
    unreadByVisitor: number;
    ip?: string;
    ua?: string;
    createdAt: string;
    updatedAt: string;
}

export interface ChatMessageDTO {
    id: string;
    threadId: string;
    sender: "visitor" | "admin";
    text: string;
    createdAt: string;
}

export const startChatSchema = z.object({
    name: z.string().trim().min(2, "Please enter your name.").max(60, "Name is too long."),
    email: z.string().trim().email("Please enter a valid email address.").max(120),
    message: z.string().trim().min(1, "Please write a message.").max(1500, "Message is too long."),
});

export const chatMessageSchema = z.object({
    text: z.string().trim().min(1, "Message cannot be empty.").max(1500, "Message is too long."),
});

export const visitorSendSchema = z.object({
    threadId: z.string().trim().min(8).max(80),
    text: z.string().trim().min(1, "Message cannot be empty.").max(1500, "Message is too long."),
});

export function hashVisitorToken(rawToken: string): string {
    const pepper = process.env.SESSION_SECRET?.trim() || "live-chat-token-pepper";
    return crypto.createHmac("sha256", pepper).update(rawToken).digest("hex");
}

export function verifyVisitorToken(rawToken: string, storedHash: string): boolean {
    if (!rawToken || !storedHash) return false;
    const candidate = hashVisitorToken(rawToken);
    const a = Buffer.from(candidate, "hex");
    const b = Buffer.from(storedHash, "hex");
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
}

export function createThreadCredentials(): {
    threadId: string;
    rawToken: string;
    tokenHash: string;
} {
    const threadId = crypto.randomBytes(12).toString("hex");
    const rawToken = crypto.randomBytes(24).toString("base64url");
    return {
        threadId,
        rawToken,
        tokenHash: hashVisitorToken(rawToken),
    };
}

let indexesEnsured = false;

export async function ensureChatIndexes(): Promise<void> {
    if (indexesEnsured || !isDbConfigured()) return;
    indexesEnsured = true;
    try {
        const db = await getDb();
        await Promise.all([
            db.collection(COLLECTIONS.chatThreads).createIndex({ threadId: 1 }, { unique: true }),
            db.collection(COLLECTIONS.chatThreads).createIndex({ updatedAt: -1 }),
            db.collection(COLLECTIONS.chatMessages).createIndex({ threadId: 1, createdAt: 1 }),
        ]);
    } catch {
        indexesEnsured = false;
    }
}

export function toThreadDTO(
    doc: Record<string, unknown>,
    includeMeta = false
): PublicChatThread {
    const createdAt =
        doc.createdAt instanceof Date
            ? doc.createdAt.toISOString()
            : String(doc.createdAt || new Date().toISOString());
    const updatedAt =
        doc.updatedAt instanceof Date
            ? doc.updatedAt.toISOString()
            : String(doc.updatedAt || createdAt);
    const base: PublicChatThread = {
        threadId: String(doc.threadId || ""),
        name: String(doc.name || "Visitor"),
        email: String(doc.email || ""),
        status: doc.status === "closed" ? "closed" : "open",
        lastMessageText: String(doc.lastMessageText || ""),
        lastSender: doc.lastSender === "admin" ? "admin" : "visitor",
        unreadByAdmin: typeof doc.unreadByAdmin === "number" ? doc.unreadByAdmin : 0,
        unreadByVisitor: typeof doc.unreadByVisitor === "number" ? doc.unreadByVisitor : 0,
        createdAt,
        updatedAt,
    };
    if (includeMeta) {
        base.ip = String(doc.ip || "");
        base.ua = String(doc.ua || "");
    }
    return base;
}

export function toMessageDTO(doc: Record<string, unknown>): ChatMessageDTO {
    return {
        id: String(doc._id || ""),
        threadId: String(doc.threadId || ""),
        sender: doc.sender === "admin" ? "admin" : "visitor",
        text: String(doc.text || ""),
        createdAt:
            doc.createdAt instanceof Date
                ? doc.createdAt.toISOString()
                : String(doc.createdAt || new Date().toISOString()),
    };
}

/**
 * Simple fixed-window MongoDB rate limiter for public live-chat writes.
 */
export async function checkChatRateLimit(
    bucket: string,
    maxCount: number,
    windowMs: number
): Promise<boolean> {
    if (!isDbConfigured()) return true;
    try {
        const db = await getDb();
        const now = Date.now();
        const slot = Math.floor(now / windowMs);
        const key = `chat:${bucket}:${slot}`;
        const expiresAt = new Date(now + windowMs * 2);

        const res = await db.collection(COLLECTIONS.rateLimits).findOneAndUpdate(
            { _key: key },
            {
                $inc: { count: 1 },
                $setOnInsert: { expiresAt, createdAt: new Date() },
            },
            { upsert: true, returnDocument: "after" }
        );
        const count = typeof res?.count === "number" ? res.count : 1;
        return count <= maxCount;
    } catch {
        return true;
    }
}

export function formatChatTime(raw: string): { time: string; shortDate: string; rel: string } {
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return { time: "", shortDate: "", rel: "" };
    const time = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Dhaka",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
    }).format(d);
    const shortDate = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Dhaka",
        day: "2-digit",
        month: "short",
    }).format(d);
    const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
    let rel = "now";
    if (diffSec >= 86400) rel = `${Math.floor(diffSec / 86400)}d`;
    else if (diffSec >= 3600) rel = `${Math.floor(diffSec / 3600)}h`;
    else if (diffSec >= 60) rel = `${Math.floor(diffSec / 60)}m`;
    else if (diffSec >= 10) rel = `${diffSec}s`;
    return { time, shortDate, rel };
}
