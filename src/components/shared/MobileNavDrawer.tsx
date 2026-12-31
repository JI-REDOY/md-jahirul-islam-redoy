"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useTheme, Color } from "@/context/ThemeContext";
import { DARK_THEME_SWATCHES, LIGHT_THEME_SWATCHES } from "@/lib/theme-registry";
import { usePortfolio } from "./PortfolioProvider";
import { dispatchOpenLiveChat } from "@/lib/chat-types";
import ModeToggle from "./ModeToggle";
import VisitCounter from "./VisitCounter";

interface MobileNavItem {
    code: string;
    label: string;
    hint: string;
    href: string;
    sectionId: string;
}

const ITEMS: (MobileNavItem & { toggleKey?: "projects" | "skills" | "certificates" | "about" | "contact" })[] = [
    { code: "00", label: "Home", hint: "Intro, roles & live status", href: "/#home", sectionId: "home" },
    { code: "01", label: "Works", hint: "Shipped full-stack apps", href: "/#projects", sectionId: "projects", toggleKey: "projects" },
    { code: "02", label: "Skills", hint: "3D globe & tech matrix", href: "/#skills", sectionId: "skills", toggleKey: "skills" },
    { code: "03", label: "Credentials", hint: "Verified archive & degrees", href: "/#certificates", sectionId: "certificates", toggleKey: "certificates" },
    { code: "04", label: "About", hint: "ID pass, bio & history", href: "/#about", sectionId: "about", toggleKey: "about" },
    { code: "05", label: "Live Chat", hint: "Online · chat with Redoy", href: "/#contact", sectionId: "contact", toggleKey: "contact" },
];

const DARK_SWATCHES = DARK_THEME_SWATCHES;
const LIGHT_SWATCHES = LIGHT_THEME_SWATCHES;

function socialIcon(platform: string) {
    switch (platform) {
        case "github":
            return (
                <svg width={15} height={15} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.57.11.78-.25.78-.55v-2.15c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.29 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.8 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.09 0 4.41-2.69 5.39-5.26 5.67.41.36.78 1.06.78 2.14v3.17c0 .3.21.67.79.55A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
                </svg>
            );
        case "linkedin":
            return (
                <svg width={15} height={15} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
                </svg>
            );
        case "whatsapp":
            return (
                <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                </svg>
            );
        case "phone":
            return (
                <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
            );
        default:
            return (
                <svg width={15} height={15} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z" />
                </svg>
            );
    }
}

interface MobileNavDrawerProps {
    open: boolean;
    activeSection: string;
    scrollProgress: number;
    onClose: () => void;
    onNavigate: (sectionId: string) => void;
}

const MobileNavDrawer = ({
    open,
    activeSection,
    scrollProgress,
    onClose,
    onNavigate,
}: MobileNavDrawerProps) => {
    const { aboutData, contactLinks, siteConfig, projects, skills } = usePortfolio();
    const { mode, color, setColor } = useTheme();
    const isLight = mode === "light";
    const logo = isLight
        ? siteConfig.brand.logoLight || "/blackLogo.jpg"
        : siteConfig.brand.logoDark || "/whiteLogo.png";
    const swatches = mode === "dark" ? DARK_SWATCHES : LIGHT_SWATCHES;
    const currentSwatch = swatches.find((s) => s.value === color) ?? swatches[0];
    const emerald = isLight ? "#047857" : "#34D399";

    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (!open) return;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener("keydown", onKey);
        };
    }, [open, onClose]);

    const handleCopyEmail = async () => {
        try {
            await navigator.clipboard.writeText(aboutData.email);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        } catch {
            // ignore
        }
    };

    const quickSocials = contactLinks.filter((c) => c.platform !== "email");
    const pct = Math.round(scrollProgress);

    return (
        <div
            className={`fixed inset-0 z-[160] lg:hidden ${
                open ? "pointer-events-auto" : "pointer-events-none"
            }`}
            aria-hidden={!open}
        >
            {/* Blurred Scrim Backdrop (tap anywhere outside to close) */}
            <div
                onClick={onClose}
                className={`absolute inset-0 transition-opacity duration-300 ${
                    open ? "opacity-100" : "opacity-0"
                }`}
                style={{
                    backgroundColor: isLight
                        ? "rgba(17, 17, 19, 0.32)"
                        : "rgba(0, 0, 0, 0.62)",
                    backdropFilter: "blur(8px)",
                    WebkitBackdropFilter: "blur(8px)",
                }}
            />

            {/* Right-Edge Tactile Slide-Over Sheet */}
            <aside
                role="dialog"
                aria-modal="true"
                aria-label="Mobile navigation menu"
                className={`skills-bp-grid absolute right-0 top-0 flex h-[100dvh] w-[min(88vw,356px)] flex-col border-l border-[var(--border-hover)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    open ? "translate-x-0" : "translate-x-full"
                }`}
                style={{
                    backgroundColor: isLight
                        ? "var(--bg-primary)"
                        : "color-mix(in srgb, var(--bg-primary) 94%, #000000)",
                    boxShadow: isLight
                        ? "-24px 0 60px -24px rgba(17, 17, 19, 0.25)"
                        : "-28px 0 70px -22px rgba(0, 0, 0, 0.9)",
                }}
            >
                {/* Top Accent Hairline Beam */}
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px]"
                    style={{
                        background:
                            "linear-gradient(90deg, transparent 0%, var(--accent) 50%, transparent 100%)",
                        opacity: 0.8,
                    }}
                />

                {/* 1. Drawer Header */}
                <div className="relative flex shrink-0 items-center justify-between border-b border-[var(--border-color)] px-5 pb-3.5 pt-4">
                    <div className="flex items-center gap-2.5">
                        <Image
                            key={mode}
                            src={logo}
                            alt="MD JAHIRUL ISLAM REDOY"
                            width={24}
                            height={24}
                            className="brand-logo-raw h-[24px] w-[24px] object-contain"
                        />
                        <div className="flex flex-col">
                            <span className="font-heading text-[14px] font-extrabold uppercase leading-none tracking-[0.08em] text-[var(--text-primary)]">
                                JI <span className="text-accent">REDOY</span>
                            </span>
                            <span className="mt-1 flex items-center gap-1.5 font-mono-code text-[8px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
                                <span
                                    className="h-1.5 w-1.5 rounded-full"
                                    style={{ backgroundColor: emerald }}
                                />
                                Open &middot; Dhaka
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <ModeToggle variant="hud" />
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close navigation menu"
                            className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-hover)] bg-[var(--bg-card-solid)] text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-accent"
                        >
                            <svg
                                width={15}
                                height={15}
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <line x1="18" y1="6" x2="6" y2="18" />
                                <line x1="6" y1="6" x2="18" y2="18" />
                            </svg>
                        </button>
                    </div>

                    {/* Reading progress line along header bottom */}
                    <span
                        aria-hidden="true"
                        className="pointer-events-none absolute bottom-[-1px] left-0 h-[1.5px]"
                        style={{
                            width: `${scrollProgress}%`,
                            backgroundColor: "var(--accent)",
                            boxShadow: isLight ? "none" : "0 0 10px var(--accent-glow)",
                        }}
                    />
                </div>

                {/* 2. Scrollable Navigation + 1-Tap Controls */}
                <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 py-4">
                    {/* Primary Indexed Sections */}
                    <div className="flex flex-col gap-1.5">
                        <div className="mb-1 flex items-center justify-between font-mono-code text-[9px] font-bold uppercase tracking-[0.22em] text-[var(--text-muted)]">
                            <span>Navigate</span>
                            <span className="tabular-nums text-accent">{pct}% read</span>
                        </div>

                        <nav aria-label="Mobile menu sections" className="flex flex-col gap-1.5">
                            {ITEMS.filter(
                                (item) =>
                                    item.sectionId === "contact" ||
                                    !item.toggleKey ||
                                    (siteConfig.sections ? siteConfig.sections[item.toggleKey] : true)
                            ).map((item) => {
                                const isActive = activeSection === item.sectionId;
                                const isLiveChatOpen = siteConfig.sections?.liveChat !== false;
                                const dynamicHint =
                                    item.sectionId === "projects"
                                        ? `${projects.length}+ shipped full-stack apps`
                                        : item.sectionId === "skills"
                                          ? `3D globe & ${skills.length}+ technologies`
                                          : item.sectionId === "contact" && !isLiveChatOpen
                                            ? "Closed right now · leave a message"
                                            : item.hint;
                                if (item.sectionId === "contact") {
                                    return (
                                        <button
                                            key={item.sectionId}
                                            type="button"
                                            onClick={() => {
                                                onClose();
                                                dispatchOpenLiveChat();
                                            }}
                                            className="group relative flex w-full items-center gap-3 overflow-hidden rounded-2xl border px-3.5 py-2.5 text-left transition-all active:scale-[0.98]"
                                            style={{
                                                borderColor:
                                                    "color-mix(in srgb, var(--accent) 42%, var(--border-hover))",
                                                backgroundColor: "var(--accent-soft)",
                                            }}
                                        >
                                            <span
                                                className="font-mono-code text-[10px] font-bold tabular-nums"
                                                style={{ color: "var(--accent)" }}
                                            >
                                                {item.code}
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-2">
                                                    <p className="font-heading text-[14px] font-bold uppercase leading-tight tracking-[0.06em] text-[var(--text-primary)]">
                                                        {item.label}
                                                    </p>
                                                    <span
                                                        className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 font-mono-code text-[8px] font-bold uppercase tracking-[0.1em] ${
                                                            isLiveChatOpen
                                                                ? "bg-emerald-500/15"
                                                                : "bg-[var(--text-primary)]/10 text-[var(--text-muted)]"
                                                        }`}
                                                        style={isLiveChatOpen ? { color: emerald } : undefined}
                                                    >
                                                        {isLiveChatOpen ? "Open" : "Closed"}
                                                    </span>
                                                </div>
                                                <p className="mt-0.5 truncate text-[10.5px] text-[var(--text-secondary)]">
                                                    {dynamicHint}
                                                </p>
                                            </div>
                                            <svg
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="2.1"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                className="h-4 w-4 shrink-0 text-accent"
                                                aria-hidden="true"
                                            >
                                                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                                            </svg>
                                        </button>
                                    );
                                }
                                return (
                                    <Link
                                        key={item.sectionId}
                                        href={item.href}
                                        onClick={() => onNavigate(item.sectionId)}
                                        className="group relative flex items-center gap-3 overflow-hidden rounded-2xl border px-3.5 py-2.5 transition-all active:scale-[0.98]"
                                        style={{
                                            borderColor: isActive
                                                ? "color-mix(in srgb, var(--accent) 46%, var(--border-hover))"
                                                : "var(--border-color)",
                                            backgroundColor: isActive
                                                ? "var(--accent-soft)"
                                                : isLight
                                                  ? "rgba(255,255,255,0.6)"
                                                  : "rgba(255,255,255,0.02)",
                                        }}
                                    >
                                        {isActive && (
                                            <span
                                                aria-hidden="true"
                                                className="absolute bottom-2.5 left-0 top-2.5 w-[2.5px] rounded-r-full bg-[var(--accent)]"
                                            />
                                        )}

                                        <span
                                            className="font-mono-code text-[10px] font-bold tabular-nums"
                                            style={{
                                                color: isActive
                                                    ? "var(--accent)"
                                                    : "var(--text-muted)",
                                            }}
                                        >
                                            {item.code}
                                        </span>

                                        <div className="min-w-0 flex-1">
                                            <p
                                                className={`font-heading text-[14px] font-bold uppercase leading-tight tracking-[0.06em] ${
                                                    isActive
                                                        ? "text-[var(--text-primary)]"
                                                        : "text-[var(--text-primary)]/90"
                                                }`}
                                            >
                                                {item.label}
                                            </p>
                                            <p className="mt-0.5 truncate text-[10.5px] text-[var(--text-muted)]">
                                                {dynamicHint}
                                            </p>
                                        </div>

                                        <span
                                            aria-hidden="true"
                                            className="text-xs transition-transform group-hover:translate-x-0.5"
                                            style={{
                                                color: isActive
                                                    ? "var(--accent)"
                                                    : "var(--text-muted)",
                                            }}
                                        >
                                            {isActive ? "●" : "→"}
                                        </span>
                                    </Link>
                                );
                            })}
                        </nav>
                    </div>

                    {/* Direct 1-Tap Color Edition Swatch Picker (replaces 3-tap dropdown!) */}
                    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card-solid)]/80 p-3.5">
                        <div className="mb-2.5 flex items-center justify-between gap-2 font-mono-code text-[9px] uppercase tracking-[0.2em]">
                            <span className="font-bold text-[var(--text-muted)]">
                                Color Edition
                            </span>
                            <span className="truncate font-semibold text-accent">
                                {currentSwatch.label}
                            </span>
                        </div>

                        <div
                            role="group"
                            aria-label="Choose color edition"
                            className={`grid gap-2 ${
                                swatches.length === 5 ? "grid-cols-5" : "grid-cols-4"
                            }`}
                        >
                            {swatches.map((sw) => {
                                const isActive = color === sw.value;
                                return (
                                    <button
                                        key={sw.value}
                                        type="button"
                                        onClick={() => setColor(sw.value as Color)}
                                        aria-label={`Switch to ${sw.label} theme`}
                                        aria-pressed={isActive}
                                        className="flex flex-col items-center gap-1.5 rounded-xl py-1.5 transition-colors active:scale-95"
                                        style={{
                                            backgroundColor: isActive
                                                ? "var(--accent-soft)"
                                                : "transparent",
                                        }}
                                    >
                                        <span
                                            className="h-6 w-6 rounded-full border border-white/25 transition-transform"
                                            style={{
                                                background: `linear-gradient(135deg, ${sw.color}, ${sw.color2})`,
                                                transform: isActive ? "scale(1.1)" : "scale(1)",
                                                boxShadow: isActive
                                                    ? `0 0 0 2px var(--bg-card-solid), 0 0 0 3.5px ${sw.color}, 0 0 12px ${sw.color}`
                                                    : "0 2px 6px rgba(0,0,0,0.35)",
                                            }}
                                        />
                                        <span
                                            className="font-mono-code text-[7.5px] font-semibold uppercase tracking-[0.04em]"
                                            style={{
                                                color: isActive
                                                    ? "var(--text-primary)"
                                                    : "var(--text-muted)",
                                            }}
                                        >
                                            {sw.short}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* 2-Up Efficiency Actions: Resume + Copy Email */}
                    <div className="grid grid-cols-2 gap-2.5">
                        {aboutData.resumeUrl && (
                            <a
                                href="/api/document/resume"
                                download="Jahirul_Islam_Redoy_Resume.pdf"
                                onClick={onClose}
                                className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hover)] bg-[var(--bg-card-solid)] px-3 font-mono-code text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-accent active:scale-[0.98]"
                            >
                                <span>Resume</span>
                                <span aria-hidden="true">↗</span>
                            </a>
                        )}
                        <button
                            type="button"
                            onClick={handleCopyEmail}
                            className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hover)] bg-[var(--bg-card-solid)] px-3 font-mono-code text-[10px] font-bold uppercase tracking-[0.12em] transition-colors hover:border-[var(--accent)] active:scale-[0.98]"
                            style={{
                                color: copied ? emerald : "var(--text-primary)",
                                borderColor: copied ? `${emerald}66` : undefined,
                            }}
                        >
                            <span>{copied ? "Copied ✓" : "Copy Email"}</span>
                        </button>
                    </div>
                </div>

                {/* 3. Thumb-Zone Pinned Dock: Socials + Views + Luminous HIRE CTA */}
                <div
                    className="flex shrink-0 flex-col gap-3 border-t border-[var(--border-color)] px-5 pt-3.5"
                    style={{
                        paddingBottom: "max(1rem, env(safe-area-inset-bottom))",
                        backgroundColor: isLight
                            ? "rgba(255,255,255,0.72)"
                            : "rgba(0,0,0,0.28)",
                    }}
                >
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                            {quickSocials.map((ch) => {
                                const external = ch.url.startsWith("http");
                                return (
                                    <a
                                        key={ch.id}
                                        href={ch.url}
                                        target={external ? "_blank" : undefined}
                                        rel={external ? "noreferrer" : undefined}
                                        aria-label={ch.label}
                                        title={ch.label}
                                        className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-color)] bg-[var(--bg-card-solid)] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-accent"
                                    >
                                        {socialIcon(ch.platform)}
                                    </a>
                                );
                            })}
                        </div>
                        <div className="flex h-9 items-center rounded-full border border-[var(--border-color)] bg-[var(--bg-card-solid)] px-2.5">
                            <VisitCounter variant="hud" />
                        </div>
                    </div>

                    <a
                        href={`mailto:${aboutData.email}?subject=${encodeURIComponent("Hiring Inquiry — Full Stack Developer")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={onClose}
                        className="flex h-11 items-center justify-center gap-2 rounded-full font-heading text-xs font-extrabold uppercase tracking-[0.16em] transition-transform active:scale-[0.98]"
                        style={{
                            backgroundColor: "var(--accent)",
                            color: "var(--accent-fg)",
                            boxShadow: isLight
                                ? "0 10px 24px -10px var(--accent-glow)"
                                : "0 0 26px -8px var(--accent-glow)",
                        }}
                    >
                        <span>Hire Me</span>
                        <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                        >
                            <path d="M7 17 17 7" />
                            <path d="M7 7h10v10" />
                        </svg>
                    </a>
                </div>
            </aside>
        </div>
    );
};

export default MobileNavDrawer;
