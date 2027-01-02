"use client";

import React, { useEffect, useState } from "react";

export interface AdminNotice {
    id: number;
    msg: string;
    tone: "ok" | "err";
}

export default function AdminNavToast({
    notice,
    onDismiss,
    variant = "desktop",
}: {
    notice: AdminNotice | null;
    onDismiss: () => void;
    variant?: "desktop" | "mobile";
}) {
    const [paused, setPaused] = useState(false);

    const durationMs = notice?.tone === "err" ? 5000 : 3600;

    useEffect(() => {
        if (!notice || paused) return;
        const isDesktop = window.matchMedia("(min-width: 1024px)").matches;
        if ((variant === "desktop") !== isDesktop) return;
        const timer = window.setTimeout(onDismiss, durationMs);
        return () => window.clearTimeout(timer);
    }, [notice, paused, durationMs, onDismiss, variant]);

    if (!notice) return null;

    const isErr = notice.tone === "err";
    const bgStyle: React.CSSProperties = isErr
        ? {
              background:
                  "linear-gradient(135deg, color-mix(in srgb, #f43f5e 22%, var(--bg-card-solid)) 0%, color-mix(in srgb, #e11d48 12%, var(--bg-primary)) 100%)",
              borderColor: "rgba(251, 113, 133, 0.65)",
              boxShadow:
                  "0 10px 26px -10px rgba(244, 63, 94, 0.45), inset 0 1px 0 rgba(255,255,255,0.08)",
              color: "var(--text-primary)",
          }
        : {
              background:
                  "linear-gradient(135deg, color-mix(in srgb, var(--accent) 26%, var(--bg-card-solid)) 0%, color-mix(in srgb, var(--accent) 14%, var(--bg-primary)) 100%)",
              borderColor: "color-mix(in srgb, var(--accent) 68%, transparent)",
              boxShadow:
                  "0 10px 26px -10px var(--accent-glow), inset 0 1px 0 color-mix(in srgb, var(--accent) 22%, transparent)",
              color: "var(--text-primary)",
          };

    const pill = (
        <div
            key={notice.id}
            role={isErr ? "alert" : "status"}
            aria-live={isErr ? "assertive" : "polite"}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onTouchStart={() => setPaused(true)}
            onTouchEnd={() => setPaused(false)}
            style={bgStyle}
            className="toast-nav-in pointer-events-auto relative flex max-w-full items-center gap-2.5 overflow-hidden rounded-full border py-1.5 pl-2 pr-1.5 backdrop-blur-xl"
        >
            {/* Status icon badge */}
            <span
                aria-hidden="true"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                style={{
                    backgroundColor: isErr ? "#f43f5e" : "var(--accent)",
                    color: isErr ? "#fff1f2" : "var(--accent-fg)",
                }}
            >
                {isErr ? (
                    <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="9" />
                        <line x1="12" y1="8" x2="12" y2="12" />
                        <line x1="12" y1="16" x2="12.01" y2="16" />
                    </svg>
                ) : (
                    <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                    </svg>
                )}
            </span>

            <span className="truncate font-heading text-[12.5px] font-semibold tracking-[0.01em] sm:text-[13px]">
                {notice.msg}
            </span>

            <button
                type="button"
                onClick={onDismiss}
                aria-label="Dismiss notification"
                title="Dismiss"
                className="ml-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--text-primary)]/10 hover:text-[var(--text-primary)] active:scale-90"
            >
                <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
            </button>

            {/* Live auto-dismiss countdown bar (pauses cleanly on hover/touch) */}
            <span
                aria-hidden="true"
                className="toast-progress-bar pointer-events-none absolute bottom-0 left-0 h-[2px] w-full origin-left"
                style={{
                    backgroundColor: isErr ? "#fb7185" : "var(--accent)",
                    animationDuration: `${durationMs}ms`,
                    animationPlayState: paused ? "paused" : "running",
                }}
            />
        </div>
    );

    if (variant === "mobile") {
        return (
            <div className="pointer-events-none fixed inset-x-3 top-[max(10px,env(safe-area-inset-top))] z-[175] flex justify-center lg:hidden">
                {pill}
            </div>
        );
    }

    return (
        <div className="pointer-events-none hidden min-w-0 flex-1 items-center justify-center px-3 lg:flex">
            {pill}
        </div>
    );
}
