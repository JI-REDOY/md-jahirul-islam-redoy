"use client";

import React from "react";
import { useTheme } from "@/context/ThemeContext";

const ModeToggle = ({
    variant = "default",
}: {
    variant?: "default" | "hud" | "admin";
}) => {
    const { mode, toggleMode } = useTheme();
    const isDark = mode === "dark";

    const shapeClasses =
        variant === "admin"
            ? "h-6 w-6 xl:h-[26px] xl:w-[26px] rounded-full bg-[var(--bg-card-solid)] border-[var(--border-hover)]"
            : variant === "hud"
              ? "h-7 w-7 rounded-full bg-[var(--text-primary)]/[0.06] border-[var(--border-color)]"
              : "h-9 w-9 rounded-full bg-[var(--bg-card)] border-[var(--border-color)]";

    const iconSize = variant === "admin" ? "h-3.5 w-3.5" : "h-[15px] w-[15px]";

    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();
        toggleMode({
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2,
        });
    };

    return (
        <button
            type="button"
            onClick={handleClick}
            aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
            title={`Switch to ${isDark ? "light" : "dark"} mode`}
            aria-pressed={!isDark}
            data-mode={mode}
            className={`mode-toggle-btn group relative flex shrink-0 items-center justify-center overflow-hidden border text-[var(--text-primary)] transition-[border-color,background-color,color,transform] duration-200 hover:border-[var(--accent)] hover:text-accent active:scale-[0.92] ${shapeClasses}`}
        >
            {/* Subtle warm/cool ambient tint inside the pill button */}
            <span
                aria-hidden="true"
                className="mode-toggle-halo pointer-events-none absolute inset-0 rounded-full"
                style={{
                    background: isDark
                        ? "radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--accent) 18%, transparent), transparent 70%)"
                        : "radial-gradient(circle at 50% 50%, rgba(245, 158, 11, 0.2), transparent 72%)",
                }}
            />

            {/* Moon + Star (dark mode) — interruptible CSS transition */}
            <span
                aria-hidden="true"
                className={`mode-toggle-icon mode-toggle-moon ${isDark ? "is-active" : "is-hidden"}`}
            >
                <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={iconSize}
                >
                    <path
                        d="M20.354 15.354A9 9 0 0 1 8.646 3.646 9.003 9.003 0 0 0 12 21a9.003 9.003 0 0 0 8.354-5.646Z"
                        fill="currentColor"
                        fillOpacity="0.16"
                    />
                    <path d="M18.5 5.2v2.6M17.2 6.5h2.6" strokeWidth="1.7" />
                </svg>
            </span>

            {/* Crisp Sun + Rays (light mode) — interruptible CSS transition */}
            <span
                aria-hidden="true"
                className={`mode-toggle-icon mode-toggle-sun ${isDark ? "is-hidden" : "is-active"}`}
            >
                <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={iconSize}
                >
                    <circle cx="12" cy="12" r="4.1" fill="currentColor" fillOpacity="0.18" />
                    <path d="M12 2.4v2.1M12 19.5v2.1M4.6 4.6l1.5 1.5M17.9 17.9l1.5 1.5M2.4 12h2.1M19.5 12h2.1M4.6 19.4l1.5-1.5M17.9 6.1l1.5-1.5" />
                </svg>
            </span>
        </button>
    );
};

export default ModeToggle;
