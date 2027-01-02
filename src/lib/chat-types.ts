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

export interface LiveChatOpenDetail {
    origin?: {
        x: number;
        y: number;
        w: number;
        h: number;
    };
}

export const OPEN_LIVE_CHAT_EVENT = "jiredoy:open-live-chat";

export function dispatchOpenLiveChat(originEl?: HTMLElement | null): void {
    if (typeof window === "undefined") return;
    let detail: LiveChatOpenDetail = {};
    if (originEl && typeof originEl.getBoundingClientRect === "function") {
        const r = originEl.getBoundingClientRect();
        detail = {
            origin: {
                x: r.left + r.width / 2,
                y: r.top + r.height / 2,
                w: r.width,
                h: r.height,
            },
        };
    }
    window.dispatchEvent(new CustomEvent<LiveChatOpenDetail>(OPEN_LIVE_CHAT_EVENT, { detail }));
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
