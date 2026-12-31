"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useTheme } from "@/context/ThemeContext";
import { usePortfolio } from "./PortfolioProvider";
import VisitCounter from "./VisitCounter";

const NAV_LINKS = [
    { label: "Home", href: "/#home", code: "00" },
    { label: "Works", href: "/#projects", code: "01" },
    { label: "Skills", href: "/#skills", code: "02" },
    { label: "About", href: "/#about", code: "03" },
    { label: "Contact", href: "/#contact", code: "04" },
];

const TOP_RING_R = 16;
const TOP_RING_CIRC = 2 * Math.PI * TOP_RING_R;

const CrosshairTick = ({ className = "" }: { className?: string }) => (
    <span
        aria-hidden="true"
        className={`pointer-events-none select-none font-mono-code text-[10px] leading-none text-[var(--text-muted)]/45 ${className}`}
    >
        +
    </span>
);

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
    const [year, setYear] = useState(2026);

    useEffect(() => {
        const updateClock = () => {
            try {
                const now = new Date();
                setYear(now.getFullYear());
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

    return (
        <footer
            className="skills-bp-grid relative overflow-x-clip border-t border-[var(--border-hover)]"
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

            {/* Soft atmospheric halo behind monumental wordmark */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-4 left-1/2 z-0 h-[160px] w-[360px] -translate-x-1/2 rounded-full blur-[110px] sm:h-[310px] sm:w-[920px] sm:blur-[140px]"
                style={{
                    background:
                        "radial-gradient(circle, var(--accent) 0%, transparent 70%)",
                    opacity: isLight ? 0.09 : 0.16,
                }}
            />

            <div className="container-studio relative z-10 pb-4 pt-6 sm:pb-6 sm:pt-0">
                {/* =========================================================
                    0. DESKTOP ARCHITECTURAL TELEMETRY RAIL (Hidden on Mobile)
                    ========================================================= */}
                <div className="relative hidden items-center justify-between border-b border-[var(--border-color)] py-3 font-mono-code text-[9.5px] uppercase tracking-[0.2em] text-[var(--text-muted)] lg:flex">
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
                            Open to Full-Time &amp; Freelance Roles
                        </span>
                    </div>

                    <div className="flex items-center gap-6">
                        <span>Avg Reply &middot; &lt; 24h</span>
                        <span aria-hidden="true" className="h-3 w-px bg-[var(--border-color)]" />
                        <span className="text-[var(--text-secondary)]">
                            Ed. {year} &middot; Dhaka, BD
                        </span>
                    </div>
                </div>

                {/* =========================================================
                    1. BRAND BLOCK + SWISS DIRECTORY (Columns Hidden on Mobile)
                    ========================================================= */}
                <div className="grid gap-6 sm:grid-cols-12 sm:gap-8 sm:pt-11 lg:gap-0 lg:pt-12">
                    {/* Brand Identity & Direct Action Block */}
                    <div className="flex min-w-0 flex-col justify-between gap-4 sm:col-span-12 sm:gap-6 lg:col-span-5 lg:border-r lg:border-[var(--border-color)] lg:pr-10">
                        <div className="flex flex-col gap-2.5 sm:gap-4">
                            {/* Single-row logo + live Dhaka pill on mobile & stacked on desktop */}
                            <div className="flex flex-wrap items-center justify-between gap-2 lg:flex-col lg:items-start lg:gap-3.5">
                                <Link
                                    href="/#home"
                                    className="group inline-flex w-fit items-center gap-2.5 sm:gap-3"
                                >
                                    <Image
                                        key={mode}
                                        src={logo}
                                        alt="MD JAHIRUL ISLAM REDOY"
                                        width={32}
                                        height={32}
                                        className="brand-logo-raw animate-logo-fade h-[24px] w-[24px] object-contain transition-transform duration-300 group-hover:scale-105 sm:h-[32px] sm:w-[32px]"
                                    />
                                    <div className="flex flex-col">
                                        <span className="font-heading text-sm font-extrabold uppercase leading-none tracking-[0.12em] text-[var(--text-primary)] sm:text-[17px]">
                                            JI{" "}
                                            <span className="text-accent">REDOY</span>
                                        </span>
                                        <span className="mt-1 hidden font-mono-code text-[8.5px] uppercase tracking-[0.22em] text-[var(--text-muted)] lg:block">
                                            Full Stack Engineer
                                        </span>
                                    </div>
                                </Link>

                                {/* Live Dhaka availability status pill */}
                                <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[var(--border-color)] bg-[var(--bg-card-solid)]/85 px-2.5 py-0.5 font-mono-code text-[9px] font-semibold uppercase tracking-[0.12em] text-[var(--text-secondary)] backdrop-blur-md sm:gap-2 sm:px-3 sm:py-1 sm:text-[10px] sm:tracking-[0.14em]">
                                    <span
                                        className="h-1.5 w-1.5 rounded-full"
                                        style={{
                                            backgroundColor: isOnline
                                                ? emerald
                                                : "var(--accent)",
                                            boxShadow: isLight
                                                ? "none"
                                                : `0 0 8px ${
                                                      isOnline
                                                          ? emerald
                                                          : "var(--accent)"
                                                  }`,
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

                            <p className="max-w-[42ch] text-[12px] leading-relaxed text-[var(--text-secondary)] sm:text-[13.5px]">
                                Think Before You Make — crafting fast, type-safe
                                web apps with Next.js, React, TypeScript &amp;
                                MongoDB.
                                <span className="hidden sm:inline">
                                    {" "}
                                    Based in Dhaka, collaborating worldwide.
                                </span>
                            </p>
                        </div>

                        {/* Crisp Inline Actions + Desktop Engagement Triad */}
                        <div className="flex flex-col gap-3.5">
                            <div className="flex items-center gap-2 sm:flex-wrap sm:gap-2.5">
                                <button
                                    type="button"
                                    onClick={handleCopyEmail}
                                    className="group inline-flex min-h-[36px] min-w-0 flex-1 items-center justify-between gap-2 rounded-full border border-[var(--border-hover)] bg-[var(--bg-card-solid)]/90 px-3 font-mono-code text-[10px] font-medium text-[var(--text-primary)] backdrop-blur-md transition-all hover:border-[var(--accent)] sm:min-h-[42px] sm:flex-none sm:justify-start sm:gap-3 sm:px-4 sm:text-[11px]"
                                    style={{
                                        boxShadow: copied
                                            ? `0 0 20px -8px ${emerald}`
                                            : isLight
                                              ? "0 6px 16px -12px rgba(17,17,19,0.2)"
                                              : "inset 0 1px 0 rgba(255,255,255,0.06)",
                                    }}
                                >
                                    <span className="truncate">
                                        {aboutData.email}
                                    </span>
                                    <span
                                        aria-hidden="true"
                                        className="h-3 w-px shrink-0 bg-[var(--border-hover)] sm:h-3.5"
                                    />
                                    <span
                                        className="shrink-0 text-[9px] font-bold uppercase tracking-[0.12em] sm:text-[9.5px]"
                                        style={{
                                            color: copied
                                                ? emerald
                                                : "var(--accent)",
                                        }}
                                    >
                                        {copied ? "Copied ✓" : "Copy"}
                                    </span>
                                </button>

                                {aboutData.resumeUrl && (
                                    <a
                                        href={aboutData.resumeUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full bg-[var(--accent)] px-3.5 font-mono-code text-[10px] font-bold uppercase tracking-[0.12em] transition-all hover:-translate-y-0.5 hover:opacity-95 sm:min-h-[42px] sm:gap-1.5 sm:px-5 sm:text-[10.5px] sm:tracking-[0.14em]"
                                        style={{
                                            color: "var(--accent-fg)",
                                            boxShadow: isLight
                                                ? "0 10px 22px -12px var(--accent-glow)"
                                                : "0 0 24px -10px var(--accent-glow)",
                                        }}
                                    >
                                        Resume
                                        <span aria-hidden="true">↗</span>
                                    </a>
                                )}
                            </div>

                            {/* Architectural Engagement Triad (PC only) */}
                            <div className="hidden items-center gap-4 border-t border-[var(--border-color)]/70 pt-3 font-mono-code text-[9.5px] uppercase tracking-[0.18em] text-[var(--text-muted)] lg:flex">
                                <span className="flex items-center gap-1.5">
                                    <span className="text-accent">01</span>
                                    Full-Time
                                </span>
                                <span aria-hidden="true" className="h-2.5 w-px bg-[var(--border-color)]" />
                                <span className="flex items-center gap-1.5">
                                    <span className="text-accent">02</span>
                                    Freelance
                                </span>
                                <span aria-hidden="true" className="h-2.5 w-px bg-[var(--border-color)]" />
                                <span className="flex items-center gap-1.5">
                                    <span className="text-accent">03</span>
                                    Remote
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* =========================================================
                        SWISS HAIRLINE-DIVIDED DIRECTORY (PC/Tablet ONLY — Hidden on Mobile!)
                        ========================================================= */}
                    <div className="hidden sm:col-span-12 sm:grid sm:grid-cols-3 sm:divide-x sm:divide-[var(--border-color)]/70 lg:col-span-7">
                        {/* Column: Index */}
                        <div className="flex min-w-0 flex-col gap-4 sm:pr-6 lg:px-8">
                            <div className="flex items-center justify-between border-b border-[var(--border-color)]/70 pb-2.5">
                                <p className="font-mono-code text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--text-muted)]">
                                    Index
                                </p>
                                <span className="font-mono-code text-[9.5px] tabular-nums text-[var(--text-muted)]/70">
                                    0{NAV_LINKS.length}
                                </span>
                            </div>
                            <nav
                                aria-label="Footer Navigation"
                                className="flex flex-col gap-2.5"
                            >
                                {NAV_LINKS.map((item) => (
                                    <Link
                                        key={item.href}
                                        href={item.href}
                                        className="group flex w-full items-center justify-between text-[13.5px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                                    >
                                        <span className="flex items-center gap-2.5">
                                            <span className="font-mono-code text-[9.5px] tabular-nums text-[var(--text-muted)] transition-colors group-hover:text-accent">
                                                {item.code}
                                            </span>
                                            <span>{item.label}</span>
                                        </span>
                                        <span
                                            aria-hidden="true"
                                            className="text-[11px] text-[var(--text-muted)] opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-accent group-hover:opacity-100"
                                        >
                                            →
                                        </span>
                                    </Link>
                                ))}
                            </nav>
                        </div>

                        {/* Column: Shipped Apps (Right-aligned axis arrows!) */}
                        <div className="flex min-w-0 flex-col gap-4 sm:px-6 lg:px-8">
                            <div className="flex items-center justify-between border-b border-[var(--border-color)]/70 pb-2.5">
                                <p className="font-mono-code text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--text-muted)]">
                                    Shipped Apps
                                </p>
                                <span className="font-mono-code text-[9.5px] tabular-nums text-[var(--text-muted)]/70">
                                    0{projects.length}
                                </span>
                            </div>
                            <ul className="flex flex-col gap-2.5">
                                {projects.map((p) => (
                                    <li key={p.id} className="min-w-0">
                                        <a
                                            href={p.liveUrl ?? "/#projects"}
                                            target={p.liveUrl ? "_blank" : undefined}
                                            rel={p.liveUrl ? "noreferrer" : undefined}
                                            className="group flex w-full items-center justify-between gap-2 text-[13.5px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                                        >
                                            <span className="flex min-w-0 items-center gap-2">
                                                <span
                                                    aria-hidden="true"
                                                    className="h-1 w-1 shrink-0 rounded-full transition-transform duration-200 group-hover:scale-150"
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
                                                className="shrink-0 text-[11px] text-[var(--text-muted)] transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent"
                                            >
                                                ↗
                                            </span>
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        {/* Column: Connect Channels (Right-aligned axis arrows!) */}
                        <div className="flex min-w-0 flex-col gap-4 sm:pl-6 lg:pl-8">
                            <div className="flex items-center justify-between border-b border-[var(--border-color)]/70 pb-2.5">
                                <p className="font-mono-code text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--text-muted)]">
                                    Connect
                                </p>
                                <span className="font-mono-code text-[9.5px] tabular-nums text-[var(--text-muted)]/70">
                                    0{contactLinks.length}
                                </span>
                            </div>
                            <ul className="flex flex-col gap-2.5">
                                {contactLinks.map((ch) => {
                                    const external = ch.url.startsWith("http");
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
                                                        ? "noreferrer"
                                                        : undefined
                                                }
                                                className="group flex w-full items-center justify-between gap-2 text-[13.5px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                                            >
                                                <span className="truncate">
                                                    {ch.label}
                                                </span>
                                                <span
                                                    aria-hidden="true"
                                                    className="shrink-0 text-[11px] text-[var(--text-muted)] transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent"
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
                    2. MONUMENTAL INTERACTIVE WORDMARK (Gallery Colophon)
                    ========================================================= */}
                <div
                    onMouseMove={handleWordmarkMove}
                    onMouseEnter={() => setWordmarkHover(true)}
                    onMouseLeave={() => setWordmarkHover(false)}
                    className="relative mt-5 flex select-none flex-col items-center justify-center overflow-hidden border-t border-[var(--border-color)] pt-3.5 sm:mt-10 sm:pt-5 lg:mt-12 lg:pt-6"
                    aria-hidden="true"
                >
                    {/* Registration crosshairs & colophon metadata (PC/Tablet) */}
                    <div className="mb-2.5 hidden w-full items-center justify-between font-mono-code text-[9.5px] uppercase tracking-[0.22em] text-[var(--text-muted)] sm:flex">
                        <span className="flex items-center gap-2">
                            <CrosshairTick />
                            <span>Edition {year} &middot; Dhaka, BD</span>
                        </span>
                        <span className="hidden lg:inline text-[var(--text-muted)]/75">
                            Think Before You Make
                        </span>
                        <span className="flex items-center gap-2">
                            <span>23.81&deg;N &middot; 90.41&deg;E</span>
                            <CrosshairTick />
                        </span>
                    </div>

                    <div className="relative w-full text-center font-poster font-black uppercase leading-[0.86] tracking-[-0.04em]">
                        <span
                            className="footer-wordmark-base block w-full whitespace-nowrap"
                            style={{
                                fontSize: "clamp(2.75rem, 15.2vw, 13.8rem)",
                            }}
                        >
                            JI REDOY
                        </span>
                        <span
                            className="footer-wordmark-glow pointer-events-none absolute inset-0 block w-full whitespace-nowrap"
                            style={{
                                fontSize: "clamp(2.75rem, 15.2vw, 13.8rem)",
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

                    {/* Subtle machined baseline reflection rule on PC */}
                    <div
                        className="mt-2 hidden h-px w-full sm:block"
                        style={{
                            background:
                                "linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--accent) 28%, var(--border-color)) 50%, transparent 100%)",
                        }}
                    />
                </div>

                {/* =========================================================
                    3. PRECISION COLOPHON & SCROLL-PROGRESS TOP BUTTON
                    ========================================================= */}
                <div className="mt-3 flex flex-col gap-2.5 border-t border-[var(--border-color)] pt-3 text-[11px] text-[var(--text-muted)] sm:mt-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:border-t-0 sm:pt-3 sm:text-xs">
                    {/* Copyright — ALL CAPS full name */}
                    <p className="text-center sm:text-left">
                        © {year}{" "}
                        <span className="font-semibold tracking-[0.02em] text-[var(--text-primary)]">
                            {siteConfig.brand.fullName}
                        </span>
                        <span className="hidden sm:inline">
                            . Built with care in Dhaka.
                        </span>
                    </p>

                    {/* Telemetry + Active Theme + Scroll-Progress Back-to-Top */}
                    <div className="flex items-center justify-between gap-2 sm:justify-end sm:gap-3">
                        <div className="flex items-center gap-2 sm:gap-3">
                            <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-color)] bg-[var(--bg-card-solid)]/80 px-2.5 py-0.5 sm:gap-2 sm:px-3 sm:py-1">
                                <VisitCounter variant="hud" />
                                <span className="font-mono-code text-[9px] uppercase tracking-[0.14em] text-[var(--text-muted)] sm:text-[9.5px]">
                                    Views
                                </span>
                            </div>

                            <div className="hidden items-center gap-1.5 rounded-full border border-[var(--border-color)] bg-[var(--bg-card-solid)]/80 px-3 py-1 font-mono-code text-[9.5px] uppercase tracking-[0.12em] text-[var(--text-secondary)] sm:inline-flex">
                                <span
                                    className="h-2 w-2 rounded-full"
                                    style={{
                                        backgroundColor: "var(--accent)",
                                        boxShadow: isLight
                                            ? "none"
                                            : "0 0 8px var(--accent-glow)",
                                    }}
                                />
                                {themeLabel}
                            </div>

                            <span className="hidden font-mono-code text-[10px] tracking-[0.06em] lg:inline">
                                Next.js 16 &middot; React 19 &middot; TS
                            </span>
                        </div>

                        {/* Circular Scroll-Progress Back-to-Top Button */}
                        <button
                            type="button"
                            onClick={scrollToTop}
                            aria-label="Scroll back to top"
                            className="group inline-flex items-center gap-2 rounded-full py-0.5 pl-2.5 pr-0.5 font-mono-code text-[9.5px] font-bold uppercase tracking-[0.16em] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] sm:gap-2.5 sm:py-1 sm:pl-3 sm:pr-1 sm:text-[10px] sm:tracking-[0.18em]"
                        >
                            <span>Top</span>
                            <span
                                className="relative flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-card-solid)] transition-shadow duration-200 group-hover:shadow-[0_0_18px_-6px_var(--accent-glow)] sm:h-9 sm:w-9"
                            >
                                <svg
                                    viewBox="0 0 38 38"
                                    className="absolute inset-0 h-8 w-8 -rotate-90 sm:h-9 sm:w-9"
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
                                    xmlns="http://www.w3.org/2000/svg"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    className="relative h-3 w-3 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:text-accent sm:h-3.5 sm:w-3.5"
                                    aria-hidden="true"
                                >
                                    <line x1="12" y1="19" x2="12" y2="5" />
                                    <polyline points="5 12 12 5 19 12" />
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
