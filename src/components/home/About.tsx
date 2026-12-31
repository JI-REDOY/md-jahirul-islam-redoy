"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePortfolio } from "@/components/shared/PortfolioProvider";
import { useTheme } from "@/context/ThemeContext";
import DeveloperIDCard from "./DeveloperIDCard";

type DossierTab = "story" | "config" | "hobbies";

const TABS: { id: DossierTab; label: string }[] = [
    { id: "story", label: "story.md" },
    { id: "config", label: "redoy.config.ts" },
    { id: "hobbies", label: "outside code" },
];

const strengths = [
    {
        title: "Production-First",
        note: "5+ live apps · real auth & DB",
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
  cgpa: "3.19 / 4.00",
  coreStack: ["Next.js 16", "React 19", "TypeScript", "MongoDB"],
  location: "Dhaka, Bangladesh (GMT+6)",
  status: "Open for Full-Time & Remote Roles",
};`;

const About = () => {
    const { aboutData, siteConfig } = usePortfolio();
    const { mode } = useTheme();
    const isLight = mode === "light";
    const [tab, setTab] = useState<DossierTab>("story");
    const [copied, setCopied] = useState(false);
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

    const handleCopyEmail = async () => {
        try {
            await navigator.clipboard.writeText(aboutData.email);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            // ignore
        }
    };

    const handleCopyCode = async () => {
        try {
            const snippet = CODE_SNIPPET_RAW.replace(
                "MD JAHIRUL ISLAM REDOY",
                siteConfig.brand.fullName
            );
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

    return (
        <section
            id="about"
            aria-labelledby="about-heading"
            className="skills-bp-grid relative flex scroll-mt-[106px] flex-col justify-center overflow-x-clip pb-9 pt-9 sm:scroll-mt-[116px] sm:pb-11 sm:pt-11 lg:min-h-[calc(100svh-142px)] lg:scroll-mt-[140px] lg:pb-3 lg:pt-4 xl:pb-4 xl:pt-5"
        >
            <div className="container-studio relative z-10 flex w-full flex-col">
                {/* Compact Editorial Header + Direct Actions */}
                <div className="mb-6 flex flex-col justify-between gap-4 border-b border-[var(--border-color)] pb-4 md:flex-row md:items-end lg:mb-4 lg:pb-3">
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
                        <button
                            type="button"
                            onClick={handleCopyEmail}
                            className="order-last inline-flex min-h-[36px] items-center gap-2 rounded-full border border-[var(--border-hover)] bg-[var(--bg-primary)]/70 px-3.5 font-mono-code text-[11px] font-medium text-[var(--text-secondary)] backdrop-blur-md transition-colors hover:border-[var(--accent)] hover:text-accent md:order-first"
                        >
                            <span
                                className="h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: copied ? emerald : "var(--accent)" }}
                            />
                            {copied ? "Copied email ✓" : aboutData.email}
                        </button>
                        {aboutData.resumeUrl && (
                            <a
                                href={aboutData.resumeUrl}
                                download="Jahirul_Islam_Redoy_Resume.pdf"
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 font-mono-code text-[11px] font-bold uppercase tracking-[0.12em] transition-all hover:opacity-90"
                                style={{
                                    color: "var(--accent-fg)",
                                    boxShadow: isLight
                                        ? "0 8px 20px -10px var(--accent-glow)"
                                        : "0 0 22px -8px var(--accent-glow)",
                                }}
                            >
                                Resume PDF
                                <span aria-hidden="true">↗</span>
                            </a>
                        )}
                        <Link
                            href={`mailto:${aboutData.email}`}
                            className="inline-flex min-h-[36px] items-center rounded-full border border-[var(--border-hover)] px-4 font-mono-code text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-accent"
                        >
                            Hire Me
                        </Link>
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

                        {/* Clean 3 Typographic Metrics */}
                        <div className="grid grid-cols-3 divide-x divide-[var(--border-color)] border-t border-[var(--border-color)] pt-3.5">
                            {aboutData.stats.map((stat, idx) => (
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

                    {/* RIGHT COLUMN: Upgraded Open Manifesto, Strengths Strip & Dual Timelines */}
                    <div className="flex min-w-0 flex-col justify-between gap-6 lg:col-span-8 lg:gap-4">
                        {/* Top Narrative Block */}
                        <div className="flex min-w-0 flex-col gap-3 lg:min-h-[246px]">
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

                                    {/* Upgraded 4-item recruiter strengths strip (clean hairline, crisp icons, zero boxes!) */}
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
                                                        {st.note}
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
                                    className="about-panel-in overflow-hidden rounded-2xl border border-[var(--border-hover)] backdrop-blur-md"
                                    style={{
                                        backgroundColor: isLight
                                            ? "rgba(255,255,255,0.92)"
                                            : "var(--surface-recessed)",
                                    }}
                                >
                                    <div className="flex items-center justify-between border-b border-[var(--border-color)] px-4 py-1.5">
                                        <div className="flex items-center gap-2">
                                            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: cyan }} />
                                            <span className="font-mono-code text-[10.5px] font-semibold text-[var(--text-primary)]">
                                                redoy.config.ts
                                            </span>
                                            <span className="rounded bg-[var(--text-primary)]/8 px-1.5 py-0.5 font-mono-code text-[9px] uppercase text-[var(--text-muted)]">
                                                readonly
                                            </span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={handleCopyCode}
                                            className="rounded-full border border-[var(--border-hover)] px-2.5 py-0.5 font-mono-code text-[9.5px] font-bold uppercase tracking-[0.1em] transition-colors hover:border-[var(--accent)] hover:text-accent"
                                            style={{ color: copiedCode ? emerald : "var(--text-secondary)" }}
                                        >
                                            {copiedCode ? "Copied ✓" : "Copy TS"}
                                        </button>
                                    </div>
                                    <div className="overflow-x-auto px-4 py-3 font-mono-code text-[11.5px] leading-[1.58]">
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
                                                {"  "}cgpa: <span style={{ color: amber }}>&quot;3.19 / 4.00&quot;</span>,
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
                                                <span className="w-4 shrink-0 select-none text-right text-[10px] tabular-nums text-[var(--text-muted)]/60">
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
                                <div key="hb" className="about-panel-in flex flex-col gap-3 py-0.5">
                                    <p className="max-w-[68ch] text-[13.5px] leading-relaxed text-[var(--text-secondary)] sm:text-sm">
                                        {aboutData.outsideCoding}
                                    </p>
                                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                        {aboutData.interests.map((interest, idx) => {
                                            const c = idx === 0 ? emerald : "var(--accent)";
                                            return (
                                                <div
                                                    key={interest.label}
                                                    onMouseMove={handleSpotMove}
                                                    className="about-spotlight-row flex items-start gap-3 rounded-2xl border border-[var(--border-color)] p-3 backdrop-blur-md"
                                                    style={
                                                        {
                                                            "--spot-color":
                                                                idx === 0
                                                                    ? `${emerald}1f`
                                                                    : "color-mix(in srgb, var(--accent) 12%, transparent)",
                                                            backgroundColor: isLight
                                                                ? "rgba(255,255,255,0.68)"
                                                                : "var(--surface-recessed)",
                                                        } as React.CSSProperties
                                                    }
                                                >
                                                    <span
                                                        className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border"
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
                                                    <div className="relative z-10 min-w-0">
                                                        <p className="font-heading text-[13px] font-bold text-[var(--text-primary)]">
                                                            {interest.label}
                                                        </p>
                                                        <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-muted)]">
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

                        {/* BOTTOM OPEN CREDENTIALS TIMELINE — Both Education & Experience ALWAYS visible! */}
                        <div className="grid gap-6 pt-0.5 md:grid-cols-2 md:gap-8">
                            {/* Education Timeline */}
                            <div className="flex min-w-0 flex-col gap-2.5">
                                <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-1.5">
                                    <span className="font-heading text-xs font-extrabold uppercase tracking-[0.2em] text-[var(--text-primary)]">
                                        Education
                                    </span>
                                    <span className="font-mono-code text-[10px] font-semibold text-[var(--text-muted)]">
                                        02 DEGREES
                                    </span>
                                </div>

                                <div className="relative space-y-3 pl-4 before:absolute before:bottom-1 before:left-[3px] before:top-2 before:w-px before:bg-[var(--border-color)]">
                                    {aboutData.education.map((edu, idx) => {
                                        const c = idx === 0 ? "var(--accent)" : "var(--text-secondary)";
                                        return (
                                            <div key={edu.degree} className="group relative rounded-lg px-2 py-1 -mx-2 transition-colors hover:bg-[var(--text-primary)]/[0.03]">
                                                <span
                                                    aria-hidden="true"
                                                    className="absolute -left-[8px] top-[11px] h-[7px] w-[7px] rounded-full transition-transform group-hover:scale-125"
                                                    style={{
                                                        backgroundColor: c,
                                                        boxShadow: !isLight && idx === 0 ? "0 0 8px var(--accent-glow)" : "none",
                                                    }}
                                                />
                                                <div className="flex items-baseline justify-between gap-2">
                                                    <h3 className="font-heading text-[13.5px] font-bold leading-snug text-[var(--text-primary)]">
                                                        {edu.degree}
                                                    </h3>
                                                    <span className="shrink-0 font-mono-code text-[10px] tabular-nums text-[var(--text-muted)]">
                                                        {edu.period}
                                                    </span>
                                                </div>
                                                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                                    <p className="text-xs font-medium text-[var(--text-secondary)]">
                                                        {edu.institution}
                                                    </p>
                                                    <span
                                                        className="rounded-full px-1.5 py-px font-mono-code text-[9.5px] font-bold tabular-nums"
                                                        style={{
                                                            color: idx === 0 ? "var(--accent)" : "var(--text-primary)",
                                                            backgroundColor: idx === 0 ? "var(--accent-soft)" : "var(--surface-recessed)",
                                                        }}
                                                    >
                                                        {edu.grade}
                                                    </span>
                                                </div>
                                                {edu.highlight && (
                                                    <p className="mt-0.5 text-[11.5px] leading-snug text-[var(--text-muted)]">
                                                        {edu.highlight}
                                                    </p>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Experience Timeline */}
                            <div className="flex min-w-0 flex-col gap-2.5">
                                <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-1.5">
                                    <span className="font-heading text-xs font-extrabold uppercase tracking-[0.2em] text-[var(--text-primary)]">
                                        Experience
                                    </span>
                                    <span className="font-mono-code text-[10px] font-semibold text-[var(--text-muted)]">
                                        02 ROLES
                                    </span>
                                </div>

                                <div className="relative space-y-3 pl-4 before:absolute before:bottom-1 before:left-[3px] before:top-2 before:w-px before:bg-[var(--border-color)]">
                                    {aboutData.experience.map((exp, idx) => {
                                        const c = idx === 0 ? emerald : "var(--text-secondary)";
                                        return (
                                            <div key={exp.role} className="group relative rounded-lg px-2 py-1 -mx-2 transition-colors hover:bg-[var(--text-primary)]/[0.03]">
                                                <span
                                                    aria-hidden="true"
                                                    className="absolute -left-[8px] top-[11px] h-[7px] w-[7px] rounded-full transition-transform group-hover:scale-125"
                                                    style={{
                                                        backgroundColor: c,
                                                        boxShadow: !isLight && idx === 0 ? `0 0 8px ${emerald}` : "none",
                                                    }}
                                                />
                                                <div className="flex items-baseline justify-between gap-2">
                                                    <h3 className="font-heading text-[13.5px] font-bold leading-snug text-[var(--text-primary)]">
                                                        {exp.role}
                                                    </h3>
                                                    <span className="shrink-0 font-mono-code text-[10px] tabular-nums text-[var(--text-muted)]">
                                                        {exp.period}
                                                    </span>
                                                </div>
                                                <p className="mt-0.5 text-xs font-medium text-[var(--text-secondary)]">
                                                    {exp.organization}
                                                </p>
                                                <p className="mt-0.5 text-[11.5px] leading-snug text-[var(--text-muted)]">
                                                    {exp.bullets.join(" ")}
                                                </p>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default About;
