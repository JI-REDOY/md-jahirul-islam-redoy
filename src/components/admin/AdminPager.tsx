"use client";

import React from "react";

interface AdminPagerProps {
    page: number;
    totalItems: number;
    pageSize: number;
    onPageChange: (nextPage: number) => void;
    label?: string;
}

/**
 * Compact, touch-friendly pagination bar for all Admin Studio lists.
 * Keeps every tab fixed-screen & zero-endless-scroll on both phone and desktop.
 */
export default function AdminPager({
    page,
    totalItems,
    pageSize,
    onPageChange,
    label = "items",
}: AdminPagerProps) {
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    if (totalPages <= 1) return null;

    const safePage = Math.min(Math.max(1, page), totalPages);
    const start = (safePage - 1) * pageSize + 1;
    const end = Math.min(totalItems, safePage * pageSize);

    return (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--border-color)]/70 pt-2.5">
            <span className="font-mono-code text-[10.5px] tabular-nums text-[var(--text-muted)]">
                {start}–{end} of {totalItems} {label}
            </span>
            <div className="flex items-center gap-1.5">
                <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => onPageChange(safePage - 1)}
                    aria-label="Previous page"
                    className="inline-flex h-8 items-center rounded-full border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-3 text-[11px] font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-accent disabled:cursor-not-allowed disabled:opacity-35"
                >
                    ‹ Prev
                </button>
                <span className="min-w-[46px] text-center font-mono-code text-[11px] font-bold tabular-nums text-[var(--text-primary)]">
                    {safePage} / {totalPages}
                </span>
                <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => onPageChange(safePage + 1)}
                    aria-label="Next page"
                    className="inline-flex h-8 items-center rounded-full border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-3 text-[11px] font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-accent disabled:cursor-not-allowed disabled:opacity-35"
                >
                    Next ›
                </button>
            </div>
        </div>
    );
}
