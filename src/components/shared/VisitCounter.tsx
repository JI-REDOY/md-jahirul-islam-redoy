"use client";

import React, { useEffect, useState } from "react";

// Prevent duplicate fetches across StrictMode double-mounts or multiple renders
let cachedVisitPromise: Promise<number | null> | null = null;

function fetchVisitCountOnce(): Promise<number | null> {
    if (cachedVisitPromise) return cachedVisitPromise;

    cachedVisitPromise = new Promise((resolve) => {
        setTimeout(() => {
            const hasVisitedThisSession =
                typeof window !== "undefined" &&
                sessionStorage.getItem("jiredoy-visited") === "true";

            const method = hasVisitedThisSession ? "GET" : "POST";

            fetch("/api/track-visit", { method })
                .then((res) => res.json())
                .then((data) => {
                    const value = data?.data?.up_count;
                    if (typeof value === "number") {
                        sessionStorage.setItem("jiredoy-visited", "true");
                        resolve(value);
                    } else {
                        resolve(null);
                    }
                })
                .catch(() => resolve(null));
        }, 400);
    });

    return cachedVisitPromise;
}

const VisitCounter = ({ variant = "default" }: { variant?: "default" | "hud" }) => {
    const [count, setCount] = useState<number | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        let active = true;
        fetchVisitCountOnce().then((val) => {
            if (!active) return;
            setCount(val);
            setIsLoading(false);
        });
        return () => {
            active = false;
        };
    }, []);

    const formattedCount = count?.toLocaleString("en-US") ?? "—";

    if (variant === "hud") {
        return (
            <div
                className="flex items-center gap-1.5 font-poster text-[10px] font-bold tracking-[0.08em] text-[var(--text-primary)]"
                title="Total portfolio visits"
            >
                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-3.5 w-3.5 shrink-0 text-accent"
                    aria-hidden="true"
                >
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                </svg>
                <span className="tabular-nums">
                    {isLoading ? "..." : formattedCount}
                </span>
            </div>
        );
    }

    return (
        <div
            className="flex items-center gap-1.5 rounded-full border border-[var(--border-color)] bg-[var(--bg-card)] px-3 py-1.5 font-mono-code text-xs font-medium text-[var(--text-secondary)] backdrop-blur-md transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
            title="Total portfolio visits"
        >
            <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3.5 w-3.5 text-accent"
            >
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
            </svg>
            <span className="tabular-nums">
                {isLoading ? "..." : formattedCount}
            </span>
        </div>
    );
};

export default VisitCounter;
