import { ThemeDefaults } from "./theme-registry";

const SYNC_CHANNEL = "jiredoy-portfolio-sync";
const SYNC_STORAGE_KEY = "jiredoy-portfolio-rev";

export interface PortfolioSyncPayload {
    type: "portfolio-updated";
    ts: number;
    themeDefaults?: ThemeDefaults;
}

let sharedChannel: BroadcastChannel | null = null;
const localListeners = new Set<(payload: PortfolioSyncPayload) => void>();

function getChannel(): BroadcastChannel | null {
    if (typeof window === "undefined" || !("BroadcastChannel" in window)) {
        return null;
    }
    if (!sharedChannel) {
        try {
            sharedChannel = new BroadcastChannel(SYNC_CHANNEL);
        } catch {
            sharedChannel = null;
        }
    }
    return sharedChannel;
}

/**
 * Notify every open portfolio & Studio tab immediately after an Admin save.
 * Uses a persistent BroadcastChannel singleton (never closed mid-delivery),
 * localStorage storage-event fallback, and in-tab subscriber dispatch.
 */
export function broadcastPortfolioUpdate(options?: {
    themeDefaults?: ThemeDefaults;
}): void {
    if (typeof window === "undefined") return;
    const payload: PortfolioSyncPayload = {
        type: "portfolio-updated",
        ts: Date.now(),
        ...(options?.themeDefaults ? { themeDefaults: options.themeDefaults } : {}),
    };

    try {
        const ch = getChannel();
        ch?.postMessage(payload);
    } catch {
        // ignore unsupported browser restrictions
    }

    try {
        window.localStorage.setItem(SYNC_STORAGE_KEY, JSON.stringify(payload));
    } catch {
        // ignore private mode storage quota errors
    }

    localListeners.forEach((listener) => {
        try {
            listener(payload);
        } catch {
            // ignore subscriber errors
        }
    });
}

function parseStoragePayload(raw: string | null): PortfolioSyncPayload | null {
    if (!raw) return null;
    try {
        const parsed = JSON.parse(raw) as Partial<PortfolioSyncPayload>;
        if (parsed && typeof parsed === "object" && parsed.type === "portfolio-updated") {
            return {
                type: "portfolio-updated",
                ts: typeof parsed.ts === "number" ? parsed.ts : Date.now(),
                themeDefaults: parsed.themeDefaults,
            };
        }
    } catch {
        // backward compatibility with numeric timestamp strings
    }
    return { type: "portfolio-updated", ts: Date.now() };
}

export function subscribePortfolioUpdates(
    onUpdate: (payload: PortfolioSyncPayload) => void
): () => void {
    if (typeof window === "undefined") return () => {};

    localListeners.add(onUpdate);

    let ch: BroadcastChannel | null = null;
    try {
        if ("BroadcastChannel" in window) {
            ch = new BroadcastChannel(SYNC_CHANNEL);
            ch.onmessage = (ev: MessageEvent<PortfolioSyncPayload>) => {
                if (ev.data?.type === "portfolio-updated") {
                    onUpdate(ev.data);
                }
            };
        }
    } catch {
        ch = null;
    }

    const onStorage = (ev: StorageEvent) => {
        if (ev.key !== SYNC_STORAGE_KEY || !ev.newValue) return;
        const parsed = parseStoragePayload(ev.newValue);
        if (parsed) onUpdate(parsed);
    };
    window.addEventListener("storage", onStorage);

    return () => {
        localListeners.delete(onUpdate);
        window.removeEventListener("storage", onStorage);
        if (ch) {
            try {
                ch.close();
            } catch {
                // ignore
            }
        }
    };
}
