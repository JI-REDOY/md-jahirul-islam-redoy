"use client";

import React, { useEffect, useState } from "react";

interface ClockSnapshot {
    weekday: string;
    day: string;
    month: string;
    hours12: string;
    hours24: string;
    minutes: string;
    seconds: string;
    secNum: number;
    period: string;
    vibeLabel: string;
    vibeKey: "morning" | "peak" | "evening" | "night";
}

function getDhakaVibe(hour24: number): { label: string; key: ClockSnapshot["vibeKey"] } {
    if (hour24 >= 5 && hour24 < 12) return { label: "MORNING", key: "morning" };
    if (hour24 >= 12 && hour24 < 17) return { label: "PEAK", key: "peak" };
    if (hour24 >= 17 && hour24 < 21) return { label: "EVENING", key: "evening" };
    return { label: "NIGHT OWL", key: "night" };
}

function VibeGlyph({ kind }: { kind: ClockSnapshot["vibeKey"] }) {
    const cls = "h-[12px] w-[12px] shrink-0 text-accent";
    switch (kind) {
        case "morning":
            return (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={cls} aria-hidden="true">
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2" />
                </svg>
            );
        case "peak":
            return (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={cls} aria-hidden="true">
                    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                </svg>
            );
        case "evening":
            return (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={cls} aria-hidden="true">
                    <path d="M12 10V2M4.93 10.93l1.41 1.41M2 18h2M20 18h2M19.07 10.93l-1.41 1.41M22 22H2M16 18a4 4 0 0 0-8 0" />
                </svg>
            );
        case "night":
            return (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={cls} aria-hidden="true">
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
            );
    }
}

function formatDhakaNow(): ClockSnapshot {
    const now = new Date();
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Dhaka",
        weekday: "short",
        month: "short",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
    }).formatToParts(now);

    const hour24Str = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Dhaka",
        hour: "2-digit",
        hourCycle: "h23",
    }).format(now);
    const hour24Num = parseInt(hour24Str, 10) || 0;
    const vibe = getDhakaVibe(hour24Num);

    const get = (type: Intl.DateTimeFormatPartTypes) =>
        parts.find((p) => p.type === type)?.value.toUpperCase() ?? "";

    const seconds = get("second");

    return {
        weekday: get("weekday"),
        day: get("day"),
        month: get("month"),
        hours12: get("hour"),
        hours24: String(hour24Num).padStart(2, "0"),
        minutes: get("minute"),
        seconds,
        secNum: parseInt(seconds, 10) || 0,
        period: get("dayPeriod"),
        vibeLabel: vibe.label,
        vibeKey: vibe.key,
    };
}

export default function LiveClock({
    variant = "default",
}: {
    variant?: "default" | "nav";
}) {
    const [clock, setClock] = useState<ClockSnapshot | null>(null);
    const [is24h, setIs24h] = useState(false);

    useEffect(() => {
        const tick = () => setClock(formatDhakaNow());
        const rafId = requestAnimationFrame(tick);
        const interval = setInterval(tick, 1000);
        return () => {
            cancelAnimationFrame(rafId);
            clearInterval(interval);
        };
    }, []);

    const hours = clock ? (is24h ? clock.hours24 : clock.hours12) : "--";
    const secPct = clock ? (clock.secNum / 59) * 100 : 0;

    if (variant === "nav") {
        return (
            <button
                type="button"
                onClick={() => setIs24h((prev) => !prev)}
                className="group relative hidden h-[28px] shrink-0 select-none items-center gap-2 overflow-hidden rounded-full border border-[var(--border-color)] bg-[var(--bg-card)] px-2.5 transition-[border-color,transform] duration-200 hover:border-[var(--accent)]/55 active:scale-[0.98] sm:inline-flex"
                title={`Dhaka, Bangladesh (UTC+6) · Click to switch to ${is24h ? "12-hour" : "24-hour"} format`}
                aria-label={
                    clock
                        ? `Current Dhaka time: ${clock.weekday}, ${clock.day} ${clock.month}, ${hours}:${clock.minutes}:${clock.seconds} ${is24h ? "24-hour" : clock.period} BST. Click to toggle 12 or 24 hour format.`
                        : "Current Dhaka time"
                }
                aria-pressed={is24h}
            >
                <span
                    aria-hidden="true"
                    className="h-[5.5px] w-[5.5px] shrink-0 rounded-full bg-[var(--accent)]"
                />
                <span className="hidden font-mono-code text-[9.5px] font-semibold tracking-[0.1em] text-[var(--text-secondary)] 2xl:inline">
                    {clock ? `${clock.weekday} ${clock.day}` : "--- --"}
                </span>
                <span aria-hidden="true" className="hidden h-2.5 w-px bg-[var(--border-hover)] 2xl:inline" />
                <span className="flex items-baseline font-mono-code text-[11px] font-bold leading-none tabular-nums tracking-[0.03em] text-[var(--text-primary)]">
                    <span>{hours}</span>
                    <span className="mx-[1px] text-accent">:</span>
                    <span>{clock ? clock.minutes : "--"}</span>
                    <span className="ml-[2px] hidden text-[9.5px] font-semibold text-accent/90 xl:inline">
                        {clock ? clock.seconds : "--"}
                    </span>
                </span>
                <span className="font-mono-code text-[8.5px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                    {is24h ? "24H" : clock ? clock.period : "--"}
                </span>
                <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-0 left-0 right-0 h-[1.5px] bg-[var(--border-color)]/50"
                >
                    <span
                        className="block h-full transition-[width] duration-700 ease-linear"
                        style={{
                            width: `${secPct.toFixed(1)}%`,
                            backgroundColor: "var(--accent)",
                        }}
                    />
                </span>
            </button>
        );
    }

    return (
        <button
            type="button"
            onClick={() => setIs24h((prev) => !prev)}
            className="group relative hidden h-[32px] select-none items-center gap-3 overflow-hidden rounded-full border px-3.5 transition-[border-color,transform] duration-200 hover:border-[var(--accent)]/55 active:scale-[0.985] md:inline-flex"
            style={{
                borderColor: "color-mix(in srgb, var(--accent) 22%, var(--border-hover))",
                backgroundColor: "color-mix(in srgb, var(--bg-card-solid) 86%, transparent)",
                boxShadow:
                    "inset 0 1px 0 var(--rim-top), 0 8px 20px -14px rgba(0,0,0,0.45)",
            }}
            title={`Dhaka, Bangladesh (UTC+6) · Click to switch to ${is24h ? "12-hour" : "24-hour"} format`}
            aria-label={
                clock
                    ? `Current Dhaka time: ${clock.weekday}, ${clock.day} ${clock.month}, ${hours}:${clock.minutes}:${clock.seconds} ${is24h ? "24-hour" : clock.period} BST — ${clock.vibeLabel}. Click to toggle 12 or 24 hour format.`
                    : "Current Dhaka time"
            }
            aria-pressed={is24h}
        >
            <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-6 top-0 h-px opacity-65"
                style={{
                    background:
                        "linear-gradient(90deg, transparent, var(--accent), transparent)",
                }}
            />

            <span className="flex items-center gap-2 font-mono-code text-[10px] leading-none">
                <span className="h-[6px] w-[6px] shrink-0 rounded-full bg-[var(--accent)]" />
                <span className="font-bold tracking-[0.12em] text-accent">
                    {clock ? clock.weekday : "---"}
                </span>
                <span className="font-medium tracking-[0.06em] tabular-nums text-[var(--text-secondary)]">
                    {clock ? `${clock.day} ${clock.month}` : "-- ---"}
                </span>
            </span>

            <span aria-hidden="true" className="h-3 w-px bg-[var(--border-hover)]" />

            <span className="flex items-baseline gap-1.5 font-mono-code leading-none tabular-nums">
                <span className="flex items-baseline text-[13px] font-bold tracking-[0.04em] text-[var(--text-primary)]">
                    <span>{hours}</span>
                    <span className="mx-[1px] text-accent">:</span>
                    <span>{clock ? clock.minutes : "--"}</span>
                    <span className="ml-[2px] text-[10px] font-semibold text-accent/90">
                        {clock ? clock.seconds : "--"}
                    </span>
                </span>
                <span className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                    {is24h ? "24H" : clock ? clock.period : "--"} &middot; BST
                </span>
            </span>

            {clock?.vibeLabel && (
                <>
                    <span aria-hidden="true" className="hidden h-3 w-px bg-[var(--border-hover)] lg:block" />
                    <span className="hidden items-center gap-1.5 whitespace-nowrap font-mono-code text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)] lg:inline-flex">
                        <VibeGlyph kind={clock.vibeKey} />
                        <span>{clock.vibeLabel}</span>
                    </span>
                </>
            )}

            <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 left-0 right-0 h-[1.5px] bg-[var(--border-color)]/60"
            >
                <span
                    className="block h-full transition-[width] duration-700 ease-linear"
                    style={{
                        width: `${secPct.toFixed(1)}%`,
                        background:
                            "linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--accent) 45%, transparent) 55%, var(--accent) 100%)",
                    }}
                />
            </span>
        </button>
    );
}
