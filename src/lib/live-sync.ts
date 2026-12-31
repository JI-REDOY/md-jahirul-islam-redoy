const SYNC_CHANNEL = "jiredoy-portfolio-sync";
const SYNC_STORAGE_KEY = "jiredoy-portfolio-rev";

/**
 * Notify every open public portfolio tab in this browser immediately after an Admin save.
 * Uses BroadcastChannel for instant (<10ms) same-browser sync plus localStorage event fallback.
 */
export function broadcastPortfolioUpdate(): void {
    if (typeof window === "undefined") return;
    const payload = { type: "portfolio-updated", ts: Date.now() };
    try {
        if ("BroadcastChannel" in window) {
            const ch = new BroadcastChannel(SYNC_CHANNEL);
            ch.postMessage(payload);
            ch.close();
        }
    } catch {
        // ignore unsupported browser restrictions
    }
    try {
        window.localStorage.setItem(SYNC_STORAGE_KEY, String(payload.ts));
    } catch {
        // ignore private mode storage quota errors
    }
}

export function subscribePortfolioUpdates(onUpdate: () => void): () => void {
    if (typeof window === "undefined") return () => {};
    let ch: BroadcastChannel | null = null;
    try {
        if ("BroadcastChannel" in window) {
            ch = new BroadcastChannel(SYNC_CHANNEL);
            ch.onmessage = (ev) => {
                if (ev.data?.type === "portfolio-updated") {
                    onUpdate();
                }
            };
        }
    } catch {
        ch = null;
    }

    const onStorage = (ev: StorageEvent) => {
        if (ev.key === SYNC_STORAGE_KEY && ev.newValue) {
            onUpdate();
        }
    };
    window.addEventListener("storage", onStorage);

    return () => {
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
