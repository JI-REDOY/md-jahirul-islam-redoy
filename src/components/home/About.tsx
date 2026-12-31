"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { usePortfolio } from "@/components/shared/PortfolioProvider";
import { useTheme } from "@/context/ThemeContext";
import { computePortfolioMetrics } from "@/lib/portfolio-metrics";
import { ContactLink } from "@/types/contact.types";
import DeveloperIDCard from "./DeveloperIDCard";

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

type DossierTab = "story" | "config" | "hobbies";

const TABS: { id: DossierTab; label: string }[] = [
    { id: "story", label: "story.md" },
    { id: "config", label: "redoy.config.ts" },
    { id: "hobbies", label: "outside code" },
];

const strengths = [
    {
        title: "Production-First",
        note: "Live apps · real auth & DB",
        icon: (
            <svg xmlns="http://www.w3.org/2000/svg" width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
                <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
            </svg>
        ),
    },
    {
        title: "Type-Safe Stack",
        note: "Next 16 · React 19 · TS · Mongo",
        icon: (
            <svg xmlns="http://www.w3.org/2000/svg" width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="16 18 22 12 16 6" />
                <polyline points="8 6 2 12 8 18" />
            </svg>
        ),
    },
    {
        title: "Design & Speed",
        note: "Responsive UX · SEO · Vitals",
        icon: (
            <svg xmlns="http://www.w3.org/2000/svg" width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
            </svg>
        ),
    },
    {
        title: "Team-Ready CSE",
        note: "Git workflow · deadline focus",
        icon: (
            <svg xmlns="http://www.w3.org/2000/svg" width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                <path d="M6 12v5c3 3 9 3 12 0v-5" />
            </svg>
        ),
    },
];

const interestIcons: Record<string, React.ReactNode> = {
    cricket: (
        <svg xmlns="http://www.w3.org/2000/svg" width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="9" />
            <path d="M6.5 6.5c2.5 2.5 2.5 8.5 0 11" />
            <path d="M17.5 6.5c-2.5 2.5-2.5 8.5 0 11" />
        </svg>
    ),
    sparkles: (
        <svg xmlns="http://www.w3.org/2000/svg" width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z" />
        </svg>
    ),
    book: (
        <svg xmlns="http://www.w3.org/2000/svg" width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
    ),
    compass: (
        <svg xmlns="http://www.w3.org/2000/svg" width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
        </svg>
    ),
};

const INTEREST_NOTES: Record<string, string> = {
    Cricket: "Teamwork, calm focus & match strategy",
    "Tech & AI Trends": "Tracking modern web frameworks & AI tools",
    "Engineering Blogs": "Architecture & performance deep-dives",
    Traveling: "Exploring new cities & perspectives",
};

const CODE_SNIPPET_RAW = `export const developer = {
  name: "MD JAHIRUL ISLAM REDOY",
  motto: "Think Before You Make.",
  degree: "BSc in CSE — Bangladesh University",
  cgpa: "3.21 / 4.00",
  coreStack: ["Next.js 16", "React 19", "TypeScript", "MongoDB"],
  location: "Dhaka, Bangladesh (GMT+6)",
  status: "Open for Full-Time & Remote Roles",
};`;

const TIMELINE_PAGE_SIZE = 2;

const About = () => {
    const { aboutData, contactLinks, siteConfig, projects, skills } = usePortfolio();
    const { aboutStats, liveAppsCount, hasLiveUrls } = computePortfolioMetrics({
        projects,
        skills,
        aboutData,
        siteConfig,
    });
    const { mode } = useTheme();
    const isLight = mode === "light";
    const [tab, setTab] = useState<DossierTab>("story");
    const [eduPage, setEduPage] = useState(0);
    const [expPage, setExpPage] = useState(0);
    const [copiedKey, setCopiedKey] = useState<string | null>(null);
    const [activeContact, setActiveContact] = useState<string>("email");
    const [copiedCode, setCopiedCode] = useState(false);
    const [dhakaTime, setDhakaTime] = useState<string>("GMT+6");

    const tabBarRef = useRef<HTMLDivElement>(null);
    const tabRefs = useRef<Record<DossierTab, HTMLButtonElement | null>>({
        story: null,
        config: null,
        hobbies: null,
    });
    const [lineStyle, setLineStyle] = useState({ x: 0, w: 0, ready: false });

    const updateTabLine = useCallback(() => {
        const bar = tabBarRef.current;
        const btn = tabRefs.current[tab];
        if (!bar || !btn) return;
        const br = bar.getBoundingClientRect();
        const tr = btn.getBoundingClientRect();
        setLineStyle({ x: tr.left - br.left, w: tr.width, ready: true });
    }, [tab]);

    useEffect(() => {
        const raf = requestAnimationFrame(updateTabLine);
        window.addEventListener("resize", updateTabLine);
        return () => {
            cancelAnimationFrame(raf);
            window.removeEventListener("resize", updateTabLine);
        };
    }, [updateTabLine]);

    useEffect(() => {
        const updateClock = () => {
            try {
                const formatted = new Intl.DateTimeFormat("en-US", {
                    timeZone: "Asia/Dhaka",
                    hour: "2-digit",
                    minute: "2-digit",
                    hour12: true,
                }).format(new Date());
                setDhakaTime(formatted);
            } catch {
                setDhakaTime("GMT+6");
            }
        };
        updateClock();
        const interval = setInterval(updateClock, 30000);
        return () => clearInterval(interval);
    }, []);

    const handleCopy = async (key: string, value: string) => {
        try {
            await navigator.clipboard.writeText(value);
            setCopiedKey(key);
            setTimeout(() => setCopiedKey(null), 2000);
        } catch {
            // ignore
        }
    };

    const liveCgpa =
        (aboutData.education[0]?.grade || "3.21 / 4.00")
            .replace(/^CGPA\s*[:\-]?\s*/i, "")
            .trim() || "3.21 / 4.00";

    const handleCopyCode = async () => {
        try {
            const snippet = CODE_SNIPPET_RAW.replace(
                "MD JAHIRUL ISLAM REDOY",
                siteConfig.brand.fullName
            ).replace("3.21 / 4.00", liveCgpa);
            await navigator.clipboard.writeText(snippet);
            setCopiedCode(true);
            setTimeout(() => setCopiedCode(false), 2000);
        } catch {
            // ignore
        }
    };

    const handleSpotMove = (e: React.MouseEvent<HTMLDivElement>) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
    };

    const cyan = "var(--accent)";
    const emerald = isLight ? "#047857" : "#34D399";
    const indigo = "var(--accent)";
    const amber = "var(--text-secondary)";

    const eduTotalPages = Math.max(1, Math.ceil(aboutData.education.length / TIMELINE_PAGE_SIZE));
    const safeEduPage = Math.min(eduPage, eduTotalPages - 1);
    const eduStart = safeEduPage * TIMELINE_PAGE_SIZE;
    const visibleEducation = aboutData.education.slice(eduStart, eduStart + TIMELINE_PAGE_SIZE);

    const expTotalPages = Math.max(1, Math.ceil(aboutData.experience.length / TIMELINE_PAGE_SIZE));
    const safeExpPage = Math.min(expPage, expTotalPages - 1);
    const expStart = safeExpPage * TIMELINE_PAGE_SIZE;
    const visibleExperience = aboutData.experience.slice(expStart, expStart + TIMELINE_PAGE_SIZE);

    return (
        <section
            id="about"
            aria-labelledby="about-heading"
            className="skills-bp-grid relative flex scroll-mt-[78px] flex-col justify-start overflow-x-clip pb-12 pt-4 sm:scroll-mt-[80px] sm:pb-14 sm:pt-5 lg:scroll-mt-[86px] lg:pb-14 lg:pt-2 xl:pb-16 xl:pt-2.5"
        >
            <div className="container-studio relative z-10 flex w-full flex-col">
                {/* Compact Editorial Header + Direct Actions */}
                <div className="mb-4 flex flex-col justify-between gap-3 border-b border-[var(--border-color)] pb-3 md:flex-row md:items-end lg:mb-3.5 lg:pb-2.5">
                    <div>
                        <p className="font-mono-code text-[10.5px] font-semibold uppercase tracking-[0.26em] text-accent">
                            03 / Identity &amp; Credentials
                        </p>
                        <h2
                            id="about-heading"
                            className="font-heading mt-1 text-2xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-3xl lg:text-[2.15rem] xl:text-[2.35rem]"
                        >
                            About{" "}
                            <span className="font-heading font-extrabold text-accent">
                                Me
                            </span>
                        </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {aboutData.resumeUrl && (
                            <a
                                href="/api/document/resume"
                                download="Jahirul_Islam_Redoy_Resume.pdf"
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 font-mono-code text-[11px] font-bold uppercase tracking-[0.12em] transition-opacity hover:opacity-90"
                                style={{
                                    color: "var(--accent-fg)",
                                }}
                            >
                                Resume
                                <span aria-hidden="true">↗</span>
                            </a>
                        )}
                    </div>
                </div>

                {/* =========================================================
                    UPGRADED 1ST EDITORIAL DOSSIER (SINGLE VIEW SCREEN!)
                    Left: Studio Card + 60%-softer dual-rim portrait + 3 Metrics
                    Right: Sliding Tabs + Manifesto + 4 Strengths + Dual Timelines
                    ========================================================= */}
                <div className="grid items-stretch gap-8 lg:grid-cols-12 lg:gap-9 xl:gap-11">
                    {/* LEFT COLUMN: Trendy 3D Hanging & Flippable Developer ID Card */}
                    <div className="flex min-w-0 flex-col justify-between gap-4 lg:col-span-4">
                        <DeveloperIDCard dhakaTime={dhakaTime} />

                        {/* Clean 3 Live Backend-Derived Metrics */}
                        <div className="grid grid-cols-3 divide-x divide-[var(--border-color)] border-t border-[var(--border-color)] pt-3.5">
                            {aboutStats.map((stat, idx) => (
                                <div
                                    key={stat.label}
                                    className={`${idx === 0 ? "pr-2.5" : idx === 1 ? "px-3" : "pl-3"}`}
                                >
                                    <p className="font-heading text-xl font-extrabold tabular-nums tracking-tight text-[var(--text-primary)] xl:text-2xl">
                                        {stat.value}
                                    </p>
                                    <p className="mt-0.5 font-mono-code text-[9.5px] uppercase leading-snug tracking-[0.08em] text-[var(--text-muted)]">
                                        {stat.label}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* RIGHT COLUMN: Balanced Editorial Manifesto, Strengths Strip & Rich Readable Timelines */}
                    <div className="flex min-w-0 flex-col justify-between gap-6 lg:col-span-8 lg:gap-7 lg:pt-1">
                        {/* Top Narrative Block */}
                        <div className="flex min-w-0 flex-col gap-3">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-color)]">
                                <div
                                    ref={tabBarRef}
                                    role="tablist"
                                    aria-label="Developer dossier tabs"
                                    className="scroll-edge-fade scrollbar-hide relative flex max-w-full items-center gap-6 overflow-x-auto pr-4"
                                >
                                    {TABS.map((item) => {
                                        const active = tab === item.id;
                                        return (
                                            <button
                                                key={item.id}
                                                type="button"
                                                role="tab"
                                                aria-selected={active}
                                                ref={(el) => {
                                                    tabRefs.current[item.id] = el;
                                                }}
                                                onClick={() => setTab(item.id)}
                                                className={`shrink-0 whitespace-nowrap pb-2.5 font-mono-code text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors ${
                                                    active
                                                        ? "text-[var(--text-primary)]"
                                                        : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
                                                }`}
                                            >
                                                {item.label}
                                            </button>
                                        );
                                    })}

                                    {/* Smooth GPU sliding active underline */}
                                    <span
                                        aria-hidden="true"
                                        className="pointer-events-none absolute bottom-0 left-0 h-[2px] rounded-full bg-[var(--accent)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                                        style={{
                                            transform: `translateX(${lineStyle.x}px)`,
                                            width: lineStyle.w,
                                            opacity: lineStyle.ready ? 1 : 0,
                                        }}
                                    />
                                </div>

                                <span className="hidden pb-2.5 font-mono-code text-[10px] uppercase tracking-[0.2em] text-[var(--text-muted)] sm:inline">
                                    GMT+6 &middot; Engineering Dossier
                                </span>
                            </div>

                            {tab === "story" && (
                                <div key="st" className="about-panel-in flex flex-col gap-3">
                                    <blockquote className="relative m-0 pl-3.5">
                                        <span
                                            aria-hidden="true"
                                            className="absolute bottom-0.5 left-0 top-1 w-[2.5px] rounded-full bg-[var(--accent)]"
                                        />
                                        <p className="font-serif-editorial text-xl italic leading-snug text-[var(--text-primary)] sm:text-[1.4rem] xl:text-[1.54rem]">
                                            &ldquo;<span className="text-accent">Think Before You Make</span> &mdash; clean architecture before the first line of code.&rdquo;
                                        </p>
                                    </blockquote>

                                    <p className="max-w-[72ch] text-[13.5px] leading-relaxed text-[var(--text-secondary)] sm:text-sm">
                                        {aboutData.bio1} {aboutData.bio2}
                                    </p>

                                    {/* 4-item recruiter strengths strip */}
                                    <div className="mt-0.5 grid grid-cols-2 gap-x-5 gap-y-2.5 border-y border-[var(--border-color)] py-2.5 sm:grid-cols-4">
                                        {strengths.map((st, idx) => {
                                            const dotColor =
                                                idx === 0
                                                    ? cyan
                                                    : idx === 1
                                                      ? emerald
                                                      : idx === 2
                                                        ? amber
                                                        : indigo;
                                            return (
                                                <div key={st.title} className="flex flex-col gap-0.5">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="shrink-0" style={{ color: dotColor }}>
                                                            {st.icon}
                                                        </span>
                                                        <span className="font-heading text-[12.5px] font-bold text-[var(--text-primary)]">
                                                            {st.title}
                                                        </span>
                                                    </div>
                                                    <span className="font-mono-code text-[9.5px] leading-snug text-[var(--text-muted)]">
                                                        {idx === 0
                                                            ? `${liveAppsCount}+ ${hasLiveUrls ? "live" : "shipped"} ${liveAppsCount === 1 ? "app" : "apps"} · real auth & DB`
                                                            : st.note}
                                                    </span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {tab === "config" && (
                                <div
                                    key="cfg"
                                    className="about-panel-in overflow-hidden rounded-2xl border border-[var(--border-hover)] bg-[var(--bg-card-solid)]"
                                >
                                    <div className="flex items-center justify-between border-b border-[var(--border-color)] bg-[var(--surface-recessed)] px-4 py-2">
                                        <div className="flex items-center gap-2.5">
                                            <span aria-hidden="true" className="flex items-center gap-1.5">
                                                <span className="h-2 w-2 rounded-full bg-rose-400/70" />
                                                <span className="h-2 w-2 rounded-full bg-amber-400/70" />
                                                <span className="h-2 w-2 rounded-full bg-emerald-400/70" />
                                            </span>
                                            <span aria-hidden="true" className="h-3 w-px bg-[var(--border-hover)]" />
                                            <span className="font-mono-code text-[11px] font-semibold text-[var(--text-primary)]">
                                                redoy.config.ts
                                            </span>
                                            <span className="rounded bg-[var(--text-primary)]/8 px-1.5 py-0.5 font-mono-code text-[8.5px] font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                                                readonly
                                            </span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={handleCopyCode}
                                            className="rounded-full border border-[var(--border-hover)] bg-[var(--bg-card-solid)] px-3 py-0.5 font-mono-code text-[9.5px] font-bold uppercase tracking-[0.1em] transition-colors hover:border-[var(--accent)] hover:text-accent"
                                            style={{ color: copiedCode ? emerald : "var(--text-secondary)" }}
                                        >
                                            {copiedCode ? "Copied ✓" : "Copy TS"}
                                        </button>
                                    </div>
                                    <div className="overflow-x-auto px-4 py-3 font-mono-code text-[11.5px] leading-[1.62]">
                                        {[
                                            <>
                                                <span style={{ color: cyan }}>export const</span>{" "}
                                                <span className="font-bold text-[var(--text-primary)]">developer</span> = &#123;
                                            </>,
                                            <>
                                                {"  "}name: <span style={{ color: emerald }}>&quot;{siteConfig.brand.fullName}&quot;</span>,
                                            </>,
                                            <>
                                                {"  "}motto: <span style={{ color: emerald }}>&quot;Think Before You Make.&quot;</span>,
                                            </>,
                                            <>
                                                {"  "}degree: <span style={{ color: emerald }}>&quot;BSc in CSE — Bangladesh University&quot;</span>,
                                            </>,
                                            <>
                                                {"  "}cgpa: <span style={{ color: cyan }}>&quot;{liveCgpa}&quot;</span>,
                                            </>,
                                            <>
                                                {"  "}coreStack: [<span style={{ color: amber }}>&quot;Next.js 16&quot;</span>,{" "}
                                                <span style={{ color: amber }}>&quot;React 19&quot;</span>,{" "}
                                                <span style={{ color: amber }}>&quot;TypeScript&quot;</span>,{" "}
                                                <span style={{ color: amber }}>&quot;MongoDB&quot;</span>],
                                            </>,
                                            <>
                                                {"  "}location: <span style={{ color: emerald }}>&quot;Dhaka, Bangladesh (GMT+6)&quot;</span>,
                                            </>,
                                            <>
                                                {"  "}status: <span style={{ color: cyan }}>&quot;Open for Full-Time &amp; Remote Roles&quot;</span>,
                                            </>,
                                            <>
                                                &#125;;
                                                <span
                                                    aria-hidden="true"
                                                    className="about-caret ml-1 inline-block h-3 w-[2px] align-middle"
                                                    style={{ backgroundColor: cyan }}
                                                />
                                            </>,
                                        ].map((line, i) => (
                                            <div key={i} className="flex gap-3.5">
                                                <span className="w-6 shrink-0 select-none border-r border-[var(--border-color)]/70 pr-2.5 text-right text-[10px] tabular-nums text-[var(--text-muted)]/65">
                                                    {String(i + 1).padStart(2, "0")}
                                                </span>
                                                <span className="whitespace-pre text-[var(--text-secondary)]">
                                                    {line}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {tab === "hobbies" && (
                                <div key="hb" className="about-panel-in flex flex-col gap-3.5">
                                    <p className="max-w-[68ch] text-[14px] leading-relaxed text-[var(--text-secondary)] sm:text-[14.5px]">
                                        {aboutData.outsideCoding}
                                    </p>
                                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                                        {aboutData.interests.map((interest, idx) => {
                                            const c = idx === 0 ? emerald : "var(--accent)";
                                            return (
                                                <div
                                                    key={interest.label}
                                                    onMouseMove={handleSpotMove}
                                                    className="about-spotlight-row flex flex-col items-start justify-between gap-3 rounded-xl border border-[var(--border-hover)] bg-[var(--bg-card-solid)] p-4 transition-colors duration-150 hover:border-[var(--accent)]/60"
                                                    style={
                                                        {
                                                            "--spot-color":
                                                                idx === 0
                                                                    ? `${emerald}1f`
                                                                    : "color-mix(in srgb, var(--accent) 12%, transparent)",
                                                        } as React.CSSProperties
                                                    }
                                                >
                                                    <div className="relative z-10 flex w-full items-center justify-between">
                                                        <span
                                                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border"
                                                            style={{
                                                                color: c,
                                                                borderColor:
                                                                    idx === 0
                                                                        ? `${emerald}44`
                                                                        : "color-mix(in srgb, var(--accent) 32%, transparent)",
                                                                backgroundColor:
                                                                    idx === 0
                                                                        ? `${emerald}14`
                                                                        : "var(--accent-soft)",
                                                            }}
                                                        >
                                                            {interestIcons[interest.icon] ?? interestIcons.sparkles}
                                                        </span>
                                                        <span className="font-mono-code text-[9.5px] font-semibold tabular-nums text-[var(--text-muted)]">
                                                            0{idx + 1}
                                                        </span>
                                                    </div>
                                                    <div className="relative z-10 min-w-0">
                                                        <p className="font-heading text-[14px] font-bold leading-snug text-[var(--text-primary)]">
                                                            {interest.label}
                                                        </p>
                                                        <p className="mt-1 text-[11.5px] leading-snug text-[var(--text-secondary)]">
                                                            {INTEREST_NOTES[interest.label] ?? "Continuous curiosity"}
                                                        </p>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Balanced Readable Dual Timelines (auto-paginates at >2 items!) */}
                        <div className="grid gap-6 pt-2 md:grid-cols-2 md:gap-9 lg:pt-3">
                            {/* Education Timeline */}
                            <div className="flex min-w-0 flex-col gap-3">
                                <div className="flex items-center justify-between gap-2 border-b border-[var(--border-color)] pb-2">
                                    <span className="font-heading text-[13px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-primary)]">
                                        Education
                                    </span>
                                    <div className="flex items-center gap-2">
                                        {eduTotalPages > 1 ? (
                                            <div
                                                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hover)] bg-[var(--bg-card-solid)] px-1 py-0.5 font-mono-code text-[10px]"
                                                aria-label="Education pagination"
                                            >
                                                <button
                                                    type="button"
                                                    disabled={safeEduPage === 0}
                                                    onClick={() => setEduPage(Math.max(0, safeEduPage - 1))}
                                                    aria-label="Previous education entries"
                                                    className="flex h-5 w-5 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-accent disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-[var(--text-secondary)]"
                                                >
                                                    ‹
                                                </button>
                                                <span className="min-w-[26px] text-center font-bold tabular-nums text-[var(--text-primary)]">
                                                    {safeEduPage + 1}/{eduTotalPages}
                                                </span>
                                                <button
                                                    type="button"
                                                    disabled={safeEduPage >= eduTotalPages - 1}
                                                    onClick={() =>
                                                        setEduPage(Math.min(eduTotalPages - 1, safeEduPage + 1))
                                                    }
                                                    aria-label="Next education entries"
                                                    className="flex h-5 w-5 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-accent disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-[var(--text-secondary)]"
                                                >
                                                    ›
                                                </button>
                                            </div>
                                        ) : null}
                                        <span className="font-mono-code text-[10.5px] font-semibold text-[var(--text-muted)]">
                                            {String(aboutData.education.length).padStart(2, "0")} DEGREES
                                        </span>
                                    </div>
                                </div>

                                <div
                                    key={`edu-${safeEduPage}`}
                                    className="about-panel-in relative space-y-4 pl-4 before:absolute before:bottom-1 before:left-[3px] before:top-2 before:w-px before:bg-[var(--border-color)]"
                                >
                                    {visibleEducation.map((edu, idx) => {
                                        const globalIdx = eduStart + idx;
                                        const c = globalIdx === 0 ? "var(--accent)" : "var(--text-secondary)";
                                        return (
                                            <div key={`${edu.degree}-${edu.period}`} className="group relative -mx-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-[var(--text-primary)]/[0.03]">
                                                <span
                                                    aria-hidden="true"
                                                    className="absolute -left-[8px] top-[14px] h-[7.5px] w-[7.5px] rounded-full transition-transform group-hover:scale-125"
                                                    style={{
                                                        backgroundColor: c,
                                                        boxShadow: !isLight && globalIdx === 0 ? "0 0 8px var(--accent-glow)" : "none",
                                                    }}
                                                />
                                                <div className="flex items-baseline justify-between gap-2">
                                                    <h3 className="font-heading text-[14.5px] font-bold leading-snug text-[var(--text-primary)] sm:text-[15px]">
                                                        {edu.degree}
                                                    </h3>
                                                    <span className="shrink-0 font-mono-code text-[11px] tabular-nums text-[var(--text-muted)]">
                                                        {edu.period}
                                                    </span>
                                                </div>
                                                <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                                                    <p className="text-[13px] font-medium text-[var(--text-secondary)]">
                                                        {edu.institution}
                                                    </p>
                                                    <span
                                                        className="rounded-full px-2 py-0.5 font-mono-code text-[10px] font-bold tabular-nums"
                                                        style={{
                                                            color: globalIdx === 0 ? "var(--accent)" : "var(--text-primary)",
                                                            backgroundColor: globalIdx === 0 ? "var(--accent-soft)" : "var(--surface-recessed)",
                                                        }}
                                                    >
                                                        {edu.grade}
                                                    </span>
                                                </div>
                                                {edu.highlight && (
                                                    <p className="mt-1 text-[12px] leading-relaxed text-[var(--text-secondary)]/80">
                                                        {edu.highlight}
                                                    </p>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Experience Timeline */}
                            <div className="flex min-w-0 flex-col gap-3">
                                <div className="flex items-center justify-between gap-2 border-b border-[var(--border-color)] pb-2">
                                    <span className="font-heading text-[13px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-primary)]">
                                        Experience
                                    </span>
                                    <div className="flex items-center gap-2">
                                        {expTotalPages > 1 ? (
                                            <div
                                                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hover)] bg-[var(--bg-card-solid)] px-1 py-0.5 font-mono-code text-[10px]"
                                                aria-label="Experience pagination"
                                            >
                                                <button
                                                    type="button"
                                                    disabled={safeExpPage === 0}
                                                    onClick={() => setExpPage(Math.max(0, safeExpPage - 1))}
                                                    aria-label="Previous experience entries"
                                                    className="flex h-5 w-5 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-accent disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-[var(--text-secondary)]"
                                                >
                                                    ‹
                                                </button>
                                                <span className="min-w-[26px] text-center font-bold tabular-nums text-[var(--text-primary)]">
                                                    {safeExpPage + 1}/{expTotalPages}
                                                </span>
                                                <button
                                                    type="button"
                                                    disabled={safeExpPage >= expTotalPages - 1}
                                                    onClick={() =>
                                                        setExpPage(Math.min(expTotalPages - 1, safeExpPage + 1))
                                                    }
                                                    aria-label="Next experience entries"
                                                    className="flex h-5 w-5 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-accent disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-[var(--text-secondary)]"
                                                >
                                                    ›
                                                </button>
                                            </div>
                                        ) : null}
                                        <span className="font-mono-code text-[10.5px] font-semibold text-[var(--text-muted)]">
                                            {String(aboutData.experience.length).padStart(2, "0")} ROLES
                                        </span>
                                    </div>
                                </div>

                                <div
                                    key={`exp-${safeExpPage}`}
                                    className="about-panel-in relative space-y-4 pl-4 before:absolute before:bottom-1 before:left-[3px] before:top-2 before:w-px before:bg-[var(--border-color)]"
                                >
                                    {visibleExperience.map((exp, idx) => {
                                        const globalIdx = expStart + idx;
                                        const c = globalIdx === 0 ? emerald : "var(--text-secondary)";
                                        const summary = exp.bullets.join(" ");
                                        return (
                                            <div key={`${exp.role}-${exp.period}`} className="group relative -mx-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-[var(--text-primary)]/[0.03]">
                                                <span
                                                    aria-hidden="true"
                                                    className="absolute -left-[8px] top-[14px] h-[7.5px] w-[7.5px] rounded-full transition-transform group-hover:scale-125"
                                                    style={{
                                                        backgroundColor: c,
                                                        boxShadow: !isLight && globalIdx === 0 ? `0 0 8px ${emerald}` : "none",
                                                    }}
                                                />
                                                <div className="flex items-baseline justify-between gap-2">
                                                    <h3 className="font-heading text-[14.5px] font-bold leading-snug text-[var(--text-primary)] sm:text-[15px]">
                                                        {exp.role}
                                                    </h3>
                                                    <span className="shrink-0 font-mono-code text-[11px] tabular-nums text-[var(--text-muted)]">
                                                        {exp.period}
                                                    </span>
                                                </div>
                                                <p className="mt-1 text-[13px] font-medium text-[var(--text-secondary)]">
                                                    {exp.organization}
                                                </p>
                                                {summary && (
                                                    <p className="mt-1 text-[12px] leading-relaxed text-[var(--text-secondary)]/80">
                                                        {summary}
                                                    </p>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                {/* Refined Flat 6-Column Contact Rail (1 active focal channel, slides smoothly on hover) */}
                {contactLinks.length > 0 && (
                    <div
                        className="mt-6 grid grid-cols-1 border-y border-[var(--border-hover)] sm:grid-cols-2 lg:mt-5 lg:grid-cols-6"
                        onMouseLeave={() => setActiveContact("email")}
                    >
                        {contactLinks.map((ch, idx) => {
                            const canCopy = ch.platform === "email" || ch.platform === "phone";
                            const isCopied = copiedKey === ch.platform;
                            const isExternal = ch.url.startsWith("http");
                            const isActive =
                                activeContact === ch.platform ||
                                (!contactLinks.some((c) => c.platform === activeContact) && idx === 0);
                            const activeColor = ch.platform === "whatsapp" ? emerald : "var(--accent)";
                            const iconTint = isActive
                                ? activeColor
                                : ch.platform === "whatsapp"
                                  ? emerald
                                  : "var(--text-primary)";

                            return (
                                <div
                                    key={ch.id}
                                    onMouseEnter={() => setActiveContact(ch.platform)}
                                    onFocus={() => setActiveContact(ch.platform)}
                                    className="dispatch-rail-cell group relative flex items-center justify-between gap-3.5 border-b border-[var(--border-hover)]/80 px-4 py-4 transition-[background-color,box-shadow] duration-200 last:border-b-0 sm:px-4 lg:flex-col lg:items-start lg:justify-between lg:gap-1.5 lg:border-b-0 lg:border-r lg:px-3.5 lg:py-4 lg:first:pl-3 lg:last:border-r-0 lg:last:pr-3"
                                    style={{
                                        backgroundColor: isActive
                                            ? ch.platform === "whatsapp"
                                                ? `${emerald}16`
                                                : "color-mix(in srgb, var(--accent) 10%, transparent)"
                                            : "transparent",
                                        boxShadow: isActive
                                            ? `inset 0 2px 0 ${activeColor}`
                                            : "none",
                                    }}
                                >
                                    <a
                                        href={ch.url}
                                        target={isExternal ? "_blank" : undefined}
                                        rel={
                                            isExternal
                                                ? ch.platform === "github" ||
                                                  ch.platform === "linkedin" ||
                                                  ch.platform === "facebook"
                                                    ? "me noopener noreferrer"
                                                    : "noopener noreferrer"
                                                : undefined
                                        }
                                        className="flex min-w-0 flex-1 flex-col items-start gap-1 lg:w-full lg:gap-1.5"
                                    >
                                        <span className="flex w-full items-center gap-2">
                                            <span
                                                className="shrink-0 transition-colors"
                                                style={{ color: iconTint }}
                                            >
                                                {renderChannelIcon(ch.icon)}
                                            </span>
                                            <span className="font-heading text-[13.5px] font-bold tracking-[0.01em] text-[var(--text-primary)]">
                                                {ch.label}
                                            </span>
                                            <span
                                                aria-hidden="true"
                                                className={`ml-auto hidden text-[13px] font-semibold transition-transform duration-150 lg:inline ${
                                                    isActive
                                                        ? "-translate-y-0.5 translate-x-0.5"
                                                        : "text-[var(--text-secondary)]"
                                                }`}
                                                style={isActive ? { color: activeColor } : undefined}
                                            >
                                                ↗
                                            </span>
                                        </span>
                                        <span
                                            className={`truncate font-mono-code text-[11.5px] font-medium transition-colors lg:w-full lg:text-[11px] ${
                                                isActive
                                                    ? "text-[var(--text-primary)]"
                                                    : "text-[var(--text-secondary)]"
                                            }`}
                                        >
                                            {ch.value}
                                        </span>
                                    </a>

                                    <div className="flex shrink-0 items-center gap-1.5 lg:hidden">
                                        {canCopy && (
                                            <button
                                                type="button"
                                                onClick={() => handleCopy(ch.platform, ch.value)}
                                                aria-label={`Copy ${ch.label}`}
                                                className="rounded-full border border-[var(--border-hover)] px-2.5 py-0.5 font-mono-code text-[9.5px] font-bold uppercase tracking-[0.08em]"
                                                style={{
                                                    color: isCopied ? emerald : "var(--text-secondary)",
                                                }}
                                            >
                                                {isCopied ? "Copied ✓" : "Copy"}
                                            </button>
                                        )}
                                        <a
                                            href={ch.url}
                                            target={isExternal ? "_blank" : undefined}
                                            rel={
                                                isExternal
                                                    ? ch.platform === "github" ||
                                                      ch.platform === "linkedin" ||
                                                      ch.platform === "facebook"
                                                        ? "me noopener noreferrer"
                                                        : "noopener noreferrer"
                                                    : undefined
                                            }
                                            aria-label={`${ch.action} ${ch.label}`}
                                            className="flex h-7 w-7 items-center justify-center"
                                            style={{ color: isActive ? activeColor : "var(--text-secondary)" }}
                                        >
                                            ↗
                                        </a>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </section>
    );
};

export default About;
