"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePortfolio } from "@/components/shared/PortfolioProvider";
import { useTheme } from "@/context/ThemeContext";
import { ContactLink } from "@/types/contact.types";

type InquiryTopic = "Full-Time Role" | "Freelance Build" | "Collaboration";
type TimelineOption = "ASAP" | "2–4 weeks" | "Flexible";

const TOPICS: InquiryTopic[] = [
    "Full-Time Role",
    "Freelance Build",
    "Collaboration",
];

const TOPIC_SHORT: Record<InquiryTopic, string> = {
    "Full-Time Role": "Full-Time",
    "Freelance Build": "Freelance",
    Collaboration: "Collab",
};

const TIMELINES: TimelineOption[] = ["ASAP", "2–4 weeks", "Flexible"];

function renderChannelIcon(icon: ContactLink["icon"]) {
    switch (icon) {
        case "mail":
            return (
                <svg xmlns="http://www.w3.org/2000/svg" width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <rect width="20" height="16" x="2" y="4" rx="2" />
                    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
            );
        case "phone":
            return (
                <svg xmlns="http://www.w3.org/2000/svg" width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
            );
        case "github":
            return (
                <svg xmlns="http://www.w3.org/2000/svg" width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
                    <path d="M9 18c-4.51 2-5-2-7-2" />
                </svg>
            );
        case "linkedin":
            return (
                <svg xmlns="http://www.w3.org/2000/svg" width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
                    <rect width="4" height="12" x="2" y="9" />
                    <circle cx="4" cy="4" r="2" />
                </svg>
            );
        case "facebook":
            return (
                <svg xmlns="http://www.w3.org/2000/svg" width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                </svg>
            );
        case "whatsapp":
            return (
                <svg xmlns="http://www.w3.org/2000/svg" width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                </svg>
            );
        default:
            return (
                <svg xmlns="http://www.w3.org/2000/svg" width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
                    <path d="M2 12h20" />
                </svg>
            );
    }
}

function getZoneOffsetMinutes(timeZone: string, date: Date): number {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
    }).formatToParts(date);

    const pick = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
    const hour = pick("hour") === 24 ? 0 : pick("hour");
    const utcEquivalent = Date.UTC(
        pick("year"),
        pick("month") - 1,
        pick("day"),
        hour,
        pick("minute")
    );
    return Math.round((utcEquivalent - date.getTime()) / 60000);
}

function formatOffsetDelta(deltaMinutes: number): string {
    if (deltaMinutes === 0) return "Same timezone";
    const sign = deltaMinutes > 0 ? "+" : "−";
    const abs = Math.abs(deltaMinutes);
    const hrs = Math.floor(abs / 60);
    const mins = abs % 60;
    return mins > 0
        ? `Dhaka ${sign}${hrs}h ${mins}m`
        : `Dhaka ${sign}${hrs}h`;
}

function shortCityFromTz(timeZone: string): string {
    if (!timeZone || timeZone === "Asia/Dhaka") return "Dhaka";
    const segment = timeZone.split("/").pop() ?? "Local";
    return segment.replace(/_/g, " ");
}

interface TimeSnapshot {
    dhakaLabel: string;
    visitorLabel: string;
    visitorCity: string;
    offsetText: string;
    dhakaMinutesOfDay: number;
    isOnline: boolean;
    windowLabel: string;
}

const DEFAULT_TIME: TimeSnapshot = {
    dhakaLabel: "GMT+6",
    visitorLabel: "Local",
    visitorCity: "You",
    offsetText: "Dhaka GMT+6",
    dhakaMinutesOfDay: 12 * 60,
    isOnline: true,
    windowLabel: "Replies within 24h",
};

const Contact = () => {
    const { contactLinks, aboutData } = usePortfolio();
    const { mode } = useTheme();
    const isLight = mode === "light";

    const [topic, setTopic] = useState<InquiryTopic>("Full-Time Role");
    const [timeline, setTimeline] = useState<TimelineOption>("2–4 weeks");
    const [senderName, setSenderName] = useState("");
    const [senderEmail, setSenderEmail] = useState("");
    const [message, setMessage] = useState("");
    const [formError, setFormError] = useState("");
    const [copiedKey, setCopiedKey] = useState<string | null>(null);
    const [stampState, setStampState] = useState<{
        channel: string;
        at: string;
    } | null>(null);
    const [timeInfo, setTimeInfo] = useState<TimeSnapshot>(DEFAULT_TIME);

    // Sliding pill indicator refs for Intent tabs
    const tabRowRef = useRef<HTMLDivElement>(null);
    const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
    const [pillStyle, setPillStyle] = useState<{ x: number; w: number }>({
        x: 0,
        w: 0,
    });

    // Dynamic notch position alignment with actual desktop tear line
    const shellRef = useRef<HTMLDivElement>(null);
    const seamRef = useRef<HTMLDivElement>(null);
    const [notchX, setNotchX] = useState<string>("66.666%");

    const measureTabPill = useCallback(() => {
        const idx = TOPICS.indexOf(topic);
        const btn = tabRefs.current[idx];
        const row = tabRowRef.current;
        if (!btn || !row) return;
        const rowRect = row.getBoundingClientRect();
        const btnRect = btn.getBoundingClientRect();
        setPillStyle({
            x: btnRect.left - rowRect.left,
            w: btnRect.width,
        });
    }, [topic]);

    const measureSeam = useCallback(() => {
        const shell = shellRef.current;
        const seam = seamRef.current;
        if (!shell || !seam) return;
        if (window.innerWidth < 1024) return;
        const sr = shell.getBoundingClientRect();
        const lr = seam.getBoundingClientRect();
        if (sr.width > 0) {
            const pct = ((lr.left - sr.left) / sr.width) * 100;
            setNotchX(`${pct.toFixed(3)}%`);
        }
    }, []);

    useLayoutEffect(() => {
        measureTabPill();
        measureSeam();
    }, [measureTabPill, measureSeam]);

    useEffect(() => {
        const onResize = () => {
            measureTabPill();
            measureSeam();
        };
        window.addEventListener("resize", onResize);
        let ro: ResizeObserver | undefined;
        if (typeof ResizeObserver !== "undefined" && shellRef.current) {
            ro = new ResizeObserver(onResize);
            ro.observe(shellRef.current);
        }
        return () => {
            window.removeEventListener("resize", onResize);
            ro?.disconnect();
        };
    }, [measureTabPill, measureSeam]);

    useEffect(() => {
        const tick = () => {
            try {
                const now = new Date();
                const dhakaLabel = new Intl.DateTimeFormat("en-US", {
                    timeZone: "Asia/Dhaka",
                    hour: "2-digit",
                    minute: "2-digit",
                    hour12: true,
                }).format(now);

                const localTz =
                    Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Dhaka";
                const visitorLabel = new Intl.DateTimeFormat("en-US", {
                    timeZone: localTz,
                    hour: "2-digit",
                    minute: "2-digit",
                    hour12: true,
                }).format(now);

                const dParts = new Intl.DateTimeFormat("en-US", {
                    timeZone: "Asia/Dhaka",
                    hour: "2-digit",
                    minute: "2-digit",
                    hour12: false,
                }).formatToParts(now);
                const hRaw = Number(dParts.find((p) => p.type === "hour")?.value ?? 12);
                const h = hRaw === 24 ? 0 : hRaw;
                const m = Number(dParts.find((p) => p.type === "minute")?.value ?? 0);
                const minsOfDay = h * 60 + m;
                const isOnline = minsOfDay >= 9 * 60 && minsOfDay < 23 * 60;

                const delta =
                    getZoneOffsetMinutes("Asia/Dhaka", now) -
                    getZoneOffsetMinutes(localTz, now);

                setTimeInfo({
                    dhakaLabel,
                    visitorLabel,
                    visitorCity: shortCityFromTz(localTz),
                    offsetText: formatOffsetDelta(delta),
                    dhakaMinutesOfDay: minsOfDay,
                    isOnline,
                    windowLabel: isOnline
                        ? "Online window · 9 AM–11 PM BST"
                        : "Resting · Back 9 AM BST",
                });
            } catch {
                setTimeInfo(DEFAULT_TIME);
            }
        };
        tick();
        const id = setInterval(tick, 30000);
        return () => clearInterval(id);
    }, []);

    const handleCopy = async (key: string, value: string) => {
        try {
            await navigator.clipboard.writeText(value);
            setCopiedKey(key);
            setTimeout(() => setCopiedKey(null), 1900);
        } catch {
            // clipboard unavailable
        }
    };

    const subjectLine = `${topic}${
        topic === "Freelance Build" ? ` (${timeline})` : ""
    } — ${senderName.trim() || "Portfolio Inquiry"}`;

    const buildBody = () => {
        const lines = [
            `Topic: ${topic}`,
            topic === "Freelance Build" ? `Timeline: ${timeline}` : null,
            senderName.trim() ? `From: ${senderName.trim()}` : null,
            senderEmail.trim() ? `Reply-to: ${senderEmail.trim()}` : null,
        ].filter(Boolean);
        return `${lines.join("\n")}\n\n${message.trim()}`;
    };

    const triggerStamp = (label: string) => {
        const timeStr = new Intl.DateTimeFormat("en-US", {
            timeZone: "Asia/Dhaka",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
        }).format(new Date());
        setStampState({ channel: label, at: timeStr });
    };

    const handleDispatch = (via: "email" | "whatsapp") => {
        if (message.trim().length < 8) {
            setFormError("Add a short note (at least a few words) so I know how to help.");
            return;
        }
        setFormError("");
        const body = buildBody();

        if (via === "email") {
            triggerStamp("Mail Ready");
            window.location.href = `mailto:${aboutData.email}?subject=${encodeURIComponent(
                subjectLine
            )}&body=${encodeURIComponent(body)}`;
        } else {
            triggerStamp("WhatsApp Ready");
            window.open(
                `https://wa.me/8801535798573?text=${encodeURIComponent(body)}`,
                "_blank",
                "noopener,noreferrer"
            );
        }
    };

    const handleCopyBrief = async () => {
        if (message.trim().length < 8) {
            setFormError("Write a short brief first to copy it cleanly.");
            return;
        }
        setFormError("");
        const full = `To: ${aboutData.email}\nSubject: ${subjectLine}\n\n${buildBody()}`;
        await handleCopy("brief", full);
        triggerStamp("Brief Copied");
    };

    const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
            e.preventDefault();
            handleDispatch("email");
        }
    };

    const handleFoilMove = (e: React.MouseEvent<HTMLDivElement>) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--fx", `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty("--fy", `${e.clientY - r.top}px`);
    };

    const emerald = isLight ? "#047857" : "#34D399";
    const amber = isLight ? "#B45309" : "#FBBF24";
    const needlePct = Math.min(98, Math.max(2, (timeInfo.dhakaMinutesOfDay / (24 * 60)) * 100));

    return (
        <section
            id="contact"
            aria-labelledby="contact-heading"
            className="skills-bp-grid relative flex scroll-mt-[106px] flex-col justify-center overflow-x-clip pb-9 pt-9 sm:scroll-mt-[116px] sm:pb-11 sm:pt-11 lg:min-h-[calc(100svh-142px)] lg:scroll-mt-[140px] lg:pb-4 lg:pt-4 xl:pb-6 xl:pt-5"
        >
            {/* Quiet atmospheric accent wash — pure radial-gradient (zero GPU blur cost) */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-[44%] z-0 h-[520px] w-[960px] -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{
                    background: `radial-gradient(ellipse at center, color-mix(in srgb, var(--accent) ${isLight ? 9 : 14}%, transparent) 0%, transparent 70%)`,
                }}
            />

            <div className="container-studio relative z-10 flex w-full flex-col gap-5 lg:gap-5 xl:gap-6">
                {/* =========================================================
                    1. ARCHITECTURAL MASTHEAD (Quiet, Crisp, Zero Redundancy)
                    ========================================================= */}
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end lg:gap-8">
                    <div className="flex min-w-0 flex-col gap-2">
                        <div className="flex flex-wrap items-center gap-3">
                            <span className="font-mono-code text-[10.5px] font-semibold uppercase tracking-[0.26em] text-accent">
                                04 / Direct Dispatch
                            </span>
                            <span
                                className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono-code text-[9.5px] font-bold uppercase tracking-[0.12em]"
                                style={{
                                    color: timeInfo.isOnline ? emerald : amber,
                                    borderColor: `${timeInfo.isOnline ? emerald : amber}45`,
                                    backgroundColor: `${timeInfo.isOnline ? emerald : amber}12`,
                                }}
                            >
                                <span
                                    className="h-1.5 w-1.5 rounded-full"
                                    style={{
                                        backgroundColor: timeInfo.isOnline ? emerald : amber,
                                    }}
                                />
                                {timeInfo.windowLabel}
                            </span>
                        </div>
                        <h2
                            id="contact-heading"
                            className="font-heading text-3xl font-extrabold leading-[1.04] tracking-tight text-[var(--text-primary)] sm:text-4xl lg:text-[2.75rem] xl:text-[3.2rem]"
                        >
                            Ready for your next release.
                        </h2>
                    </div>

                    <p className="max-w-[46ch] text-sm leading-relaxed text-[var(--text-secondary)] lg:pb-1 lg:text-right">
                        Full-time roles, remote teams, or focused freelance builds.
                        Send a brief below — I reply personally within 24 hours.
                    </p>
                </div>

                {/* =========================================================
                    2. SIGNATURE ARTIFACT: PERFORATED PRIORITY DISPATCH PASS
                    ========================================================= */}
                <div
                    ref={shellRef}
                    onMouseMove={handleFoilMove}
                    style={{ "--notch-x": notchX } as React.CSSProperties}
                    className="relative"
                >
                    {/* Die-cut semicircle rim strokes on desktop */}
                    <span
                        aria-hidden="true"
                        className="dispatch-notch-rim hidden lg:block"
                        style={{
                            left: `calc(${notchX} - 13px)`,
                            top: "-13px",
                            clipPath: "inset(50% 0 0 0)",
                        }}
                    />
                    <span
                        aria-hidden="true"
                        className="dispatch-notch-rim hidden lg:block"
                        style={{
                            left: `calc(${notchX} - 13px)`,
                            bottom: "-13px",
                            clipPath: "inset(0 0 50% 0)",
                        }}
                    />

                    <div className="dispatch-pass-shell dispatch-pass-clip dispatch-micro-grain overflow-hidden">
                        {/* Subtle cursor-tracked foil sheen */}
                        <div aria-hidden="true" className="dispatch-foil" />

                        <div className="relative z-10 grid lg:grid-cols-12">
                            {/* -------------------------------------------------
                                LEFT MAIN STUB (Composer — 8 columns on desktop)
                                ------------------------------------------------- */}
                            <div className="flex min-w-0 flex-col justify-between p-5 sm:p-7 lg:col-span-8 lg:p-6 xl:p-8">
                                {/* Top Intent Bar + Live Subject Preview */}
                                <div className="flex flex-col gap-3 border-b border-[var(--border-color)] pb-4 sm:flex-row sm:items-center sm:justify-between">
                                    {/* Sliding-pill segmented Intent Tabs */}
                                    <div
                                        ref={tabRowRef}
                                        role="tablist"
                                        aria-label="Inquiry topic"
                                        className="relative flex w-full items-center gap-0.5 rounded-full border border-[var(--border-color)] bg-[var(--bg-primary)]/70 p-1 sm:w-fit"
                                    >
                                        {pillStyle.w > 0 && (
                                            <span
                                                aria-hidden="true"
                                                className="pointer-events-none absolute bottom-1 top-1 rounded-full bg-[var(--accent)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                                                style={{
                                                    left: 0,
                                                    width: `${pillStyle.w}px`,
                                                    transform: `translateX(${pillStyle.x}px)`,
                                                }}
                                            />
                                        )}
                                        {TOPICS.map((t, i) => {
                                            const active = topic === t;
                                            return (
                                                <button
                                                    key={t}
                                                    ref={(el) => {
                                                        tabRefs.current[i] = el;
                                                    }}
                                                    role="tab"
                                                    type="button"
                                                    aria-selected={active}
                                                    onClick={() => setTopic(t)}
                                                    className="relative z-10 flex-1 shrink-0 rounded-full px-2.5 py-1.5 font-mono-code text-[10px] font-bold tracking-[0.04em] transition-colors sm:flex-initial sm:px-3.5 sm:tracking-[0.06em]"
                                                    style={{
                                                        color: active
                                                            ? "var(--accent-fg)"
                                                            : "var(--text-secondary)",
                                                    }}
                                                >
                                                    <span className="sm:hidden">{TOPIC_SHORT[t]}</span>
                                                    <span className="hidden sm:inline">{t}</span>
                                                </button>
                                            );
                                        })}
                                    </div>

                                    {/* Optional subtle timeline row (only Freelance Build) OR Serial ref */}
                                    {topic === "Freelance Build" ? (
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <span className="mr-0.5 font-mono-code text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
                                                Target:
                                            </span>
                                            {TIMELINES.map((opt) => {
                                                const active = timeline === opt;
                                                return (
                                                    <button
                                                        key={opt}
                                                        type="button"
                                                        onClick={() => setTimeline(opt)}
                                                        aria-pressed={active}
                                                        className={`rounded-full border px-2.5 py-0.5 font-mono-code text-[9.5px] font-semibold transition-colors ${
                                                            active
                                                                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-accent"
                                                                : "border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                                        }`}
                                                    >
                                                        {opt}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <p className="truncate font-mono-code text-[10px] text-[var(--text-muted)]">
                                            Subject:{" "}
                                            <span className="text-[var(--text-secondary)]">
                                                {subjectLine}
                                            </span>
                                        </p>
                                    )}
                                </div>

                                {/* Borderless Architectural Input Fields */}
                                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:mt-5">
                                    <label className="group flex flex-col gap-1">
                                        <span className="font-mono-code text-[9.5px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)] transition-colors group-focus-within:text-accent">
                                            01 &middot; Your name
                                        </span>
                                        <input
                                            type="text"
                                            value={senderName}
                                            onChange={(e) => setSenderName(e.target.value)}
                                            placeholder="Alex Rahman"
                                            className="w-full border-b border-[var(--border-hover)] bg-transparent pb-2 pt-0.5 text-[15px] font-medium text-[var(--text-primary)] outline-none transition-colors placeholder:text-[var(--text-muted)]/75 focus:border-[var(--accent)]"
                                        />
                                    </label>
                                    <label className="group flex flex-col gap-1">
                                        <span className="font-mono-code text-[9.5px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)] transition-colors group-focus-within:text-accent">
                                            02 &middot; Reply email (optional)
                                        </span>
                                        <input
                                            type="email"
                                            value={senderEmail}
                                            onChange={(e) => setSenderEmail(e.target.value)}
                                            placeholder="you@company.com"
                                            suppressHydrationWarning
                                            className="w-full border-b border-[var(--border-hover)] bg-transparent pb-2 pt-0.5 text-[15px] font-medium text-[var(--text-primary)] outline-none transition-colors placeholder:text-[var(--text-muted)]/75 focus:border-[var(--accent)]"
                                        />
                                    </label>
                                </div>

                                <label className="group mt-4 flex flex-col gap-1.5 lg:mt-5">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-mono-code text-[9.5px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)] transition-colors group-focus-within:text-accent">
                                            03 &middot; Your brief
                                        </span>
                                        <span className="hidden font-mono-code text-[9.5px] text-[var(--text-muted)] sm:inline">
                                            Ctrl + Enter to open mail
                                        </span>
                                    </div>
                                    <textarea
                                        rows={3}
                                        value={message}
                                        onChange={(e) => {
                                            setMessage(e.target.value);
                                            if (formError) setFormError("");
                                        }}
                                        onKeyDown={handleTextareaKeyDown}
                                        placeholder="Share the role, scope, stack, or idea you want to build together..."
                                        className="w-full resize-none rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)]/50 p-3.5 text-sm leading-relaxed text-[var(--text-primary)] outline-none transition-[border-color,box-shadow] placeholder:text-[var(--text-muted)]/75 focus:border-[var(--accent)] focus:shadow-[0_0_0_3px_var(--accent-soft)]"
                                    />
                                </label>

                                {formError && (
                                    <p
                                        role="alert"
                                        className="mt-2 font-mono-code text-[11px] font-medium"
                                        style={{ color: amber }}
                                    >
                                        {formError}
                                    </p>
                                )}

                                {/* Dispatch Bar (Honest mailto / WhatsApp / Copy Brief) */}
                                <div className="mt-5 flex flex-col gap-2.5 pt-1 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
                                    <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
                                        <button
                                            type="button"
                                            onClick={() => handleDispatch("email")}
                                            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-6 font-mono-code text-[11px] font-bold uppercase tracking-[0.13em] transition-all hover:opacity-90 active:scale-[0.98] sm:w-auto"
                                            style={{
                                                color: "var(--accent-fg)",
                                                boxShadow: isLight
                                                    ? "0 12px 26px -12px var(--accent-glow)"
                                                    : "0 0 28px -10px var(--accent-glow)",
                                            }}
                                        >
                                            Open Email Draft
                                            <span aria-hidden="true">↗</span>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => handleDispatch("whatsapp")}
                                            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[var(--border-hover)] px-5 font-mono-code text-[11px] font-bold uppercase tracking-[0.13em] text-[var(--text-primary)] transition-all hover:border-[var(--accent)] hover:text-accent active:scale-[0.98] sm:w-auto"
                                        >
                                            <span
                                                className="h-1.5 w-1.5 rounded-full"
                                                style={{ backgroundColor: emerald }}
                                            />
                                            Open WhatsApp
                                            <span aria-hidden="true">↗</span>
                                        </button>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={handleCopyBrief}
                                        className="inline-flex min-h-[38px] items-center justify-center gap-1.5 self-center rounded-full px-3 font-mono-code text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[var(--text-secondary)] transition-colors hover:text-accent sm:self-auto"
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                                            <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                                        </svg>
                                        {copiedKey === "brief" ? "Brief Copied ✓" : "Copy Brief"}
                                    </button>
                                </div>
                            </div>

                            {/* -------------------------------------------------
                                PERFORATED TEAR SEAM + RIGHT BOARDING STUB (4 cols)
                                ------------------------------------------------- */}
                            <div
                                ref={seamRef}
                                className="relative flex flex-col justify-between border-t border-dashed border-[var(--border-hover)] p-5 sm:p-7 lg:col-span-4 lg:border-l lg:border-t-0 lg:p-6 xl:p-7"
                                style={{
                                    backgroundColor: "var(--surface-recessed)",
                                }}
                            >
                                {/* Mobile punch-out notches along horizontal seam */}
                                <span
                                    aria-hidden="true"
                                    className="pointer-events-none absolute -left-3 -top-3 h-6 w-6 rounded-full border border-[var(--border-hover)] bg-[var(--bg-primary)] lg:hidden"
                                />
                                <span
                                    aria-hidden="true"
                                    className="pointer-events-none absolute -right-3 -top-3 h-6 w-6 rounded-full border border-[var(--border-hover)] bg-[var(--bg-primary)] lg:hidden"
                                />

                                {/* Stub Header + Subtle Rotating Availability Seal */}
                                <div className="flex items-start justify-between gap-3">
                                    <div>
                                        <p className="font-mono-code text-[9.5px] font-bold uppercase tracking-[0.22em] text-accent">
                                            Priority Pass &middot; JIR-26
                                        </p>
                                        <p className="mt-1 font-heading text-sm font-bold text-[var(--text-primary)]">
                                            Dhaka, Bangladesh
                                        </p>
                                        <p className="font-mono-code text-[10.5px] text-[var(--text-muted)]">
                                            Remote Worldwide &amp; Onsite BD
                                        </p>
                                    </div>

                                    {/* Rotating Circular Verification Seal */}
                                    <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
                                        <svg
                                            viewBox="0 0 68 68"
                                            aria-hidden="true"
                                            className="dispatch-seal-ring h-14 w-14 text-accent"
                                        >
                                            <defs>
                                                <path
                                                    id="dispatch-seal-path"
                                                    d="M34,34 m-24,0 a24,24 0 1,1 48,0 a24,24 0 1,1 -48,0"
                                                />
                                            </defs>
                                            <circle
                                                cx="34"
                                                cy="34"
                                                r="31"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="0.7"
                                                strokeDasharray="2 3"
                                                opacity={isLight ? 0.35 : 0.28}
                                            />
                                            <text
                                                fill="currentColor"
                                                fontSize="6.4"
                                                fontWeight="700"
                                                letterSpacing="1.05"
                                                textLength="148"
                                                lengthAdjust="spacing"
                                                opacity={isLight ? 0.92 : 0.95}
                                            >
                                                <textPath href="#dispatch-seal-path">
                                                    OPEN TO WORK • GMT+6 • DHAKA •
                                                </textPath>
                                            </text>
                                        </svg>
                                        <span
                                            className="absolute h-2 w-2 rounded-full"
                                            style={{
                                                backgroundColor: timeInfo.isOnline
                                                    ? emerald
                                                    : amber,
                                                boxShadow: `0 0 10px ${
                                                    timeInfo.isOnline ? emerald : amber
                                                }`,
                                            }}
                                        />
                                    </div>
                                </div>

                                {/* Live Signal Route Arc (Visitor Local -> Dhaka) */}
                                <div className="my-5 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-primary)]/50 p-3.5 lg:my-4">
                                    <div className="flex items-end justify-between gap-2">
                                        <div>
                                            <p className="font-mono-code text-[9px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
                                                {timeInfo.visitorCity === "Dhaka"
                                                    ? "You · Local"
                                                    : timeInfo.visitorCity}
                                            </p>
                                            <p className="font-heading text-sm font-bold tabular-nums text-[var(--text-primary)]">
                                                {timeInfo.visitorLabel}
                                            </p>
                                        </div>

                                        <svg
                                            viewBox="0 0 120 34"
                                            aria-hidden="true"
                                            className="mb-1 h-7 w-24 shrink-0 overflow-visible sm:w-28"
                                        >
                                            <path
                                                d="M6 27 Q60 -6 114 27"
                                                fill="none"
                                                stroke="var(--border-hover)"
                                                strokeWidth="1.25"
                                                strokeDasharray="3 4"
                                            />
                                            <path
                                                d="M6 27 Q60 -6 114 27"
                                                fill="none"
                                                stroke="var(--accent)"
                                                strokeWidth="1.8"
                                                strokeLinecap="round"
                                                className="dispatch-signal-arc"
                                            />
                                            <circle cx="6" cy="27" r="3" fill="var(--text-secondary)" />
                                            <circle cx="114" cy="27" r="3.5" fill="var(--accent)" />
                                        </svg>

                                        <div className="text-right">
                                            <p className="font-mono-code text-[9px] font-semibold uppercase tracking-[0.18em] text-accent">
                                                DAC &middot; BD
                                            </p>
                                            <p className="font-heading text-sm font-bold tabular-nums text-[var(--text-primary)]">
                                                {timeInfo.dhakaLabel}
                                            </p>
                                        </div>
                                    </div>

                                    {/* 24-Hour Active Hours Timeline Bar */}
                                    <div className="mt-3">
                                        <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-color)]">
                                            {/* 09:00 to 23:00 BST Active Band (37.5% to 95.8%) */}
                                            <div
                                                aria-hidden="true"
                                                className="absolute bottom-0 top-0 rounded-full"
                                                style={{
                                                    left: "37.5%",
                                                    width: "58.3%",
                                                    backgroundColor: `${emerald}66`,
                                                }}
                                            />
                                            <div
                                                aria-hidden="true"
                                                className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--bg-primary)]"
                                                style={{
                                                    left: `${needlePct}%`,
                                                    backgroundColor: "var(--accent)",
                                                }}
                                            />
                                        </div>
                                        <div className="mt-1.5 flex items-center justify-between font-mono-code text-[9px] text-[var(--text-muted)]">
                                            <span>{timeInfo.offsetText}</span>
                                            <span>9AM–11PM BST</span>
                                        </div>
                                    </div>
                                </div>

                                    {/* Direct inbox + optional stamp */}
                                <div className="relative flex flex-col gap-2 border-t border-[var(--border-color)] pt-3.5">
                                    <button
                                        type="button"
                                        onClick={() => handleCopy("stub-email", aboutData.email)}
                                        className="group flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)]/45 px-3 py-2 text-left transition-colors hover:border-[var(--accent)]"
                                    >
                                        <div className="min-w-0">
                                            <p className="font-mono-code text-[8.5px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
                                                Direct inbox
                                            </p>
                                            <p className="truncate font-mono-code text-[11px] font-medium text-[var(--text-primary)]">
                                                {aboutData.email}
                                            </p>
                                        </div>
                                        <span
                                            className="shrink-0 font-mono-code text-[9.5px] font-bold uppercase tracking-[0.1em]"
                                            style={{
                                                color:
                                                    copiedKey === "stub-email"
                                                        ? emerald
                                                        : "var(--accent)",
                                            }}
                                        >
                                            {copiedKey === "stub-email" ? "Copied ✓" : "Copy"}
                                        </span>
                                    </button>

                                    <div className="flex items-center justify-between gap-2 px-0.5 pt-1">
                                        <div className="font-mono-code text-[9.5px] text-[var(--text-muted)]">
                                            Avg reply:{" "}
                                            <span className="font-semibold text-[var(--text-primary)]">
                                                &lt; 24 hours
                                            </span>
                                        </div>
                                        <span className="font-mono-code text-[9.5px] tracking-[0.12em] text-[var(--text-muted)]">
                                            NO. 2026-04
                                        </span>
                                    </div>

                                    {stampState && (
                                        <div
                                            key={`${stampState.channel}-${stampState.at}`}
                                            role="status"
                                            className="dispatch-stamp pointer-events-none absolute -top-7 right-1 rounded-md border-2 px-2.5 py-0.5 font-mono-code text-[9.5px] font-extrabold uppercase tracking-[0.16em]"
                                            style={{
                                                color: emerald,
                                                borderColor: emerald,
                                                backgroundColor: isLight
                                                    ? "rgba(255,255,255,0.94)"
                                                    : "rgba(7,11,20,0.92)",
                                            }}
                                        >
                                            {stampState.channel} &middot; {stampState.at}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* =========================================================
                    3. SEAMLESS 6-COLUMN EQUAL-EDGE CHANNEL RAIL
                    ========================================================= */}
                <div className="grid grid-cols-1 border-t border-[var(--border-color)] sm:grid-cols-2 lg:grid-cols-6">
                    {contactLinks.map((ch) => {
                        const canCopy = ch.platform === "email" || ch.platform === "phone";
                        const isCopied = copiedKey === ch.platform;
                        const isExternal = ch.url.startsWith("http");
                        const iconTint =
                            ch.platform === "whatsapp"
                                ? emerald
                                : ch.platform === "email"
                                  ? "var(--accent)"
                                  : "var(--text-secondary)";

                        return (
                            <div
                                key={ch.id}
                                className="dispatch-rail-cell group flex items-center justify-between gap-2 border-b border-[var(--border-color)] py-3 pr-2 transition-colors sm:px-3 lg:flex-col lg:items-start lg:justify-between lg:gap-1.5 lg:border-b-0 lg:border-r lg:py-3.5 lg:first:pl-0 lg:last:border-r-0 lg:last:pr-0"
                            >
                                <a
                                    href={ch.url}
                                    target={isExternal ? "_blank" : undefined}
                                    rel={isExternal ? "noreferrer" : undefined}
                                    className="flex min-w-0 flex-1 flex-col items-start gap-0.5 lg:w-full lg:gap-1"
                                >
                                    <span className="flex w-full items-center gap-2">
                                        <span
                                            className="shrink-0 transition-colors group-hover:text-accent"
                                            style={{ color: iconTint }}
                                        >
                                            {renderChannelIcon(ch.icon)}
                                        </span>
                                        <span className="font-heading text-[12.5px] font-bold text-[var(--text-primary)]">
                                            {ch.label}
                                        </span>
                                        <span
                                            aria-hidden="true"
                                            className="ml-auto hidden text-xs text-[var(--text-muted)] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent lg:inline"
                                        >
                                            ↗
                                        </span>
                                    </span>
                                    <span className="truncate font-mono-code text-[11px] text-[var(--text-muted)] transition-colors group-hover:text-[var(--text-primary)] lg:w-full lg:text-[10.5px]">
                                        {ch.value}
                                    </span>
                                </a>

                                <div className="flex shrink-0 items-center gap-1.5 lg:hidden">
                                    {canCopy && (
                                        <button
                                            type="button"
                                            onClick={() => handleCopy(ch.platform, ch.value)}
                                            aria-label={`Copy ${ch.label}`}
                                            className="rounded-full border border-[var(--border-color)] px-2.5 py-0.5 font-mono-code text-[9.5px] font-bold uppercase tracking-[0.08em]"
                                            style={{
                                                color: isCopied ? emerald : "var(--text-muted)",
                                            }}
                                        >
                                            {isCopied ? "Copied ✓" : "Copy"}
                                        </button>
                                    )}
                                    <a
                                        href={ch.url}
                                        target={isExternal ? "_blank" : undefined}
                                        rel={isExternal ? "noreferrer" : undefined}
                                        aria-label={`${ch.action} ${ch.label}`}
                                        className="flex h-7 w-7 items-center justify-center text-[var(--text-muted)] group-hover:text-accent"
                                    >
                                        ↗
                                    </a>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
};

export default Contact;
