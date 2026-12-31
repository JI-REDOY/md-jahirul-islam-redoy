"use client";

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { useTheme, DarkColor, LightColor } from "@/context/ThemeContext";
import ModeToggle from "./ModeToggle";
import MobileNavDrawer from "./MobileNavDrawer";
import VisitCounter from "./VisitCounter";
import { usePortfolio } from "./PortfolioProvider";
import LiveClock from "@/components/home/LiveClock";

const ALL_NAV_LINKS = [
    { label: "Home", href: "/#home", sectionId: "home" },
    { label: "Works", href: "/#projects", sectionId: "projects", toggleKey: "projects" as const },
    { label: "Skills", href: "/#skills", sectionId: "skills", toggleKey: "skills" as const },
    { label: "Credentials", href: "/#certificates", sectionId: "certificates", toggleKey: "certificates" as const },
    { label: "About", href: "/#about", sectionId: "about", toggleKey: "about" as const },
    { label: "Contact", href: "/#contact", sectionId: "contact", toggleKey: "contact" as const },
];

const darkSwatches: { value: DarkColor; label: string; color: string; color2?: string }[] = [
    { value: "burgundy", label: "iPhone Burgundy", color: "#D9526F" },
    { value: "matcha", label: "Matcha Cream", color: "#9DC47E", color2: "#F2EAD7" },
    { value: "sky", label: "Sky Blue", color: "#38BDF8" },
    { value: "yellow", label: "Solar Yellow", color: "#FACC15" },
    { value: "purple", label: "Royal Amethyst", color: "#A855F7" },
    { value: "titanium", label: "Titanium Noir", color: "#F4F4F5" },
    { value: "lime", label: "Neon Lime", color: "#C8F528" },
    { value: "emerald", label: "Racing Emerald", color: "#2DD49A" },
    { value: "copper", label: "Anodized Copper", color: "#E07B47" },
];

const lightSwatches: { value: LightColor; label: string; color: string; color2?: string }[] = [
    { value: "burgundy", label: "iPhone Burgundy", color: "#4D1821" },
    { value: "matcha", label: "Matcha Cream", color: "#4F7539", color2: "#F2EAD7" },
    { value: "sky", label: "Sky Blue", color: "#0284C7" },
    { value: "yellow", label: "Solar Gold", color: "#CA8A04" },
    { value: "purple", label: "Royal Amethyst", color: "#6D28D9" },
    { value: "obsidian", label: "Gallery Ink", color: "#111113" },
    { value: "emerald", label: "Botanical Pine", color: "#065F46" },
    { value: "copper", label: "Burnt Sienna", color: "#9A3412" },
];

const degreeMarks = [
    { pct: 0, label: "000°" },
    { pct: 25, label: "090°" },
    { pct: 50, label: "180°" },
    { pct: 75, label: "270°" },
    { pct: 100, label: "360°" },
];

interface Waypoint {
    sectionId: string;
    label: string;
    pct: number;
}

const Navbar = () => {
    const [menuOpen, setMenuOpen] = useState(false);
    const [activeSection, setActiveSection] = useState("home");
    const [hoveredSection, setHoveredSection] = useState<string | null>(null);
    const [scrollProgress, setScrollProgress] = useState(0);
    const [scrolled, setScrolled] = useState(false);
    const [waypoints, setWaypoints] = useState<Waypoint[]>([]);
    const [indicator, setIndicator] = useState<{
        left: number;
        width: number;
        visible: boolean;
        animated: boolean;
    }>({ left: 0, width: 0, visible: false, animated: false });

    const isClickScrolling = useRef(false);
    const navTrackRef = useRef<HTMLDivElement>(null);
    const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
    const indicatorInitialized = useRef(false);

    const { siteConfig } = usePortfolio();
    const navLinks = useMemo(() => {
        const s = siteConfig.sections;
        return ALL_NAV_LINKS.filter((l) => !l.toggleKey || (s ? s[l.toggleKey] : true));
    }, [siteConfig.sections]);
    const showLiveClock = siteConfig.sections ? siteConfig.sections.liveClock : true;
    const { mode, color, setColor } = useTheme();
    const logo =
        mode === "dark"
            ? siteConfig.brand.logoDark || "/whiteLogo.png"
            : siteConfig.brand.logoLight || "/blackLogo.jpg";
    const activeSwatches = mode === "dark" ? darkSwatches : lightSwatches;

    const targetNavKey = hoveredSection ?? activeSection;

    const measureIndicator = useCallback((sectionKey: string) => {
        const track = navTrackRef.current;
        const link = linkRefs.current[sectionKey];
        if (!track || !link) return;

        const left = link.offsetLeft;
        const width = link.offsetWidth;

        if (!indicatorInitialized.current) {
            indicatorInitialized.current = true;
            setIndicator({ left, width, visible: true, animated: false });
            requestAnimationFrame(() => {
                setIndicator((prev) => ({ ...prev, animated: true }));
            });
        } else {
            setIndicator({ left, width, visible: true, animated: true });
        }
    }, []);

    useEffect(() => {
        measureIndicator(targetNavKey);
    }, [targetNavKey, measureIndicator]);

    useEffect(() => {
        const track = navTrackRef.current;
        const handleResize = () => measureIndicator(hoveredSection ?? activeSection);

        window.addEventListener("resize", handleResize);
        document.fonts?.ready?.then(() => handleResize());

        let observer: ResizeObserver | undefined;
        if (track && typeof ResizeObserver !== "undefined") {
            observer = new ResizeObserver(() => handleResize());
            observer.observe(track);
        }

        return () => {
            window.removeEventListener("resize", handleResize);
            observer?.disconnect();
        };
    }, [activeSection, hoveredSection, measureIndicator]);

    useEffect(() => {
        const computeWaypoints = () => {
            const docHeight =
                document.documentElement.scrollHeight - window.innerHeight;
            if (docHeight <= 0) {
                setWaypoints([]);
                return;
            }
            const next: Waypoint[] = navLinks
                .map((link) => {
                    const el = document.getElementById(link.sectionId);
                    if (!el) return null;
                    const rawPct =
                        link.sectionId === "home"
                            ? 0
                            : link.sectionId === "contact"
                              ? 100
                              : (Math.max(0, el.offsetTop - 90) / docHeight) * 100;
                    return {
                        sectionId: link.sectionId,
                        label: link.label,
                        pct: Math.min(100, Math.max(0, rawPct)),
                    };
                })
                .filter((item): item is Waypoint => item !== null);
            setWaypoints(next);
        };

        const handleScroll = () => {
            const scrollTop = window.scrollY;
            const docHeight =
                document.documentElement.scrollHeight - window.innerHeight;
            const pct =
                docHeight > 0
                    ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100))
                    : 0;

            setScrollProgress(pct);
            setScrolled(scrollTop > 20);

            if (isClickScrolling.current) return;

            const sections = navLinks
                .map((link) => document.getElementById(link.sectionId))
                .filter((el): el is HTMLElement => el !== null);

            if (sections.length === 0) return;

            const scrollPosition = scrollTop + 160;
            const isAtBottom =
                window.innerHeight + scrollTop >=
                document.documentElement.scrollHeight - 100;

            if (isAtBottom) {
                setActiveSection("contact");
                return;
            }

            let currentSection = "home";
            let closestDistance = Infinity;

            sections.forEach((section) => {
                const sectionTop = section.offsetTop;
                const distance = Math.abs(scrollPosition - sectionTop);
                if (sectionTop <= scrollPosition && distance < closestDistance) {
                    closestDistance = distance;
                    currentSection = section.id;
                }
            });

            setActiveSection(currentSection);
        };

        const clearHover = () => setHoveredSection(null);

        computeWaypoints();
        handleScroll();

        window.addEventListener("scroll", handleScroll, { passive: true });
        window.addEventListener("scroll", clearHover, { passive: true });
        window.addEventListener("resize", computeWaypoints);
        window.addEventListener("blur", clearHover);
        document.addEventListener("mouseleave", clearHover);
        const timer = setTimeout(computeWaypoints, 500);

        return () => {
            window.removeEventListener("scroll", handleScroll);
            window.removeEventListener("scroll", clearHover);
            window.removeEventListener("resize", computeWaypoints);
            window.removeEventListener("blur", clearHover);
            document.removeEventListener("mouseleave", clearHover);
            clearTimeout(timer);
        };
    }, [navLinks]);

    const handleLinkClick = (sectionId: string) => {
        setActiveSection(sectionId);
        setMenuOpen(false);
        isClickScrolling.current = true;
        setTimeout(() => {
            isClickScrolling.current = false;
        }, 800);
    };

    const pctRounded = Math.round(scrollProgress);
    const degRounded = Math.round((scrollProgress / 100) * 360);
    const activeLabel = (
        navLinks.find((l) => l.sectionId === activeSection)?.label || "Home"
    ).toUpperCase();

    return (
        <>
        <header className="fixed left-0 right-0 top-0 z-[100] w-full">
            {/* UPPER ZENITH TELEMETRY BAR */}
            <nav
                aria-label="Primary Navigation"
                className={`relative z-20 w-full border-b transition-all duration-300 ${
                    scrolled
                        ? "border-[var(--border-color)] bg-[var(--bg-glass)] shadow-[0_12px_36px_-20px_rgba(0,0,0,0.55)] backdrop-blur-xl"
                        : "border-[var(--border-color)]/70 bg-[var(--bg-primary)]/85 backdrop-blur-md"
                }`}
            >
                <div className="container-studio flex h-[50px] items-center justify-between gap-3 lg:grid lg:h-[54px] lg:grid-cols-[1fr_auto_1fr]">
                    {/* LEFT: Bold Brand Lockup (Logo + JI REDOY) + Subtle Status */}
                    <div className="flex items-center gap-3 lg:justify-self-start">
                        <Link
                            href="/"
                            title="MD JAHIRUL ISLAM REDOY — Full Stack Developer"
                            aria-label="MD JAHIRUL ISLAM REDOY Home"
                            className="group flex items-center gap-2.5"
                            onClick={() => handleLinkClick("home")}
                            data-navbar-logo
                        >
                            <Image
                                key={mode}
                                src={logo}
                                alt="MD JAHIRUL ISLAM REDOY Logo"
                                width={28}
                                height={28}
                                priority
                                data-navbar-logo-img
                                className="brand-logo-raw animate-logo-fade h-[25px] w-[25px] object-contain transition-transform duration-300 group-hover:scale-105 sm:h-[28px] sm:w-[28px]"
                            />
                            <span className="flex items-center gap-[5px] font-heading text-[18px] font-bold uppercase leading-none tracking-[0.04em] sm:text-[21px]">
                                <span className="text-[var(--text-primary)]">JI</span>
                                <span className="text-accent">REDOY</span>
                            </span>
                        </Link>
                    </div>

                    {/* CENTER: Clean Unnumbered Links with GPU-Smooth Sliding Spotlight Slice */}
                    <div
                        ref={navTrackRef}
                        onMouseLeave={() => setHoveredSection(null)}
                        className="relative hidden h-full items-stretch gap-1 lg:flex lg:justify-self-center xl:gap-2"
                    >
                        {/* Single Smooth Gliding Active/Hover Spotlight Slice */}
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute bottom-0 left-0 top-0 will-change-transform"
                            style={{
                                opacity: indicator.visible ? 1 : 0,
                                width: `${indicator.width}px`,
                                transform: `translate3d(${indicator.left}px, 0, 0)`,
                                transition: indicator.animated
                                    ? "transform 460ms cubic-bezier(0.22, 1, 0.36, 1), width 460ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease"
                                    : "none",
                                background:
                                    "radial-gradient(ellipse 92% 96% at 50% 0%, var(--accent-soft) 0%, transparent 82%)",
                            }}
                        >
                            {/* Top Glowing Prism Bar */}
                            <span
                                className="absolute left-2.5 right-2.5 top-0 h-[2px]"
                                style={{
                                    background:
                                        "linear-gradient(90deg, transparent, var(--accent-hover), var(--accent), var(--accent-hover), transparent)",
                                    boxShadow: "0 0 12px var(--accent-glow)",
                                }}
                            />
                            {/* Centered Micro-LED Dot */}
                            <span className="absolute left-1/2 top-[6px] h-[4px] w-[4px] -translate-x-1/2 rounded-full bg-[var(--accent)] shadow-[0_0_8px_var(--accent)]" />
                        </div>

                        {navLinks.map((link) => {
                            const isActive = activeSection === link.sectionId;
                            const isHighlighted = targetNavKey === link.sectionId;
                            return (
                                <Link
                                    key={link.href}
                                    href={link.href}
                                    ref={(el) => {
                                        linkRefs.current[link.sectionId] = el;
                                    }}
                                    onMouseEnter={() => setHoveredSection(link.sectionId)}
                                    onFocus={() => setHoveredSection(link.sectionId)}
                                    onBlur={() => setHoveredSection(null)}
                                    onClick={() => handleLinkClick(link.sectionId)}
                                    className={`relative z-10 flex items-center px-4 font-heading text-[11.5px] uppercase tracking-[0.14em] transition-colors duration-300 ${
                                        isHighlighted
                                            ? "font-bold text-[var(--text-primary)]"
                                            : isActive
                                              ? "font-semibold text-[var(--text-primary)]"
                                              : "font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                    }`}
                                >
                                    <span>{link.label}</span>
                                </Link>
                            );
                        })}
                    </div>

                    {/* RIGHT: Grouped Control Pod + Luminous HIRE CTA */}
                    <div className="flex items-center gap-2 sm:gap-2.5 lg:justify-self-end">
                        {/* Desktop Unified Glass Pod */}
                        <div className="hidden h-9 items-center gap-2.5 rounded-full border border-[var(--border-color)] bg-[var(--bg-card)]/85 pl-3 pr-1 backdrop-blur-md lg:flex">
                            <VisitCounter variant="hud" />
                            <span
                                aria-hidden="true"
                                className="h-4 w-px bg-[var(--border-color)]"
                            />
                            <div
                                className="flex items-center gap-[7px]"
                                role="group"
                                aria-label="Color edition selector"
                            >
                                {activeSwatches.map((sw) => {
                                    const isActive = color === sw.value;
                                    return (
                                        <button
                                            key={sw.value}
                                            type="button"
                                            onClick={() => setColor(sw.value)}
                                            title={sw.label}
                                            aria-label={`Switch to ${sw.label} theme`}
                                            aria-pressed={isActive}
                                            className={`h-[9px] w-[9px] rounded-full transition-transform duration-200 hover:scale-125 ${
                                                isActive
                                                    ? "scale-105 opacity-100"
                                                    : "opacity-70 hover:opacity-100"
                                            }`}
                                            style={{
                                                background: sw.color2
                                                    ? `linear-gradient(135deg, ${sw.color} 50%, ${sw.color2} 50%)`
                                                    : sw.color,
                                                boxShadow: isActive
                                                    ? `0 0 0 2px var(--bg-card-solid), 0 0 0 3.2px ${sw.color}, 0 0 9px ${sw.color}`
                                                    : "none",
                                            }}
                                        />
                                    );
                                })}
                            </div>
                            <span
                                aria-hidden="true"
                                className="h-4 w-px bg-[var(--border-color)]"
                            />
                            <ModeToggle variant="hud" />
                        </div>

                        {/* Luminous HIRE CTA (Desktop) */}
                        <Link
                            href="/#contact"
                            onClick={() => handleLinkClick("contact")}
                            className="hidden h-9 items-center gap-1 rounded-full px-4 font-heading text-[11px] font-bold uppercase tracking-[0.12em] transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98] lg:inline-flex"
                            style={{
                                backgroundColor: "var(--accent)",
                                color: "var(--accent-fg)",
                                boxShadow:
                                    mode === "dark"
                                        ? "0 1px 0 rgba(255,255,255,0.28) inset, 0 0 20px -8px var(--accent-glow)"
                                        : "0 6px 18px -6px var(--accent-glow)",
                            }}
                        >
                            <span>Hire</span>
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.6"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className="h-3 w-3"
                                aria-hidden="true"
                            >
                                <path d="M7 17 17 7" />
                                <path d="M7 7h10v10" />
                            </svg>
                        </Link>

                        {/* Mobile Controls */}
                        <div className="flex items-center gap-2 lg:hidden">
                            <div className="flex h-8 items-center rounded-full border border-[var(--border-color)] bg-[var(--bg-card)]/85 px-2.5">
                                <VisitCounter variant="hud" />
                            </div>
                            <ModeToggle variant="hud" />
                            <button
                                type="button"
                                onClick={() => setMenuOpen(!menuOpen)}
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-color)] bg-[var(--bg-card)]/85 text-[var(--text-primary)] transition-colors hover:border-[var(--accent)]"
                                aria-label="Toggle navigation menu"
                                aria-expanded={menuOpen}
                            >
                                {menuOpen ? (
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
                                        <line x1="18" y1="6" x2="6" y2="18" />
                                        <line x1="6" y1="6" x2="18" y2="18" />
                                    </svg>
                                ) : (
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
                                        <line x1="3" y1="7" x2="21" y2="7" />
                                        <line x1="3" y1="12" x2="21" y2="12" />
                                        <line x1="3" y1="17" x2="21" y2="17" />
                                    </svg>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </nav>

            {/* LOWER ZENITH COMPASS RULER + LASER NEEDLE + FROSTED LENS */}
            <div
                className="relative z-10 h-[28px] w-full bg-[var(--bg-primary)]/85 backdrop-blur-sm sm:h-[30px]"
                aria-label="Scroll compass telemetry"
            >
                <div className="container-studio relative h-full">
                    {/* Variable-height Vernier tick scale */}
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute left-0 right-0 top-0 h-[10px] border-t border-[var(--border-color)]/80"
                        style={{
                            backgroundImage:
                                "repeating-linear-gradient(90deg, var(--accent) 0px, var(--accent) 1px, transparent 1px, transparent 10%), repeating-linear-gradient(90deg, var(--text-muted) 0px, var(--text-muted) 1px, transparent 1px, transparent 2%)",
                            backgroundSize: "100% 8px, 100% 4px",
                            backgroundRepeat: "no-repeat",
                            opacity: 0.28,
                        }}
                    />

                    {/* Active glowing progress beam */}
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute left-0 top-0 h-[2px]"
                        style={{
                            width: `${scrollProgress}%`,
                            transition: "width 280ms cubic-bezier(0.22, 1, 0.36, 1)",
                            background:
                                "linear-gradient(90deg, var(--accent-soft), var(--accent), var(--accent-2))",
                            boxShadow: "0 0 12px var(--accent-glow)",
                        }}
                    />

                    {/* Clickable Section Waypoint Diamonds (Desktop) */}
                    {waypoints.map((wp) => {
                        const isPassed = scrollProgress >= wp.pct - 0.5;
                        return (
                            <a
                                key={wp.sectionId}
                                href={`/#${wp.sectionId}`}
                                onClick={() => handleLinkClick(wp.sectionId)}
                                title={`Jump to ${wp.label}`}
                                aria-label={`Jump to ${wp.label}`}
                                className={`hidden h-[6px] w-[6px] rotate-45 border transition-all duration-200 hover:scale-150 lg:block ${
                                    isPassed
                                        ? "border-[var(--text-primary)] bg-[var(--accent)] shadow-[0_0_8px_var(--accent)]"
                                        : "border-[var(--border-hover)] bg-[var(--bg-card-solid)] hover:border-[var(--accent)]"
                                }`}
                                style={{
                                    position: "absolute",
                                    top: "-2px",
                                    left: `clamp(3px, ${wp.pct}%, calc(100% - 3px))`,
                                    transform: "translateX(-50%) rotate(45deg)",
                                }}
                            />
                        );
                    })}

                    {/* Degree micro-markers (hidden when frosted lens overlaps) */}
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-5 bottom-[4px] hidden h-[11px] font-mono-code text-[8px] font-medium tracking-[0.12em] text-[var(--text-muted)]/60 sm:inset-x-8 sm:block xl:inset-x-10 2xl:inset-x-12"
                    >
                        {degreeMarks.map((mark) => {
                            const hiddenNearLens = Math.abs(scrollProgress - mark.pct) < 11;
                            return (
                                <span
                                    key={mark.label}
                                    className={`absolute bottom-0 transition-opacity duration-200 ${
                                        hiddenNearLens ? "opacity-0" : "opacity-100"
                                    }`}
                                    style={
                                        mark.pct === 0
                                            ? { left: 0 }
                                            : mark.pct === 100
                                              ? { right: 0 }
                                              : {
                                                    left: `${mark.pct}%`,
                                                    transform: "translateX(-50%)",
                                                }
                                    }
                                >
                                    {mark.label}
                                </span>
                            );
                        })}
                    </div>

                    {/* Laser dot + vertical hairline needle tracking scroll % */}
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute top-[-2px] flex flex-col items-center"
                        style={{
                            left: `clamp(3px, ${scrollProgress}%, calc(100% - 3px))`,
                            transform: "translateX(-50%)",
                            transition: "left 280ms cubic-bezier(0.22, 1, 0.36, 1)",
                        }}
                    >
                        <span
                            className="h-[5px] w-[5px] rounded-full bg-[var(--text-primary)]"
                            style={{
                                boxShadow:
                                    "0 0 0 2.5px var(--accent-soft), 0 0 8px var(--accent)",
                            }}
                        />
                        <span
                            className="h-[7px] w-[1.5px] sm:h-[8px]"
                            style={{
                                background:
                                    "linear-gradient(180deg, var(--text-primary), var(--accent))",
                                boxShadow: "0 0 8px var(--accent)",
                            }}
                        />
                    </div>

                    {/* Frosted Glass Telemetry Readout Lens — safely contained inside ruler on ALL viewports */}
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute bottom-[3px] flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--accent)]/45 bg-[var(--bg-card-solid)]/95 px-2.5 py-[2px] font-mono-code text-[8px] font-bold tracking-[0.12em] text-[var(--text-primary)] backdrop-blur-md [--lens-pad:58px] sm:bottom-[4px] sm:[--lens-pad:92px]"
                        style={{
                            left: `clamp(var(--lens-pad), ${scrollProgress}%, calc(100% - var(--lens-pad)))`,
                            transform: "translateX(-50%)",
                            transition: "left 280ms cubic-bezier(0.22, 1, 0.36, 1)",
                            boxShadow:
                                "0 1px 0 rgba(255,255,255,0.14) inset, 0 0 14px -4px var(--accent-glow)",
                        }}
                    >
                        <span className="tabular-nums text-accent">{pctRounded}%</span>
                        <span className="opacity-35">|</span>
                        <span className="hidden tabular-nums sm:inline">
                            {String(degRounded).padStart(3, "0")}°
                        </span>
                        <span className="hidden opacity-35 sm:inline">|</span>
                        <span>{activeLabel}</span>
                    </div>
                </div>
            </div>

            {/* FIXED EDITORIAL STATUS + LIVE CHRONOMETER SUB-BAR (stays pinned while page scrolls under it) */}
            <div className="w-full border-b border-[var(--border-color)] bg-[var(--bg-primary)]/90 backdrop-blur-md">
                <div className="container-studio grid grid-cols-[1fr_auto] items-center gap-2 py-2 text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--text-secondary)] sm:gap-4 sm:py-2.5 sm:text-[11px] sm:tracking-[0.16em] md:grid-cols-[1fr_auto_1fr]">
                    <div className="flex min-w-0 items-center gap-2 justify-self-start">
                        <span className="relative flex h-2 w-2 shrink-0">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                        </span>
                        <span className="truncate font-semibold text-[var(--text-primary)]">
                            <span className="sm:hidden">Open to Work</span>
                            <span className="hidden sm:inline">Open to Full-Time &amp; Freelance</span>
                        </span>
                    </div>

                    <div className="hidden justify-self-center md:flex">
                        {showLiveClock && <LiveClock />}
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5 justify-self-end sm:gap-2">
                        <span className="hidden text-[var(--text-secondary)] sm:inline">23.81°N · Dhaka</span>
                        <span className="text-[var(--text-secondary)] sm:hidden">Dhaka, BD</span>
                        <span className="opacity-40">&middot;</span>
                        <span className="font-bold text-accent">ED. 26</span>
                    </div>
                </div>
            </div>
        </header>

        <MobileNavDrawer
            open={menuOpen}
            activeSection={activeSection}
            scrollProgress={scrollProgress}
            onClose={() => setMenuOpen(false)}
            onNavigate={handleLinkClick}
        />
        </>
    );
};

export default Navbar;
