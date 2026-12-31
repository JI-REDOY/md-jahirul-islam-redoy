"use client";

import React, { useState, useRef, useEffect } from "react";
import { useTheme, DarkColor, LightColor, Color } from "@/context/ThemeContext";

const darkColors: {
    value: DarkColor;
    label: string;
    color: string;
    color2: string;
}[] = [
    { value: "burgundy", label: "iPhone Burgundy", color: "#D9526F", color2: "#4D1821" },
    { value: "matcha", label: "Matcha Cream", color: "#9DC47E", color2: "#F2EAD7" },
    { value: "sky", label: "Sky Blue", color: "#38BDF8", color2: "#0284C7" },
    { value: "yellow", label: "Solar Yellow", color: "#FACC15", color2: "#CA8A04" },
    { value: "purple", label: "Royal Amethyst", color: "#A855F7", color2: "#6D28D9" },
    { value: "titanium", label: "Titanium Noir", color: "#F4F4F5", color2: "#A1A1AA" },
    { value: "lime", label: "Neon Lime", color: "#C8F528", color2: "#84CC16" },
    { value: "emerald", label: "Racing Emerald", color: "#2DD49A", color2: "#059669" },
    { value: "copper", label: "Anodized Copper", color: "#E07B47", color2: "#9A3412" },
];

const lightColors: {
    value: LightColor;
    label: string;
    color: string;
    color2: string;
}[] = [
    { value: "burgundy", label: "iPhone Burgundy", color: "#4D1821", color2: "#7A2332" },
    { value: "matcha", label: "Matcha Cream", color: "#4F7539", color2: "#F2EAD7" },
    { value: "sky", label: "Sky Blue", color: "#0284C7", color2: "#0369A1" },
    { value: "yellow", label: "Solar Gold", color: "#CA8A04", color2: "#A16207" },
    { value: "purple", label: "Royal Amethyst", color: "#6D28D9", color2: "#9333EA" },
    { value: "obsidian", label: "Gallery Ink", color: "#111113", color2: "#3F3F46" },
    { value: "emerald", label: "Botanical Pine", color: "#065F46", color2: "#047857" },
    { value: "copper", label: "Burnt Sienna", color: "#9A3412", color2: "#C2410C" },
];

const ColorDropdown = () => {
    const { mode, color, setColor } = useTheme();
    const [openForMode, setOpenForMode] = useState<string | null>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);

    const open = openForMode === mode;
    const activeColors = mode === "dark" ? darkColors : lightColors;
    const currentColor =
        activeColors.find((c) => c.value === color) || activeColors[0];

    const handleSelect = (value: Color) => {
        setColor(value);
        setOpenForMode(null);
    };

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (
                dropdownRef.current &&
                !dropdownRef.current.contains(event.target as Node)
            ) {
                setOpenForMode(null);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    return (
        <div ref={dropdownRef} className="relative w-full sm:w-[164px]">
            <button
                type="button"
                onClick={() => setOpenForMode(open ? null : mode)}
                aria-expanded={open}
                aria-label="Choose poster color edition"
                className="flex w-full items-center justify-between gap-2 rounded-full border border-[var(--border-color)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] backdrop-blur-md transition-colors hover:border-[var(--accent)] sm:text-[13px]"
            >
                <div className="flex min-w-0 items-center gap-2">
                    <span
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{
                            background: `linear-gradient(135deg, ${currentColor.color}, ${currentColor.color2})`,
                            boxShadow: `0 0 8px ${currentColor.color}`,
                        }}
                    />
                    <span className="truncate">{currentColor.label}</span>
                </div>
                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={`h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)] transition-transform duration-200 ${
                        open ? "rotate-180" : ""
                    }`}
                >
                    <polyline points="6 9 12 15 18 9" />
                </svg>
            </button>

            {open && (
                <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card-solid)]/95 p-1.5 shadow-2xl backdrop-blur-xl sm:left-auto sm:right-0 sm:w-52">
                    <div className="px-3 pb-1.5 pt-1 font-mono-code text-[9px] font-semibold uppercase tracking-[0.22em] text-[var(--text-muted)]">
                        Poster Edition
                    </div>
                    {activeColors.map((item) => {
                        const isActive = color === item.value;
                        return (
                            <button
                                key={item.value}
                                type="button"
                                onClick={() => handleSelect(item.value)}
                                className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors sm:text-[13px] ${
                                    isActive
                                        ? "bg-[var(--accent-soft)] text-accent"
                                        : "text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]"
                                }`}
                            >
                                <div className="flex items-center gap-2.5">
                                    <span
                                        className="h-3 w-3 rounded-full"
                                        style={{
                                            background: `linear-gradient(135deg, ${item.color}, ${item.color2})`,
                                            boxShadow: `0 0 8px ${item.color}`,
                                        }}
                                    />
                                    <span>{item.label}</span>
                                </div>
                                {isActive && (
                                    <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="3"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        className="h-3.5 w-3.5"
                                    >
                                        <polyline points="20 6 9 17 4 12" />
                                    </svg>
                                )}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default ColorDropdown;
