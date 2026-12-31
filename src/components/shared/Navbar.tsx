"use client";

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { useTheme } from "@/context/ThemeContext";
import {
    DARK_THEME_SWATCHES,
    getSwatchBackground,
    LIGHT_THEME_SWATCHES,
} from "@/lib/theme-registry";
import ModeToggle from "./ModeToggle";
import MobileNavDrawer from "./MobileNavDrawer";
import VisitCounter from "./VisitCounter";
import { usePortfolio } from "./PortfolioProvider";
import LiveClock from "@/components/home/LiveClock";
import { dispatchOpenLiveChat } from "@/lib/chat-types";

const ALL_NAV_LINKS = [
    { label: "Home", href: "/#home", sectionId: "home" },
    { label: "Works", href: "/#projects", sectionId: "projects", toggleKey: "projects" as const },
    { label: "Skills", href: "/#skills", sectionId: "skills", toggleKey: "skills" as const },
    { label: "Credentials", href: "/#certificates", sectionId: "certificates", toggleKey: "certificates" as const },
    { label: "About", href: "/#about", sectionId: "about", toggleKey: "about" as const },
    { label: "Contact", href: "/#contact", sectionId: "contact", toggleKey: "contact" as const },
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
    const [scrolled, setScrolled] = useState(false);
    const [drawerProgress, setDrawerProgress] = useState(0);
    const [waypoints, setWaypoints] = useState<Waypoint[]>([]);

    const isClickScrolling = useRef(false);
    const clickScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const activeSectionRef = useRef("home");
    const hoveredSectionRef = useRef<string | null>(null);
    const scrollProgressRef = useRef(0);
    const scrolledRef = useRef(false);

    const navTrackRef = useRef<HTMLDivElement>(null);
    const indicatorRef = useRef<HTMLDivElement>(null);
    const indicatorDotRef = useRef<HTMLSpanElement>(null);
    const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
    const linkMetricsRef = useRef<Record<string, { left: number; width: number }>>({});
    const indicatorInitialized = useRef(false);

    // Direct DOM refs for scroll compass telemetry (0 React re-renders per scroll frame!)
    const beamRef = useRef<HTMLDivElement>(null);
    const needleRef = useRef<HTMLDivElement>(null);
    const lensRef = useRef<HTMLDivElement>(null);
    const pctTextRef = useRef<HTMLSpanElement>(null);
    const degTextRef = useRef<HTMLSpanElement>(null);
    const labelTextRef = useRef<HTMLSpanElement>(null);
    const degreeMarkRefs = useRef<(HTMLSpanElement | null)[]>([]);
    const waypointRefs = useRef<(HTMLAnchorElement | null)[]>([]);
    const waypointPctsRef = useRef<number[]>([]);

    const { siteConfig } = usePortfolio();
    const navLinks = useMemo(() => {
        const s = siteConfig.sections;
        return ALL_NAV_LINKS.filter((l) => !l.toggleKey || (s ? s[l.toggleKey] : true));
    }, [siteConfig.sections]);
    const navLinksRef = useRef(navLinks);
    useEffect(() => {
        navLinksRef.current = navLinks;
    }, [navLinks]);

    const showLiveClock = siteConfig.sections ? siteConfig.sections.liveClock : true;
    const showLiveChat = siteConfig.sections?.liveChat !== false;
    const { mode, color, setColor } = useTheme();
    const logo =
        mode === "dark"
            ? siteConfig.brand.logoDark || "/whiteLogo.png"
            : siteConfig.brand.logoLight || "/blackLogo.jpg";
    const activeSwatches = mode === "dark" ? DARK_THEME_SWATCHES : LIGHT_THEME_SWATCHES;

    const snapshotLinkMetrics = useCallback(() => {
        const next: Record<string, { left: number; width: number }> = {};
        for (const [key, link] of Object.entries(linkRefs.current)) {
            if (link) {
                next[key] = { left: link.offsetLeft, width: link.offsetWidth };
            }
        }
        linkMetricsRef.current = next;
    }, []);

    // Pure GPU transform move (translate3d + scaleX) — zero width reflow, zero React re-render!
    const moveIndicator = useCallback(
        (sectionKey: string, forceRead = false) => {
            const bar = indicatorRef.current;
            const dot = indicatorDotRef.current;
            if (!bar || !dot) return;

            if (forceRead || !linkMetricsRef.current[sectionKey]) {
                snapshotLinkMetrics();
            }
            const metric = linkMetricsRef.current[sectionKey];
            if (!metric) return;

            const scaleX = metric.width / 100;
            const centerX = metric.left + metric.width / 2;

            if (!indicatorInitialized.current) {
                indicatorInitialized.current = true;
                bar.style.transition = "none";
                dot.style.transition = "none";
                bar.style.transform = `translate3d(${metric.left}px, 0, 0) scaleX(${scaleX.toFixed(4)})`;
                dot.style.transform = `translate3d(${centerX.toFixed(1)}px, 0, 0) translateX(-50%)`;
                bar.style.opacity = "1";
                dot.style.opacity = "1";
                requestAnimationFrame(() => {
                    bar.style.transition =
                        "transform 260ms cubic-bezier(0.23, 1, 0.32, 1), opacity 180ms ease";
                    dot.style.transition =
                        "transform 260ms cubic-bezier(0.23, 1, 0.32, 1), opacity 180ms ease";
                });
            } else {
                bar.style.transform = `translate3d(${metric.left}px, 0, 0) scaleX(${scaleX.toFixed(4)})`;
                dot.style.transform = `translate3d(${centerX.toFixed(1)}px, 0, 0) translateX(-50%)`;
            }
        },
        [snapshotLinkMetrics]
    );

    const paintCompass = useCallback((pct: number, sectionId: string) => {
        const clamped = Math.min(100, Math.max(0, pct));
        scrollProgressRef.current = clamped;

        if (beamRef.current) {
            beamRef.current.style.transform = `scaleX(${(clamped / 100).toFixed(4)})`;
        }
        const posExpr = `clamp(3px, ${clamped.toFixed(2)}%, calc(100% - 3px))`;
        if (needleRef.current) {
            needleRef.current.style.left = posExpr;
        }
        if (lensRef.current) {
            lensRef.current.style.left = `clamp(var(--lens-pad), ${clamped.toFixed(2)}%, calc(100% - var(--lens-pad)))`;
        }
        if (pctTextRef.current) {
            pctTextRef.current.textContent = `${Math.round(clamped)}%`;
        }
        if (degTextRef.current) {
            degTextRef.current.textContent = `${String(Math.round((clamped / 100) * 360)).padStart(3, "0")}°`;
        }
        if (labelTextRef.current) {
            const label =
                navLinksRef.current.find((l) => l.sectionId === sectionId)?.label || "Home";
            labelTextRef.current.textContent = label.toUpperCase();
        }
        degreeMarks.forEach((mark, idx) => {
            const el = degreeMarkRefs.current[idx];
            if (el) {
                el.style.opacity = Math.abs(clamped - mark.pct) < 11 ? "0" : "1";
            }
        });
        waypointPctsRef.current.forEach((wpPct, idx) => {
            const el = waypointRefs.current[idx];
            if (el) {
                el.dataset.passed = clamped >= wpPct - 0.5 ? "true" : "false";
            }
        });
    }, []);

    useEffect(() => {
        moveIndicator(hoveredSectionRef.current ?? activeSection);
    }, [activeSection, moveIndicator]);

    useEffect(() => {
        const track = navTrackRef.current;
        const handleResize = () => {
            moveIndicator(hoveredSectionRef.current ?? activeSectionRef.current, true);
        };

        window.addEventListener("resize", handleResize, { passive: true });
        document.fonts?.ready?.then(() => handleResize());

        let observer: ResizeObserver | undefined;
        if (track && typeof ResizeObserver !== "undefined") {
            observer = new ResizeObserver(handleResize);
            observer.observe(track);
        }

        return () => {
            window.removeEventListener("resize", handleResize);
            observer?.disconnect();
        };
    }, [moveIndicator]);

    useEffect(() => {
        let scrollRaf = 0;

        const computeWaypoints = () => {
            const docHeight =
                document.documentElement.scrollHeight - window.innerHeight;
            if (docHeight <= 0) {
                waypointPctsRef.current = [];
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
                              : (Math.max(0, el.offsetTop - 86) / docHeight) * 100;
                    return {
                        sectionId: link.sectionId,
                        label: link.label,
                        pct: Math.min(100, Math.max(0, rawPct)),
                    };
                })
                .filter((item): item is Waypoint => item !== null);
            waypointPctsRef.current = next.map((w) => w.pct);
            setWaypoints(next);
        };

        const updateOnScroll = () => {
            scrollRaf = 0;
            const scrollTop = window.scrollY;
            const docHeight =
                document.documentElement.scrollHeight - window.innerHeight;
            const pct =
                docHeight > 0
                    ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100))
                    : 0;

            const nextScrolled = scrollTop > 20;
            if (nextScrolled !== scrolledRef.current) {
                scrolledRef.current = nextScrolled;
                setScrolled(nextScrolled);
            }

            let nextSection = activeSectionRef.current;

            if (!isClickScrolling.current) {
                const isAtBottom =
                    window.innerHeight + scrollTop >=
                    document.documentElement.scrollHeight - 100;

                if (isAtBottom) {
                    nextSection = "contact";
                } else {
                    const scrollPosition = scrollTop + 115;
                    let found = "home";
                    let closestDistance = Infinity;
                    for (const link of navLinks) {
                        const section = document.getElementById(link.sectionId);
                        if (!section) continue;
                        const sectionTop = section.offsetTop;
                        const distance = Math.abs(scrollPosition - sectionTop);
                        if (sectionTop <= scrollPosition && distance < closestDistance) {
                            closestDistance = distance;
                            found = section.id;
                        }
                    }
                    nextSection = found;
                }

                if (nextSection !== activeSectionRef.current) {
                    activeSectionRef.current = nextSection;
                    setActiveSection(nextSection);
                }
            }

            paintCompass(pct, nextSection);
        };

        const onScroll = () => {
            if (!scrollRaf) {
                scrollRaf = requestAnimationFrame(updateOnScroll);
            }
        };

        computeWaypoints();
        updateOnScroll();

        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", computeWaypoints, { passive: true });
        const timer = setTimeout(computeWaypoints, 500);

        return () => {
            if (scrollRaf) cancelAnimationFrame(scrollRaf);
            if (clickScrollTimerRef.current) clearTimeout(clickScrollTimerRef.current);
            window.removeEventListener("scroll", onScroll);
            window.removeEventListener("resize", computeWaypoints);
            clearTimeout(timer);
        };
    }, [navLinks, paintCompass]);

    const handleLinkClick = useCallback(
        (sectionId: string) => {
            activeSectionRef.current = sectionId;
            setActiveSection(sectionId);
            setMenuOpen(false);
            moveIndicator(sectionId);
            isClickScrolling.current = true;
            if (clickScrollTimerRef.current) clearTimeout(clickScrollTimerRef.current);
            clickScrollTimerRef.current = setTimeout(() => {
                isClickScrolling.current = false;
            }, 800);
        },
        [moveIndicator]
    );

    const handleHoverStart = useCallback(
        (sectionId: string) => {
            hoveredSectionRef.current = sectionId;
            moveIndicator(sectionId);
        },
        [moveIndicator]
    );

    const handleHoverEnd = useCallback(() => {
        hoveredSectionRef.current = null;
        moveIndicator(activeSectionRef.current);
    }, [moveIndicator]);

    return (
        <>
            <header className="fixed left-0 right-0 top-0 z-[100] w-full">
                {/* UPPER BAR: Pure solid-tinted glass (ZERO backdrop-blur recomposite lag!) */}
                <nav
                    aria-label="Primary Navigation"
                    className={`relative z-20 w-full border-b transition-[background-color,border-color,box-shadow] duration-200 ${
                        scrolled
                            ? "border-[var(--border-color)] bg-[var(--bg-primary)]/95 shadow-[0_8px_22px_-18px_rgba(0,0,0,0.55)]"
                            : "border-[var(--border-color)]/70 bg-[var(--bg-primary)]/95"
                    }`}
                >
                    <div className="container-studio flex h-[50px] items-center justify-between gap-2.5 lg:grid lg:h-[54px] lg:grid-cols-[1fr_auto_1fr] lg:gap-3">
                        {/* LEFT: Brand Lockup + Compact Live Clock */}
                        <div className="flex min-w-0 items-center gap-2.5 lg:justify-self-start xl:gap-3">
                            <Link
                                href="/"
                                title="MD JAHIRUL ISLAM REDOY — Full Stack Developer"
                                aria-label="MD JAHIRUL ISLAM REDOY Home"
                                className="group flex shrink-0 items-center gap-2"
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
                                    className="brand-logo-raw animate-logo-fade h-[24px] w-[24px] object-contain transition-transform duration-200 group-hover:scale-105 sm:h-[27px] sm:w-[27px]"
                                />
                                <span className="flex items-center gap-[5px] font-heading text-[17px] font-bold uppercase leading-none tracking-[0.04em] sm:text-[19px] xl:text-[21px]">
                                    <span className="text-[var(--text-primary)]">JI</span>
                                    <span className="text-accent">REDOY</span>
                                </span>
                            </Link>
                            {showLiveClock && (
                                <>
                                    <span
                                        aria-hidden="true"
                                        className="hidden h-4 w-px shrink-0 bg-[var(--border-color)] sm:block"
                                    />
                                    <LiveClock variant="nav" />
                                </>
                            )}
                        </div>

                        {/* CENTER: Zero-rerender, GPU-only gliding spotlight (constant font-weight = zero ResizeObserver loop!) */}
                        <div
                            ref={navTrackRef}
                            onMouseLeave={handleHoverEnd}
                            className="relative hidden h-full items-stretch gap-1 lg:flex lg:justify-self-center xl:gap-2"
                        >
                            {/* Scaled GPU Spotlight Track (fixed 100px base width, animated via scaleX only!) */}
                            <div
                                ref={indicatorRef}
                                aria-hidden="true"
                                className="pointer-events-none absolute bottom-0 left-0 top-0 w-[100px] origin-left will-change-transform"
                                style={{
                                    opacity: 0,
                                    background:
                                        "radial-gradient(ellipse 92% 96% at 50% 0%, var(--accent-soft) 0%, transparent 82%)",
                                }}
                            >
                                <span
                                    className="absolute inset-x-2 top-0 h-[2px]"
                                    style={{
                                        background:
                                            "linear-gradient(90deg, transparent, var(--accent-hover), var(--accent), var(--accent-hover), transparent)",
                                    }}
                                />
                            </div>

                            {/* Unscaled Micro-LED Dot tracked smoothly at center */}
                            <span
                                ref={indicatorDotRef}
                                aria-hidden="true"
                                className="pointer-events-none absolute left-0 top-[6px] h-[4px] w-[4px] rounded-full bg-[var(--accent)] will-change-transform"
                                style={{ opacity: 0 }}
                            />

                            {navLinks.map((link) => {
                                const isActive = activeSection === link.sectionId;
                                return (
                                    <Link
                                        key={link.href}
                                        href={link.href}
                                        ref={(el) => {
                                            linkRefs.current[link.sectionId] = el;
                                        }}
                                        onMouseEnter={() => handleHoverStart(link.sectionId)}
                                        onFocus={() => handleHoverStart(link.sectionId)}
                                        onBlur={handleHoverEnd}
                                        onClick={() => handleLinkClick(link.sectionId)}
                                        className={`relative z-10 flex items-center px-2.5 font-heading text-[11px] font-semibold uppercase tracking-[0.13em] transition-colors duration-150 xl:px-3.5 xl:text-[11.5px] xl:tracking-[0.14em] 2xl:px-4 ${
                                            isActive
                                                ? "text-[var(--text-primary)]"
                                                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                        }`}
                                    >
                                        <span>{link.label}</span>
                                    </Link>
                                );
                            })}
                        </div>

                        {/* RIGHT: Control Pod + HIRE CTA */}
                        <div className="flex items-center gap-2 sm:gap-2.5 lg:justify-self-end">
                            <div className="hidden h-9 items-center gap-2 rounded-full border border-[var(--border-color)] bg-[var(--bg-card-solid)] pl-2.5 pr-1 lg:flex xl:gap-2.5 xl:pl-3">
                                <VisitCounter variant="hud" />
                                <span
                                    aria-hidden="true"
                                    className="h-4 w-px bg-[var(--border-color)]"
                                />
                                <div
                                    className="flex items-center gap-[6px] xl:gap-[8px]"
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
                                                className={`h-[11px] w-[11px] rounded-full transition-transform duration-150 hover:scale-125 ${
                                                    isActive
                                                        ? "scale-105 opacity-100"
                                                        : "opacity-80 hover:opacity-100"
                                                }`}
                                                style={{
                                                    background: getSwatchBackground(sw),
                                                    boxShadow: isActive
                                                        ? `0 0 0 1.5px var(--bg-card-solid), 0 0 0 2.8px ${sw.color}`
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

                            <button
                                type="button"
                                onClick={(e) => dispatchOpenLiveChat(e.currentTarget)}
                                data-cursor-tag="CHAT ↗"
                                aria-label={
                                    showLiveChat
                                        ? "Open live chat with Redoy — open now"
                                        : "Leave a message for Redoy — currently closed"
                                }
                                title={
                                    showLiveChat
                                        ? "Open now · Click to chat live with Redoy"
                                        : "Currently closed · You can still leave a message"
                                }
                                className={`relative hidden h-9 items-center gap-1.5 overflow-hidden whitespace-nowrap rounded-full px-3.5 font-heading text-[11px] font-bold uppercase tracking-[0.09em] transition-transform duration-150 hover:scale-[1.05] active:scale-[0.96] lg:inline-flex xl:px-4 ${
                                    showLiveChat
                                        ? "live-chat-jelly-btn"
                                        : "border border-[var(--border-hover)] bg-[var(--bg-card-solid)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
                                }`}
                                style={
                                    showLiveChat
                                        ? {
                                              backgroundColor: "var(--accent)",
                                              color: "var(--accent-fg)",
                                              boxShadow:
                                                  "0 8px 20px -10px color-mix(in srgb, var(--accent) 65%, transparent)",
                                          }
                                        : undefined
                                }
                            >
                                {showLiveChat && (
                                    <>
                                        {/* Subtle live progress shimmer sweep along pill */}
                                        <span
                                            aria-hidden="true"
                                            className="live-chat-sweep-bar pointer-events-none absolute inset-y-0 left-0 w-1/2"
                                            style={{
                                                background:
                                                    "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.28) 50%, transparent 100%)",
                                            }}
                                        />
                                        {/* Bottom hairline live progress track */}
                                        <span
                                            aria-hidden="true"
                                            className="pointer-events-none absolute inset-x-3 bottom-[2px] h-[1.5px] overflow-hidden rounded-full bg-black/15"
                                        >
                                            <span className="live-chat-sweep-bar block h-full w-1/2 rounded-full bg-white/75" />
                                        </span>
                                    </>
                                )}
                                <span className="relative z-10">Live Chat</span>
                                <span
                                    className={`relative z-10 rounded-full px-1.5 py-[1px] font-mono-code text-[8px] font-bold tracking-[0.1em] ${
                                        showLiveChat
                                            ? "bg-black/20"
                                            : "bg-[var(--text-primary)]/10 text-[var(--text-muted)]"
                                    }`}
                                >
                                    {showLiveChat ? "OPEN" : "CLOSED"}
                                </span>
                            </button>

                            {/* Mobile Controls */}
                            <div className="flex items-center gap-2 lg:hidden">
                                <div className="flex h-8 items-center rounded-full border border-[var(--border-color)] bg-[var(--bg-card-solid)] px-2.5">
                                    <VisitCounter variant="hud" />
                                </div>
                                <ModeToggle variant="hud" />
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (!menuOpen) setDrawerProgress(scrollProgressRef.current);
                                        setMenuOpen(!menuOpen);
                                    }}
                                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-color)] bg-[var(--bg-card-solid)] text-[var(--text-primary)] transition-colors hover:border-[var(--accent)]"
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

                {/* LOWER COMPASS RULER (direct DOM refs — 0 React renders while scrolling!) */}
                <div
                    className="relative z-10 h-[28px] w-full border-b border-[var(--border-color)]/70 bg-[var(--bg-primary)]/95 sm:h-[30px]"
                    aria-label="Scroll compass telemetry"
                >
                    <div className="container-studio relative h-full">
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

                        {/* GPU scaleX progress beam */}
                        <div
                            ref={beamRef}
                            aria-hidden="true"
                            className="pointer-events-none absolute left-0 right-0 top-0 h-[2px] origin-left will-change-transform"
                            style={{
                                transform: "scaleX(0)",
                                background:
                                    "linear-gradient(90deg, var(--accent-soft), var(--accent), var(--accent-2))",
                            }}
                        />

                        {/* Clickable Section Waypoint Diamonds */}
                        {waypoints.map((wp, idx) => (
                            <a
                                key={wp.sectionId}
                                ref={(el) => {
                                    waypointRefs.current[idx] = el;
                                }}
                                data-passed={wp.pct <= 0.5 ? "true" : "false"}
                                href={`/#${wp.sectionId}`}
                                onClick={() => handleLinkClick(wp.sectionId)}
                                title={`Jump to ${wp.label}`}
                                aria-label={`Jump to ${wp.label}`}
                                className="hidden h-[6px] w-[6px] rotate-45 border border-[var(--border-hover)] bg-[var(--bg-card-solid)] transition-transform duration-150 hover:scale-150 hover:border-[var(--accent)] data-[passed=true]:border-[var(--text-primary)] data-[passed=true]:bg-[var(--accent)] lg:block"
                                style={{
                                    position: "absolute",
                                    top: "-2px",
                                    left: `clamp(3px, ${wp.pct}%, calc(100% - 3px))`,
                                    transform: "translateX(-50%) rotate(45deg)",
                                }}
                            />
                        ))}

                        {/* Degree micro-markers */}
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-5 bottom-[4px] hidden h-[11px] font-mono-code text-[8px] font-medium tracking-[0.12em] text-[var(--text-muted)]/60 sm:inset-x-8 sm:block xl:inset-x-10 2xl:inset-x-12"
                        >
                            {degreeMarks.map((mark, idx) => (
                                <span
                                    key={mark.label}
                                    ref={(el) => {
                                        degreeMarkRefs.current[idx] = el;
                                    }}
                                    className="absolute bottom-0 transition-opacity duration-200"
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
                            ))}
                        </div>

                        {/* Laser dot + vertical hairline needle */}
                        <div
                            ref={needleRef}
                            aria-hidden="true"
                            className="pointer-events-none absolute top-[-2px] flex flex-col items-center"
                            style={{
                                left: "clamp(3px, 0%, calc(100% - 3px))",
                                transform: "translateX(-50%)",
                            }}
                        >
                            <span className="h-[5px] w-[5px] rounded-full bg-[var(--text-primary)]" />
                            <span
                                className="h-[7px] w-[1.5px] sm:h-[8px]"
                                style={{
                                    background:
                                        "linear-gradient(180deg, var(--text-primary), var(--accent))",
                                }}
                            />
                        </div>

                        {/* Telemetry Readout Lens */}
                        <div
                            ref={lensRef}
                            aria-hidden="true"
                            className="pointer-events-none absolute bottom-[3px] flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--accent)]/45 bg-[var(--bg-card-solid)] px-2.5 py-[2px] font-mono-code text-[8px] font-bold tracking-[0.12em] text-[var(--text-primary)] [--lens-pad:58px] sm:bottom-[4px] sm:[--lens-pad:92px]"
                            style={{
                                left: "clamp(var(--lens-pad), 0%, calc(100% - var(--lens-pad)))",
                                transform: "translateX(-50%)",
                            }}
                        >
                            <span ref={pctTextRef} className="tabular-nums text-accent">
                                0%
                            </span>
                            <span className="opacity-35">|</span>
                            <span ref={degTextRef} className="hidden tabular-nums sm:inline">
                                000°
                            </span>
                            <span className="hidden opacity-35 sm:inline">|</span>
                            <span ref={labelTextRef}>HOME</span>
                        </div>
                    </div>
                </div>
            </header>

            <MobileNavDrawer
                open={menuOpen}
                activeSection={activeSection}
                scrollProgress={drawerProgress}
                onClose={() => setMenuOpen(false)}
                onNavigate={handleLinkClick}
            />
        </>
    );
};

export default Navbar;
