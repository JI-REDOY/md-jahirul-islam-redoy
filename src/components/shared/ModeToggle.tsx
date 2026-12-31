"use client";

import React from "react";
import { useTheme } from "@/context/ThemeContext";

const ModeToggle = ({ variant = "default" }: { variant?: "default" | "hud" }) => {
    const { mode, toggleMode } = useTheme();
    const isDark = mode === "dark";

    const shapeClasses =
        variant === "hud"
            ? "h-7 w-7 rounded-full bg-[var(--text-primary)]/[0.06] border-[var(--border-color)]"
            : "h-9 w-9 rounded-full bg-[var(--bg-card)] border-[var(--border-color)]";

    return (
        <button
            type="button"
            onClick={toggleMode}
            aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
            title={`Switch to ${isDark ? "light" : "dark"} mode`}
            className={`relative flex shrink-0 items-center justify-center border text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-accent ${shapeClasses}`}
        >

            {/* Moon Icon */}
            <span
                key={`moon-${mode}`}
                className={`absolute inset-0 flex items-center justify-center ${
                    isDark
                        ? "animate-rotate-in-clockwise"
                        : "animate-rotate-out-clockwise"
                }`}
            >
                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4"
                >
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
            </span>

            {/* Sun Icon */}
            <span
                key={`sun-${mode}`}
                className={`absolute inset-0 flex items-center justify-center ${
                    isDark
                        ? "animate-rotate-out-counter"
                        : "animate-rotate-in-counter"
                }`}
            >
                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4"
                >
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                </svg>
            </span>

        </button>
    );
};

export default ModeToggle;