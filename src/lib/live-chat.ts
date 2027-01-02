import crypto from "node:crypto";
import type { Db } from "mongodb";
import { z } from "zod";
import { COLLECTIONS, getDb, isDbConfigured } from "./db";
import { deleteFromCloudinary, isCloudinaryConfigured } from "./cloudinary";

export interface ChatIpEntry {
    ip: string;
    ua?: string;
    lastSeenAt: string;
}

export interface PublicChatThread {
    threadId: string;
    name: string;
    email: string;
    status: "open" | "closed";
    starred?: boolean;
    lastMessageText: string;
    lastSender: "visitor" | "admin";
    unreadByAdmin: number;
    unreadByVisitor: number;
    ip?: string;
    ua?: string;
    ipHistory?: ChatIpEntry[];
    createdAt: string;
    updatedAt: string;
}

export interface ChatMessageDTO {
    id: string;
    threadId: string;
    sender: "visitor" | "admin" | "system";
    text: string;
    imageUrl?: string;
    imageWidth?: number;
    imageHeight?: number;
    prevIp?: string;
    newIp?: string;
    kind?: string;
    deletedByVisitor?: boolean;
    deletedByVisitorAt?: string;
    createdAt: string;
}

export interface ClearedIpEntry {
    ip: string;
    clearedAt: Date | string;
}

export function getIpClearedAt(thread: Record<string, unknown>, ip: string): Date | null {
    if (!ip || !Array.isArray(thread.visitorClearedIps)) return null;
    for (const item of thread.visitorClearedIps as ClearedIpEntry[]) {
        if (item && item.ip === ip && item.clearedAt) {
            const d = item.clearedAt instanceof Date ? item.clearedAt : new Date(String(item.clearedAt));
            if (!Number.isNaN(d.getTime())) return d;
        }
    }
    return null;
}

export function upsertClearedIpList(existing: unknown, ip: string, clearedAt: Date): ClearedIpEntry[] {
    const map = new Map<string, ClearedIpEntry>();
    if (Array.isArray(existing)) {
        for (const item of existing as ClearedIpEntry[]) {
            if (item && typeof item.ip === "string" && item.ip.trim()) {
                map.set(item.ip.trim(), item);
            }
        }
    }
    map.set(ip.trim(), { ip: ip.trim(), clearedAt });
    return Array.from(map.values()).slice(-25);
}

export interface VisitorTokenEntry {
    hash: string;
    since?: Date | string | null;
    ip?: string;
}

const safeChatImageUrl = z
    .string()
    .trim()
    .max(500)
    .refine(
        (v) =>
            v === "" ||
            v.startsWith("https://res.cloudinary.com/") ||
            v.startsWith("/"),
        { message: "Invalid image URL." }
    )
    .optional();

export const startChatSchema = z
    .object({
        name: z.string().trim().min(2, "Please enter your name.").max(60, "Name is too long."),
        email: z.string().trim().email("Please enter a valid email address.").max(120),
        message: z.string().trim().max(1500, "Message is too long.").optional().default(""),
    })
    .refine((d) => d.message.trim().length > 0, {
        message: "Please write a message.",
        path: ["message"],
    });

export const chatMessageSchema = z
    .object({
        text: z.string().trim().max(1500, "Message is too long.").optional().default(""),
        imageUrl: safeChatImageUrl,
        imageWidth: z.number().int().positive().max(4000).optional(),
        imageHeight: z.number().int().positive().max(4000).optional(),
    })
    .refine((d) => d.text.trim().length > 0 || Boolean(d.imageUrl?.trim()), {
        message: "Message or image is required.",
    });

export const visitorSendSchema = z
    .object({
        threadId: z.string().trim().min(8).max(80),
        text: z.string().trim().max(1500, "Message is too long.").optional().default(""),
        imageUrl: safeChatImageUrl,
        imageWidth: z.number().int().positive().max(4000).optional(),
        imageHeight: z.number().int().positive().max(4000).optional(),
    })
    .refine((d) => d.text.trim().length > 0 || Boolean(d.imageUrl?.trim()), {
        message: "Message or image is required.",
    });

export function normalizeChatEmail(raw: string): string {
    return raw.trim().toLowerCase();
}

export interface StoredIpEntry {
    ip: string;
    ua?: string;
    lastSeenAt: Date | string;
}

/**
 * Returns a deduplicated list of visitor IPs ordered newest-first (index 0 = active/latest IP).
 */
export function buildIpHistoryList(
    existing: unknown,
    latest?: { ip?: string; ua?: string; lastSeenAt?: Date | string }
): StoredIpEntry[] {
    const map = new Map<string, StoredIpEntry>();

    const pushEntry = (ipRaw: unknown, uaRaw: unknown, seenRaw: unknown) => {
        const ip = typeof ipRaw === "string" ? ipRaw.trim() : "";
        if (!ip) return;
        const seenDate =
            seenRaw instanceof Date
                ? seenRaw
                : seenRaw
                  ? new Date(String(seenRaw))
                  : new Date(0);
        const validDate = Number.isNaN(seenDate.getTime()) ? new Date(0) : seenDate;
        const ua = typeof uaRaw === "string" && uaRaw.trim() ? uaRaw.trim().slice(0, 140) : undefined;
        const prev = map.get(ip);
        if (!prev) {
            map.set(ip, { ip, ua, lastSeenAt: validDate });
            return;
        }
        const prevTime = prev.lastSeenAt instanceof Date ? prev.lastSeenAt.getTime() : new Date(prev.lastSeenAt).getTime();
        if (validDate.getTime() >= prevTime) {
            map.set(ip, { ip, ua: ua || prev.ua, lastSeenAt: validDate });
        }
    };

    if (Array.isArray(existing)) {
        for (const item of existing) {
            if (item && typeof item === "object") {
                const e = item as Record<string, unknown>;
                pushEntry(e.ip, e.ua, e.lastSeenAt);
            }
        }
    }
    if (latest?.ip) {
        pushEntry(latest.ip, latest.ua, latest.lastSeenAt || new Date());
    }

    return Array.from(map.values())
        .sort((a, b) => {
            const ta = a.lastSeenAt instanceof Date ? a.lastSeenAt.getTime() : new Date(a.lastSeenAt).getTime();
            const tb = b.lastSeenAt instanceof Date ? b.lastSeenAt.getTime() : new Date(b.lastSeenAt).getTime();
            return tb - ta;
        })
        .slice(0, 15);
}

export function messagePreviewText(text: string, imageUrl?: string): string {
    const clean = text.trim();
    if (clean) return clean.slice(0, 180);
    if (imageUrl && imageUrl.trim()) return "📷 Photo";
    return "";
}

export function extractChatCloudinaryPublicId(imageUrl?: string): string | null {
    if (!imageUrl || !imageUrl.startsWith("https://res.cloudinary.com/")) return null;
    const match = imageUrl.match(/\/upload\/(?:v\d+\/)?(ji-redoy-portfolio\/live-chat\/[^.?#]+?)(?:\.[a-z0-9]+)?(?:[?#]|$)/i);
    return match?.[1] || null;
}

export async function cleanupThreadImages(db: Db, threadId: string): Promise<void> {
    if (!isCloudinaryConfigured()) return;
    try {
        const docs = await db
            .collection(COLLECTIONS.chatMessages)
            .find({ threadId, imageUrl: { $exists: true, $ne: "" } }, { projection: { imageUrl: 1 } })
            .toArray();
        const ids = Array.from(
            new Set(
                docs
                    .map((d) => extractChatCloudinaryPublicId(typeof d.imageUrl === "string" ? d.imageUrl : undefined))
                    .filter((v): v is string => Boolean(v))
            )
        );
        if (ids.length === 0) return;
        await Promise.allSettled(ids.map((id) => deleteFromCloudinary(id, "image")));
    } catch {
        // non-blocking cleanup
    }
}

export function hashVisitorToken(rawToken: string): string {
    const pepper = process.env.SESSION_SECRET?.trim() || "live-chat-token-pepper";
    return crypto.createHmac("sha256", pepper).update(rawToken).digest("hex");
}

function hashesMatch(candidateHex: string, storedHex: string): boolean {
    if (!candidateHex || !storedHex) return false;
    try {
        const a = Buffer.from(candidateHex, "hex");
        const b = Buffer.from(storedHex, "hex");
        if (a.length === 0 || a.length !== b.length) return false;
        return crypto.timingSafeEqual(a, b);
    } catch {
        return false;
    }
}

export function verifyVisitorToken(rawToken: string, storedHash: string): boolean {
    if (!rawToken || !storedHash) return false;
    return hashesMatch(hashVisitorToken(rawToken), storedHash);
}

/**
 * Checks a visitor token against the primary hash AND any merged/secondary device tokens.
 * Primary/legacy owners see the full history; secondary tokens issued without proof of ownership
 * only see messages created from their `since` timestamp onward (preventing email-guessing leaks).
 */
export function authorizeVisitorToken(
    rawToken: string,
    thread: Record<string, unknown>
): { ok: true; since?: Date; ip?: string } | { ok: false } {
    if (!rawToken) return { ok: false };
    const candidate = hashVisitorToken(rawToken);

    const primaryHash = typeof thread.visitorTokenHash === "string" ? thread.visitorTokenHash : "";
    if (primaryHash && hashesMatch(candidate, primaryHash)) {
        return {
            ok: true,
            ip: typeof thread.primaryIp === "string" ? thread.primaryIp : undefined,
        };
    }

    const legacyHashes = Array.isArray(thread.visitorTokenHashes)
        ? (thread.visitorTokenHashes as unknown[])
        : [];
    for (const h of legacyHashes) {
        if (typeof h === "string" && hashesMatch(candidate, h)) {
            return { ok: true };
        }
    }

    const entries = Array.isArray(thread.visitorTokens)
        ? (thread.visitorTokens as VisitorTokenEntry[])
        : [];
    for (const entry of entries) {
        if (entry && typeof entry.hash === "string" && hashesMatch(candidate, entry.hash)) {
            const entryIp = typeof entry.ip === "string" && entry.ip.trim() ? entry.ip.trim() : undefined;
            if (!entry.since) return { ok: true, ip: entryIp };
            const d = entry.since instanceof Date ? entry.since : new Date(String(entry.since));
            return Number.isNaN(d.getTime()) ? { ok: true, ip: entryIp } : { ok: true, since: d, ip: entryIp };
        }
    }

    return { ok: false };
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

export async function findThreadByIdOrMerged(
    db: Db,
    threadId: string
): Promise<Record<string, unknown> | null> {
    const doc = await db.collection(COLLECTIONS.chatThreads).findOne({
        $or: [{ threadId }, { mergedFromThreadIds: threadId }],
    });
    return (doc as Record<string, unknown> | null) ?? null;
}

let indexesEnsured = false;

export async function ensureChatIndexes(): Promise<void> {
    if (indexesEnsured || !isDbConfigured()) return;
    indexesEnsured = true;
    try {
        const db = await getDb();
        await Promise.all([
            db.collection(COLLECTIONS.chatThreads).createIndex({ threadId: 1 }, { unique: true }),
            db.collection(COLLECTIONS.chatThreads).createIndex({ email: 1, updatedAt: -1 }),
            db.collection(COLLECTIONS.chatThreads).createIndex({ mergedFromThreadIds: 1 }),
            db.collection(COLLECTIONS.chatThreads).createIndex({ starred: -1, updatedAt: -1 }),
            db.collection(COLLECTIONS.chatThreads).createIndex({ updatedAt: -1 }),
            db.collection(COLLECTIONS.chatMessages).createIndex({ threadId: 1, createdAt: 1 }),
        ]);
    } catch {
        indexesEnsured = false;
    }
}

let mergeInFlight: Promise<void> | null = null;

/**
 * Idempotently merges any duplicate live-chat threads that share the same normalized email.
 * Zero messages are lost: all messages are re-pointed to the newest thread, tokens & old threadIds
 * are preserved on `primary` so open visitor tabs continue syncing seamlessly.
 */
export async function mergeDuplicateEmailThreads(db: Db): Promise<void> {
    if (mergeInFlight) {
        await mergeInFlight;
        return;
    }
    mergeInFlight = (async () => {
        try {
            const all = (await db
                .collection(COLLECTIONS.chatThreads)
                .find({})
                .sort({ updatedAt: -1 })
                .limit(500)
                .toArray()) as Array<Record<string, unknown>>;

            const byEmail = new Map<string, Array<Record<string, unknown>>>();
            for (const doc of all) {
                const email = normalizeChatEmail(String(doc.email || ""));
                if (!email) continue;
                const bucket = byEmail.get(email);
                if (bucket) bucket.push(doc);
                else byEmail.set(email, [doc]);
            }

            for (const [email, group] of byEmail.entries()) {
                if (group.length < 2) continue;

                // group is already sorted newest updatedAt first
                const primary = group[0];
                const primaryId = String(primary.threadId || "");
                if (!primaryId) continue;

                const dups = group.slice(1);
                const dupIds = dups
                    .map((d) => String(d.threadId || ""))
                    .filter((id) => id && id !== primaryId);
                if (dupIds.length === 0) continue;

                // Preserve all tokens & mergedFromThreadIds so open visitor browsers stay valid
                const tokenHashSet = new Set<string>();
                const mergedIdsSet = new Set<string>();
                const tokenEntries: VisitorTokenEntry[] = [];
                const seenEntryHashes = new Set<string>();
                let combinedIps: StoredIpEntry[] = [];
                const combinedCleared = new Map<string, ClearedIpEntry>();

                const collectFrom = (d: Record<string, unknown>) => {
                    if (Array.isArray(d.visitorClearedIps)) {
                        for (const c of d.visitorClearedIps as ClearedIpEntry[]) {
                            if (!c || typeof c.ip !== "string" || !c.ip.trim()) continue;
                            const dt = c.clearedAt instanceof Date ? c.clearedAt : new Date(String(c.clearedAt));
                            const prev = combinedCleared.get(c.ip);
                            const prevDt = prev ? (prev.clearedAt instanceof Date ? prev.clearedAt : new Date(String(prev.clearedAt))) : null;
                            if (!prevDt || dt > prevDt) {
                                combinedCleared.set(c.ip, { ip: c.ip.trim(), clearedAt: dt });
                            }
                        }
                    }
                    combinedIps = buildIpHistoryList(
                        [...combinedIps, ...(Array.isArray(d.ipHistory) ? d.ipHistory : [])],
                        typeof d.ip === "string" && d.ip.trim()
                            ? { ip: d.ip, ua: typeof d.ua === "string" ? d.ua : undefined, lastSeenAt: d.updatedAt instanceof Date ? d.updatedAt : String(d.updatedAt || d.createdAt || "") }
                            : undefined
                    );
                    if (typeof d.visitorTokenHash === "string" && d.visitorTokenHash) {
                        tokenHashSet.add(d.visitorTokenHash);
                    }
                    if (Array.isArray(d.visitorTokenHashes)) {
                        for (const h of d.visitorTokenHashes) {
                            if (typeof h === "string" && h) tokenHashSet.add(h);
                        }
                    }
                    if (Array.isArray(d.visitorTokens)) {
                        for (const e of d.visitorTokens as VisitorTokenEntry[]) {
                            if (e && typeof e.hash === "string" && !seenEntryHashes.has(e.hash)) {
                                seenEntryHashes.add(e.hash);
                                tokenEntries.push(e);
                            }
                        }
                    }
                    if (Array.isArray(d.mergedFromThreadIds)) {
                        for (const id of d.mergedFromThreadIds) {
                            if (typeof id === "string" && id && id !== primaryId) {
                                mergedIdsSet.add(id);
                            }
                        }
                    }
                };
                collectFrom(primary);
                for (const dup of dups) {
                    const dupId = String(dup.threadId || "");
                    if (dupId && dupId !== primaryId) mergedIdsSet.add(dupId);
                    collectFrom(dup);
                }

                // Move all messages into the canonical thread
                await db.collection(COLLECTIONS.chatMessages).updateMany(
                    { threadId: { $in: dupIds } },
                    { $set: { threadId: primaryId } }
                );

                const [latestMsg, earliestMsg] = await Promise.all([
                    db
                        .collection(COLLECTIONS.chatMessages)
                        .find({ threadId: primaryId, sender: { $in: ["visitor", "admin"] } })
                        .sort({ createdAt: -1 })
                        .limit(1)
                        .next(),
                    db
                        .collection(COLLECTIONS.chatMessages)
                        .find({ threadId: primaryId, sender: { $in: ["visitor", "admin"] } })
                        .sort({ createdAt: 1 })
                        .limit(1)
                        .next(),
                ]);

                const totalUnreadAdmin = group.reduce(
                    (sum, d) => sum + (typeof d.unreadByAdmin === "number" ? d.unreadByAdmin : 0),
                    0
                );
                const totalUnreadVisitor = group.reduce(
                    (sum, d) => sum + (typeof d.unreadByVisitor === "number" ? d.unreadByVisitor : 0),
                    0
                );

                const latestDate =
                    latestMsg?.createdAt instanceof Date
                        ? latestMsg.createdAt
                        : primary.updatedAt instanceof Date
                          ? primary.updatedAt
                          : new Date();
                const earliestDate =
                    earliestMsg?.createdAt instanceof Date
                        ? earliestMsg.createdAt
                        : primary.createdAt instanceof Date
                          ? primary.createdAt
                          : latestDate;

                const lastText = latestMsg
                    ? messagePreviewText(
                          String(latestMsg.text || ""),
                          typeof latestMsg.imageUrl === "string" ? latestMsg.imageUrl : undefined
                      )
                    : String(primary.lastMessageText || "");
                const lastSender =
                    latestMsg?.sender === "admin"
                        ? "admin"
                        : latestMsg?.sender === "visitor"
                          ? "visitor"
                          : primary.lastSender === "admin"
                            ? "admin"
                            : "visitor";

                await db.collection(COLLECTIONS.chatThreads).updateOne(
                    { threadId: primaryId },
                    {
                        $set: {
                            email,
                            status: group.some((d) => d.status === "open") ? "open" : "closed",
                            starred: group.some((d) => Boolean(d.starred)),
                            lastMessageText: lastText,
                            lastSender,
                            unreadByAdmin: totalUnreadAdmin,
                            unreadByVisitor: totalUnreadVisitor,
                            visitorTokenHashes: Array.from(tokenHashSet).slice(-10),
                            visitorTokens: tokenEntries.slice(-10),
                            mergedFromThreadIds: Array.from(mergedIdsSet).slice(-20),
                            ...(combinedCleared.size > 0
                                ? { visitorClearedIps: Array.from(combinedCleared.values()).slice(-25) }
                                : {}),
                            ...(combinedIps.length > 0
                                ? {
                                      ip: combinedIps[0].ip,
                                      ua: combinedIps[0].ua || primary.ua || "",
                                      ipHistory: combinedIps,
                                  }
                                : {}),
                            createdAt: earliestDate,
                            updatedAt: latestDate,
                        },
                    }
                );

                // Delete only the empty duplicate shell docs after messages have been moved
                await db.collection(COLLECTIONS.chatThreads).deleteMany({
                    threadId: { $in: dupIds },
                });
            }
        } catch (err) {
            console.error("[live-chat] mergeDuplicateEmailThreads error:", err);
        } finally {
            mergeInFlight = null;
        }
    })();
    await mergeInFlight;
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
        base.starred = Boolean(doc.starred);
        const history = buildIpHistoryList(
            doc.ipHistory,
            typeof doc.ip === "string" && doc.ip.trim()
                ? {
                      ip: doc.ip,
                      ua: typeof doc.ua === "string" ? doc.ua : undefined,
                      lastSeenAt: updatedAt,
                  }
                : undefined
        );
        base.ip = history[0]?.ip || String(doc.ip || "");
        base.ua = history[0]?.ua || String(doc.ua || "");
        base.ipHistory = history.map((h) => ({
            ip: h.ip,
            ...(h.ua ? { ua: h.ua } : {}),
            lastSeenAt:
                h.lastSeenAt instanceof Date
                    ? h.lastSeenAt.toISOString()
                    : String(h.lastSeenAt || updatedAt),
        }));
    }
    return base;
}

export function toMessageDTO(doc: Record<string, unknown>): ChatMessageDTO {
    const sender =
        doc.sender === "admin"
            ? "admin"
            : doc.sender === "system"
              ? "system"
              : "visitor";
    const dto: ChatMessageDTO = {
        id: String(doc._id || ""),
        threadId: String(doc.threadId || ""),
        sender,
        text: String(doc.text || ""),
        createdAt:
            doc.createdAt instanceof Date
                ? doc.createdAt.toISOString()
                : String(doc.createdAt || new Date().toISOString()),
    };
    if (sender === "system") {
        if (typeof doc.kind === "string" && doc.kind) dto.kind = doc.kind;
        if (typeof doc.prevIp === "string" && doc.prevIp) dto.prevIp = doc.prevIp;
        if (typeof doc.newIp === "string" && doc.newIp) dto.newIp = doc.newIp;
    }
    if (doc.deletedByVisitor) {
        dto.deletedByVisitor = true;
        if (doc.deletedByVisitorAt instanceof Date) {
            dto.deletedByVisitorAt = doc.deletedByVisitorAt.toISOString();
        } else if (typeof doc.deletedByVisitorAt === "string") {
            dto.deletedByVisitorAt = doc.deletedByVisitorAt;
        }
    }
    if (typeof doc.imageUrl === "string" && doc.imageUrl) {
        dto.imageUrl = doc.imageUrl;
        if (typeof doc.imageWidth === "number") dto.imageWidth = doc.imageWidth;
        if (typeof doc.imageHeight === "number") dto.imageHeight = doc.imageHeight;
    }
    return dto;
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
