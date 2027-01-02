"use client";

import React, { useEffect } from "react";

export default function ChatLightbox({
    url,
    onClose,
}: {
    url: string | null;
    onClose: () => void;
}) {
    useEffect(() => {
        if (!url) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [url, onClose]);

    if (!url) return null;

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Image preview"
            className="fixed inset-0 z-[190] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                className="relative flex max-h-[90svh] max-w-[92vw] flex-col items-center gap-3"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex w-full items-center justify-end gap-2">
                    <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-full border border-white/25 bg-black/60 px-3 py-1.5 font-mono-code text-[11px] font-semibold text-white transition-colors hover:border-white/60"
                    >
                        Open original ↗
                    </a>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close image preview"
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/60 text-white transition-colors hover:border-white/60"
                    >
                        <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                    </button>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src={url}
                    alt="Chat image preview"
                    className="max-h-[82svh] max-w-[90vw] rounded-2xl border border-white/15 object-contain shadow-2xl"
                />
            </div>
        </div>
    );
}
