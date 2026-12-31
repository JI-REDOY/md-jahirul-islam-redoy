"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useTheme } from "@/context/ThemeContext";
import { getDhakaYear } from "@/lib/date-utils";
import { usePortfolio } from "./PortfolioProvider";
import VisitCounter from "./VisitCounter";

const TOP_RING_R = 16;
const TOP_RING_CIRC = 2 * Math.PI * TOP_RING_R;

const Footer = () => {
    const { aboutData, projects, contactLinks, siteConfig } = usePortfolio();
    const { mode, color } = useTheme();
    const isLight = mode === "light";
    const logo = isLight
        ? siteConfig.brand.logoLight || "/blackLogo.jpg"
        : siteConfig.brand.logoDark || "/whiteLogo.png";

    const [dhakaTime, setDhakaTime] = useState("GMT+6");
    const [isOnline, setIsOnline] = useState(true);
    const [copied, setCopied] = useState(false);
    const [scrollPct, setScrollPct] = useState(1);
    const [wordmarkHover, setWordmarkHover] = useState(false);
    const [year, setYear] = useState(() => getDhakaYear());

    useEffect(() => {
        const updateClock = () => {
            try {
                const now = new Date();
                setYear(getDhakaYear(now));
                const formatted = new Intl.DateTimeFormat("en-US", {
                    timeZone: "Asia/Dhaka",
                    hour: "2-digit",
                    minute: "2-digit",
                    hour12: true,
                }).format(now);
                const hRaw = Number(
                    new Intl.DateTimeFormat("en-US", {
                        timeZone: "Asia/Dhaka",
                        hour: "2-digit",
                        hour12: false,
                    }).format(now)
                );
                const h = hRaw === 24 ? 0 : hRaw;
                setDhakaTime(formatted);
                setIsOnline(h >= 9 && h < 23);
            } catch {
                setDhakaTime("GMT+6");
            }
        };
        updateClock();
        const id = setInterval(updateClock, 30000);
        return () => clearInterval(id);
    }, []);

    useEffect(() => {
        const onScroll = () => {
            const doc = document.documentElement;
            const max = Math.max(1, doc.scrollHeight - window.innerHeight);
            setScrollPct(Math.min(1, Math.max(0, window.scrollY / max)));
        };
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, []);

    const handleCopyEmail = async () => {
        try {
            await navigator.clipboard.writeText(aboutData.email);
            setCopied(true);
            setTimeout(() => setCopied(false), 1900);
        } catch {
            // clipboard unavailable
        }
    };

    const handleWordmarkMove = (e: React.MouseEvent<HTMLDivElement>) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--wx", `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty("--wy", `${e.clientY - r.top}px`);
    };

    const scrollToTop = () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const emerald = isLight ? "#047857" : "#34D399";
    const ringOffset = TOP_RING_CIRC * (1 - scrollPct);
    const themeLabel = `${mode === "dark" ? "Dark" : "Light"} ${
        color ? color.charAt(0).toUpperCase() + color.slice(1) : ""
    }`.trim();

    const whatsappChannel = contactLinks.find((c) => c.platform === "whatsapp");

    return (
        <footer
            id="contact"
            className="skills-bp-grid relative scroll-mt-[78px] overflow-x-clip border-t border-[var(--border-hover)] sm:scroll-mt-[80px] lg:scroll-mt-[86px]"
            style={{
                backgroundColor: isLight
                    ? "var(--bg-secondary)"
                    : "color-mix(in srgb, var(--bg-primary) 86%, #000000)",
            }}
        >
            {/* Precision top accent hairline beam */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-[1px]"
                style={{
                    background:
                        "linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--accent) 40%, transparent) 18%, var(--accent) 50%, color-mix(in srgb, var(--accent) 40%, transparent) 82%, transparent 100%)",
                    opacity: isLight ? 0.6 : 0.85,
                }}
            />

            {/* Soft wordmark wash (rich in Light, whisper-subtle in Dark) */}
            <div
                aria-hidden="true"
                className="studio-ambient-wash pointer-events-none absolute bottom-0 left-1/2 z-0 h-[180px] w-[460px] -translate-x-1/2 rounded-full sm:h-[260px] sm:w-[920px]"
                style={{
                    background: `radial-gradient(ellipse at center, color-mix(in srgb, var(--accent) ${isLight ? 11 : 15}%, transparent) 0%, transparent 70%)`,
                }}
            />

            <div className="container-studio relative z-10 pb-3.5 pt-5 sm:pb-4 sm:pt-0">
                {/* =========================================================
                    0. COMPACT DESKTOP TELEMETRY RAIL (Hidden on Mobile)
                    ========================================================= */}
                <div className="relative hidden items-center justify-between border-b border-[var(--border-color)] py-2 font-mono-code text-[9.5px] uppercase tracking-[0.2em] text-[var(--text-muted)] lg:flex">
                    <div className="flex items-center gap-2.5">
                        <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{
                                backgroundColor: isOnline ? emerald : "var(--accent)",
                                boxShadow: isLight
                                    ? "none"
                                    : `0 0 8px ${isOnline ? emerald : "var(--accent)"}`,
                            }}
                        />
                        <span className="text-[var(--text-secondary)]">
                            04 / Contact &middot; Open to Full-Time &amp; Freelance
                        </span>
                    </div>

                    <div className="flex items-center gap-5">
                        <span>Avg Reply &middot; &lt; 24h</span>
                        <span aria-hidden="true" className="h-3 w-px bg-[var(--border-color)]" />
                        <span className="text-[var(--text-secondary)]">
                            Ed. {year} &middot; Dhaka, BD
                        </span>
                    </div>
                </div>

                {/* =========================================================
                    1. COMPACT BRAND BLOCK + SWISS DIRECTORY
                    ========================================================= */}
                <div className="grid gap-5 sm:grid-cols-12 sm:gap-6 sm:pt-6 lg:gap-0 lg:pt-7">
                    {/* Brand Identity & Direct Action Block */}
                    <div className="flex min-w-0 flex-col justify-between gap-3.5 sm:col-span-12 sm:gap-4 lg:col-span-5 lg:border-r lg:border-[var(--border-color)] lg:pr-8">
                        <div className="flex flex-col gap-2.5">
                            {/* Single-row logo + live Dhaka pill */}
                            <div className="flex flex-wrap items-center justify-between gap-2 lg:flex-row lg:items-center lg:gap-3">
                                <Link
                                    href="/#home"
                                    className="group inline-flex w-fit items-center gap-2.5"
                                >
                                    <Image
                                        key={mode}
                                        src={logo}
                                        alt="MD JAHIRUL ISLAM REDOY"
                                        width={28}
                                        height={28}
                                        className="brand-logo-raw animate-logo-fade h-[24px] w-[24px] object-contain transition-transform duration-200 group-hover:scale-105 sm:h-[28px] sm:w-[28px]"
                                    />
                                    <span className="font-heading text-sm font-extrabold uppercase leading-none tracking-[0.12em] text-[var(--text-primary)] sm:text-[16px]">
                                        JI <span className="text-accent">REDOY</span>
                                    </span>
                                </Link>

                                {/* Live Dhaka availability status pill */}
                                <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[var(--border-color)] bg-[var(--bg-card-solid)]/85 px-2.5 py-0.5 font-mono-code text-[9px] font-semibold uppercase tracking-[0.12em] text-[var(--text-secondary)] sm:gap-2 sm:px-2.5 sm:py-0.5 sm:text-[9.5px] sm:tracking-[0.14em]">
                                    <span
                                        className="h-1.5 w-1.5 rounded-full"
                                        style={{
                                            backgroundColor: isOnline
                                                ? emerald
                                                : "var(--accent)",
                                        }}
                                    />
                                    <span className="hidden lg:inline">
                                        {isOnline ? "Online" : "Away"} &middot;
                                    </span>
                                    <span>Dhaka</span>
                                    <span aria-hidden="true" className="opacity-45">
                                        &middot;
                                    </span>
                                    <span className="tabular-nums text-[var(--text-primary)]">
                                        {dhakaTime}
                                    </span>
                                    <span className="hidden sm:inline">BST</span>
                                </div>
                            </div>

                            <p className="max-w-[42ch] text-[12px] leading-relaxed text-[var(--text-secondary)] sm:text-[13px]">
                                Think Before You Make — fast, type-safe web apps
                                with Next.js, React, TypeScript &amp; MongoDB.
                            </p>
                        </div>

                        {/* Crisp Inline Actions */}
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={handleCopyEmail}
                                className="group inline-flex min-h-[36px] min-w-0 flex-1 items-center justify-between gap-2 rounded-full border border-[var(--border-hover)] bg-[var(--bg-card-solid)]/90 px-3 font-mono-code text-[10px] font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] sm:min-h-[38px] sm:flex-none sm:justify-start sm:gap-2.5 sm:px-3.5 sm:text-[10.5px]"
                            >
                                <span className="truncate">
                                    {aboutData.email}
                                </span>
                                <span
                                    aria-hidden="true"
                                    className="h-3 w-px shrink-0 bg-[var(--border-hover)]"
                                />
                                <span
                                    className="shrink-0 text-[9px] font-bold uppercase tracking-[0.12em]"
                                    style={{
                                        color: copied
                                            ? emerald
                                            : "var(--accent)",
                                    }}
                                >
                                    {copied ? "Copied ✓" : "Copy"}
                                </span>
                            </button>

                            {whatsappChannel && (
                                <a
                                    href={whatsappChannel.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full px-4 font-mono-code text-[10px] font-bold uppercase tracking-[0.12em] transition-opacity hover:opacity-90 sm:min-h-[38px] sm:px-5"
                                    style={{
                                        backgroundColor: "var(--accent)",
                                        color: "var(--accent-fg)",
                                    }}
                                >
                                    <span
                                        className="h-1.5 w-1.5 rounded-full"
                                        style={{ backgroundColor: "currentColor", opacity: 0.85 }}
                                    />
                                    <span>WhatsApp</span>
                                    <span aria-hidden="true">↗</span>
                                </a>
                            )}
                        </div>
                    </div>

                    {/* =========================================================
                        SWISS HAIRLINE-DIVIDED DIRECTORY (PC/Tablet ONLY)
                        ========================================================= */}
                    <div className="hidden sm:col-span-12 sm:grid sm:grid-cols-3 sm:divide-x sm:divide-[var(--border-color)]/70 lg:col-span-7">
                        {/* Column: Recruiter Note (replaces redundant Index nav) */}
                        <div className="flex min-w-0 flex-col justify-between gap-3 sm:pr-5 lg:px-7">
                            <div className="flex items-center justify-between border-b border-[var(--border-color)]/70 pb-1.5">
                                <p className="font-mono-code text-[9.5px] font-bold uppercase tracking-[0.22em] text-[var(--text-muted)]">
                                    For Recruiters
                                </p>
                                <span
                                    className="font-mono-code text-[9px] font-semibold uppercase tracking-[0.14em]"
                                    style={{ color: isOnline ? emerald : "var(--accent)" }}
                                >
                                    TL;DR
                                </span>
                            </div>
                            <div className="flex flex-1 flex-col justify-center gap-2 py-0.5">
                                <p className="font-heading text-[16px] font-bold leading-[1.24] tracking-[-0.01em] text-[var(--text-primary)] lg:text-[17.5px]">
                                    Still scrolling?
                                    <br />
                                    Plot twist — your{" "}
                                    <span className="text-accent">next hire</span> is right here.
                                </p>
                                <p className="text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
                                    Clean code, fast UIs &amp; zero fluff. Reach out before
                                    another team grabs the tab.
                                </p>
                            </div>
                            <p className="font-mono-code text-[9.5px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                <span className="text-accent">✦</span> Coffee optional &middot; Fast reply
                            </p>
                        </div>

                        {/* Column: Shipped Apps */}
                        <div className="flex min-w-0 flex-col gap-2.5 sm:px-5 lg:px-7">
                            <div className="flex items-center justify-between border-b border-[var(--border-color)]/70 pb-1.5">
                                <p className="font-mono-code text-[9.5px] font-bold uppercase tracking-[0.22em] text-[var(--text-muted)]">
                                    Shipped Apps
                                </p>
                                <span className="font-mono-code text-[9px] tabular-nums text-[var(--text-muted)]/70">
                                    0{projects.length}
                                </span>
                            </div>
                            <ul className="flex flex-col gap-1.5">
                                {projects.map((p) => (
                                    <li key={p.id} className="min-w-0">
                                        <a
                                            href={p.liveUrl ?? "/#projects"}
                                            target={p.liveUrl ? "_blank" : undefined}
                                            rel={p.liveUrl ? "noreferrer" : undefined}
                                            className="group flex w-full items-center justify-between gap-2 text-[12.5px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                                        >
                                            <span className="flex min-w-0 items-center gap-2">
                                                <span
                                                    aria-hidden="true"
                                                    className="h-1 w-1 shrink-0 rounded-full transition-transform duration-150 group-hover:scale-150"
                                                    style={{
                                                        backgroundColor: p.liveUrl
                                                            ? emerald
                                                            : "var(--text-muted)",
                                                        opacity: 0.72,
                                                    }}
                                                />
                                                <span className="truncate">
                                                    {p.shortTitle ??
                                                        p.title
                                                            .split("—")[0]
                                                            ?.trim()}
                                                </span>
                                            </span>
                                            <span
                                                aria-hidden="true"
                                                className="shrink-0 text-[10.5px] text-[var(--text-muted)] transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent"
                                            >
                                                ↗
                                            </span>
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        {/* Column: Connect Channels */}
                        <div className="flex min-w-0 flex-col gap-2.5 sm:pl-5 lg:pl-7">
                            <div className="flex items-center justify-between border-b border-[var(--border-color)]/70 pb-1.5">
                                <p className="font-mono-code text-[9.5px] font-bold uppercase tracking-[0.22em] text-[var(--text-muted)]">
                                    Connect
                                </p>
                                <span className="font-mono-code text-[9px] tabular-nums text-[var(--text-muted)]/70">
                                    0{contactLinks.length}
                                </span>
                            </div>
                            <ul className="flex flex-col gap-1.5">
                                {contactLinks.map((ch) => {
                                    const external = ch.url.startsWith("http");
                                    const isSocialIdentity =
                                        ch.platform === "github" ||
                                        ch.platform === "linkedin" ||
                                        ch.platform === "facebook";
                                    return (
                                        <li key={ch.id} className="min-w-0">
                                            <a
                                                href={ch.url}
                                                target={
                                                    external
                                                        ? "_blank"
                                                        : undefined
                                                }
                                                rel={
                                                    external
                                                        ? isSocialIdentity
                                                            ? "me noopener noreferrer"
                                                            : "noopener noreferrer"
                                                        : undefined
                                                }
                                                className="group flex w-full items-center justify-between gap-2 text-[12.5px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                                            >
                                                <span className="truncate">
                                                    {ch.label}
                                                </span>
                                                <span
                                                    aria-hidden="true"
                                                    className="shrink-0 text-[10.5px] text-[var(--text-muted)] transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent"
                                                >
                                                    ↗
                                                </span>
                                            </a>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    </div>
                </div>

                {/* =========================================================
                    2. COMPACT MONUMENTAL WORDMARK
                    ========================================================= */}
                <div
                    onMouseMove={handleWordmarkMove}
                    onMouseEnter={() => setWordmarkHover(true)}
                    onMouseLeave={() => setWordmarkHover(false)}
                    className="relative mt-4 flex select-none flex-col items-center justify-center overflow-hidden border-t border-[var(--border-color)] pt-3 sm:mt-5 sm:pt-3.5 lg:mt-6 lg:pt-4"
                    aria-hidden="true"
                >
                    <div className="relative w-full text-center font-poster font-black uppercase leading-[0.86] tracking-[-0.04em]">
                        <span
                            className="footer-wordmark-base block w-full whitespace-nowrap"
                            style={{
                                fontSize: "clamp(2.45rem, 11vw, 9.2rem)",
                            }}
                        >
                            JI REDOY
                        </span>
                        <span
                            className="footer-wordmark-glow pointer-events-none absolute inset-0 block w-full whitespace-nowrap"
                            style={{
                                fontSize: "clamp(2.45rem, 11vw, 9.2rem)",
                                opacity: wordmarkHover
                                    ? 1
                                    : isLight
                                      ? 0.66
                                      : 0.62,
                            }}
                        >
                            JI REDOY
                        </span>
                    </div>

                    <div
                        className="mt-2 hidden h-px w-full sm:block"
                        style={{
                            background:
                                "linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--accent) 28%, var(--border-color)) 50%, transparent 100%)",
                        }}
                    />
                </div>

                {/* =========================================================
                    3. COMPACT COLOPHON & BACK-TO-TOP
                    ========================================================= */}
                <div className="mt-2.5 flex flex-col gap-2 border-t border-[var(--border-color)] pt-2.5 text-[11px] text-[var(--text-muted)] sm:mt-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:border-t-0 sm:pt-2 sm:text-xs">
                    <p className="text-center sm:text-left">
                        © {year}{" "}
                        <span className="font-semibold tracking-[0.02em] text-[var(--text-primary)]">
                            {siteConfig.brand.fullName}
                        </span>
                        <span className="hidden sm:inline">
                            . Built in Dhaka.
                        </span>
                    </p>

                    <div className="flex items-center justify-between gap-2 sm:justify-end sm:gap-3">
                        <div className="flex items-center gap-2 sm:gap-2.5">
                            <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-color)] bg-[var(--bg-card-solid)]/80 px-2.5 py-0.5 sm:px-3">
                                <VisitCounter variant="hud" />
                                <span className="font-mono-code text-[9px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                    Views
                                </span>
                            </div>

                            <div className="hidden items-center gap-1.5 rounded-full border border-[var(--border-color)] bg-[var(--bg-card-solid)]/80 px-2.5 py-0.5 font-mono-code text-[9px] uppercase tracking-[0.12em] text-[var(--text-secondary)] sm:inline-flex">
                                <span
                                    className="h-1.5 w-1.5 rounded-full"
                                    style={{ backgroundColor: "var(--accent)" }}
                                />
                                {themeLabel}
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={scrollToTop}
                            aria-label="Scroll back to top"
                            className="group inline-flex items-center gap-2 rounded-full py-0.5 pl-2.5 pr-0.5 font-mono-code text-[9.5px] font-bold uppercase tracking-[0.16em] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                        >
                            <span>Top</span>
                            <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--bg-card-solid)]">
                                <svg
                                    viewBox="0 0 38 38"
                                    className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
                                    aria-hidden="true"
                                >
                                    <circle
                                        cx="19"
                                        cy="19"
                                        r={TOP_RING_R}
                                        fill="none"
                                        stroke="var(--border-hover)"
                                        strokeWidth="1.5"
                                    />
                                    <circle
                                        cx="19"
                                        cy="19"
                                        r={TOP_RING_R}
                                        fill="none"
                                        stroke="var(--accent)"
                                        strokeWidth="1.8"
                                        strokeLinecap="round"
                                        strokeDasharray={TOP_RING_CIRC}
                                        strokeDashoffset={ringOffset}
                                    />
                                </svg>
                                <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    className="relative h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:text-accent"
                                    aria-hidden="true"
                                >
                                    <path
                                        d="M 12 4.5 L 18.8 18.5 L 12 15.1 L 5.2 18.5 Z"
                                        fill="currentColor"
                                        stroke="currentColor"
                                        strokeWidth="1.1"
                                        strokeLinejoin="round"
                                    />
                                </svg>
                            </span>
                        </button>
                    </div>
                </div>
            </div>
        </footer>
    );
};

export default Footer;
