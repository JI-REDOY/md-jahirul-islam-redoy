"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePortfolio } from "@/components/shared/PortfolioProvider";
import { useTheme } from "@/context/ThemeContext";

type DeviceMode = "3d" | "pc" | "tab" | "mob";
type DetailTab = "overview" | "challenges" | "roadmap";

const VIEW_MODES: { id: DeviceMode; label: string; shortLabel: string; spec: string; key: string }[] = [
    { id: "3d", label: "3D Trio", shortLabel: "3D", spec: "All Screens", key: "1" },
    { id: "pc", label: "Desktop", shortLabel: "PC", spec: "1440×900", key: "2" },
    { id: "tab", label: "Tablet", shortLabel: "Tab", spec: "1024×768", key: "3" },
    { id: "mob", label: "Mobile", shortLabel: "Mob", spec: "390×844", key: "4" },
];

const DETAIL_TABS: { id: DetailTab; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "challenges", label: "Challenges" },
    { id: "roadmap", label: "Roadmap" },
];

function extractHost(url: string | null): string {
    if (!url) return "production.app";
    try {
        return new URL(url).hostname.replace(/^www\./, "");
    } catch {
        return "live-app";
    }
}

/** Realistic iOS safe-area status strip so Dynamic Island sits ABOVE the real app UI */
const IPhoneStatusBar = ({
    bg,
    darkText,
    compact = false,
}: {
    bg: string;
    darkText: boolean;
    compact?: boolean;
}) => {
    const fg = darkText ? "#0f172a" : "#f8fafc";
    return (
        <div
            className={`relative z-20 flex w-full shrink-0 items-center justify-between px-[8%] ${
                compact ? "h-[14px] sm:h-[20px] xl:h-[22px]" : "h-[28px]"
            }`}
            style={{ backgroundColor: bg, color: fg }}
            aria-hidden="true"
        >
            <span
                className={`font-semibold leading-none tracking-tight ${
                    compact ? "text-[5.5px] sm:text-[7.5px] xl:text-[8.5px]" : "text-[10.5px]"
                }`}
            >
                9:41
            </span>

            {/* Machined Dynamic Island with sapphire camera optic */}
            <div
                className={`absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-end rounded-full bg-[#050811] pr-[5%] shadow-[0_0_0_0.5px_rgba(255,255,255,0.08)] ${
                    compact
                        ? "h-[8px] w-[30%] sm:h-[11px] sm:w-[31%] xl:h-[12px]"
                        : "h-[16px] w-[33%]"
                }`}
            >
                <span
                    className={`gallery-island-lens block rounded-full ${
                        compact ? "h-[3px] w-[3px] sm:h-[4.5px] sm:w-[4.5px]" : "h-[6.5px] w-[6.5px]"
                    }`}
                />
            </div>

            {/* Signal + Battery cluster */}
            <span className="flex items-center gap-[3px]">
                <svg
                    viewBox="0 0 14 10"
                    className={compact ? "h-[4.5px] w-[6.5px] sm:h-[6px] sm:w-[8.5px]" : "h-[8px] w-[11px]"}
                    fill="currentColor"
                >
                    <rect x="0" y="6.5" width="2.2" height="3.5" rx="0.6" />
                    <rect x="3.5" y="4.5" width="2.2" height="5.5" rx="0.6" />
                    <rect x="7" y="2.5" width="2.2" height="7.5" rx="0.6" />
                    <rect x="10.5" y="0.5" width="2.2" height="9.5" rx="0.6" />
                </svg>
                <svg
                    viewBox="0 0 22 11"
                    className={compact ? "h-[5px] w-[10px] sm:h-[6.5px] sm:w-[13px]" : "h-[9px] w-[18px]"}
                    fill="none"
                >
                    <rect x="0.7" y="1" width="17.5" height="9" rx="2.4" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.2" />
                    <rect x="2.4" y="2.6" width="12.5" height="5.8" rx="1.2" fill="currentColor" />
                    <path d="M19.8 3.6V7.4" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
            </span>
        </div>
    );
};

const Projects = () => {
    const { projects } = usePortfolio();
    const { mode } = useTheme();
    const isLight = mode === "light";

    const [activeIndex, setActiveIndex] = useState(0);
    const [detailTab, setDetailTab] = useState<DetailTab>("overview");
    const [deviceMode, setDeviceMode] = useState<DeviceMode>("3d");
    const [autoPlay, setAutoPlay] = useState(true);
    const [isPausedByHover, setIsPausedByHover] = useState(false);

    // Smooth GPU sliding pill for 3D Trio | Desktop | Tablet | Mobile switcher
    const modeRowRef = useRef<HTMLDivElement>(null);
    const modeBtnRefs = useRef<(HTMLButtonElement | null)[]>([]);
    const modeAnimatedRef = useRef(false);
    const [modePill, setModePill] = useState<{
        x: number;
        w: number;
        ready: boolean;
        animated: boolean;
    }>({
        x: 0,
        w: 0,
        ready: false,
        animated: false,
    });

    const measureModePill = useCallback(() => {
        const idx = VIEW_MODES.findIndex((m) => m.id === deviceMode);
        const btn = modeBtnRefs.current[idx];
        const row = modeRowRef.current;
        if (!btn || !row) return;
        const rr = row.getBoundingClientRect();
        const br = btn.getBoundingClientRect();
        setModePill({
            x: br.left - rr.left,
            w: br.width,
            ready: true,
            animated: modeAnimatedRef.current,
        });
    }, [deviceMode]);

    useLayoutEffect(() => {
        measureModePill();
    }, [measureModePill]);

    useEffect(() => {
        const raf = requestAnimationFrame(() => {
            modeAnimatedRef.current = true;
            measureModePill();
        });
        const row = modeRowRef.current;
        const ro =
            row && typeof ResizeObserver !== "undefined"
                ? new ResizeObserver(measureModePill)
                : null;
        if (row) ro?.observe(row);
        window.addEventListener("resize", measureModePill);
        document.fonts?.ready?.then(measureModePill);
        return () => {
            cancelAnimationFrame(raf);
            ro?.disconnect();
            window.removeEventListener("resize", measureModePill);
        };
    }, [measureModePill]);

    // Smooth GPU sliding underline for Overview | Challenges | Roadmap tabs
    const detailRowRef = useRef<HTMLDivElement>(null);
    const detailBtnRefs = useRef<(HTMLButtonElement | null)[]>([]);
    const detailAnimatedRef = useRef(false);
    const [detailLine, setDetailLine] = useState<{
        x: number;
        w: number;
        ready: boolean;
        animated: boolean;
    }>({
        x: 0,
        w: 0,
        ready: false,
        animated: false,
    });

    const measureDetailLine = useCallback(() => {
        const idx = DETAIL_TABS.findIndex((t) => t.id === detailTab);
        const btn = detailBtnRefs.current[idx];
        const row = detailRowRef.current;
        if (!btn || !row) return;
        const rr = row.getBoundingClientRect();
        const br = btn.getBoundingClientRect();
        setDetailLine({
            x: br.left - rr.left,
            w: br.width,
            ready: true,
            animated: detailAnimatedRef.current,
        });
    }, [detailTab]);

    useLayoutEffect(() => {
        measureDetailLine();
    }, [measureDetailLine, activeIndex]);

    useEffect(() => {
        const raf = requestAnimationFrame(() => {
            detailAnimatedRef.current = true;
            measureDetailLine();
        });
        const row = detailRowRef.current;
        const ro =
            row && typeof ResizeObserver !== "undefined"
                ? new ResizeObserver(measureDetailLine)
                : null;
        if (row) ro?.observe(row);
        window.addEventListener("resize", measureDetailLine);
        return () => {
            cancelAnimationFrame(raf);
            ro?.disconnect();
            window.removeEventListener("resize", measureDetailLine);
        };
    }, [measureDetailLine]);

    const stageRef = useRef<HTMLDivElement>(null);
    const targetRef = useRef({ x: 0, y: 0 });
    const currentRef = useRef({ x: 0, y: 0 });
    const rafRef = useRef<number | null>(null);

    const activeProject = projects[activeIndex] ?? projects[0];
    const total = projects.length;
    const activeAccent = "var(--accent)";

    const displayParts = activeProject.displayTitle ?? [
        activeProject.shortTitle ?? activeProject.title.split("—")[0]?.trim() ?? activeProject.title,
        "",
    ];
    const host = extractHost(activeProject.liveUrl);

    const statusBarBg = activeProject.statusBarBg ?? "#ffffff";
    const statusBarDarkText = activeProject.statusBarDarkText ?? true;

    const handleSelect = useCallback((idx: number) => {
        setActiveIndex(idx);
        setDetailTab("overview");
    }, []);

    const handlePrev = useCallback(() => {
        handleSelect((activeIndex - 1 + total) % total);
    }, [activeIndex, handleSelect, total]);

    const handleNext = useCallback(() => {
        handleSelect((activeIndex + 1) % total);
    }, [activeIndex, handleSelect, total]);

    // Smooth 3s auto-slide (pauses on hover, hidden tab, or reduced motion; resets after manual change)
    useEffect(() => {
        if (!autoPlay || isPausedByHover || total <= 1) return;
        if (
            typeof window !== "undefined" &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
            return;
        }
        const timer = window.setInterval(() => {
            if (document.visibilityState !== "visible") return;
            setActiveIndex((prev) => (prev + 1) % total);
            setDetailTab("overview");
        }, 3000);
        return () => window.clearInterval(timer);
    }, [autoPlay, isPausedByHover, total, activeIndex]);

    // Smooth GPU-composited multi-plane 3D parallax (hardware stage only, text stays locked!)
    const startParallaxLoop = useCallback(() => {
        if (rafRef.current !== null) return;
        const step = () => {
            const el = stageRef.current;
            if (!el) {
                rafRef.current = null;
                return;
            }
            const cur = currentRef.current;
            const tgt = targetRef.current;
            cur.x += (tgt.x - cur.x) * 0.1;
            cur.y += (tgt.y - cur.y) * 0.1;

            el.style.setProperty("--px", cur.x.toFixed(4));
            el.style.setProperty("--py", cur.y.toFixed(4));

            if (Math.abs(tgt.x - cur.x) > 0.001 || Math.abs(tgt.y - cur.y) > 0.001) {
                rafRef.current = requestAnimationFrame(step);
            } else {
                rafRef.current = null;
            }
        };
        rafRef.current = requestAnimationFrame(step);
    }, []);

    useEffect(() => {
        return () => {
            if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
        };
    }, []);

    const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (deviceMode !== "3d" || e.pointerType !== "mouse") return;
        if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            return;
        }
        const rect = e.currentTarget.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
        targetRef.current = { x: Math.max(-1, Math.min(1, nx)), y: Math.max(-1, Math.min(1, ny)) };
        startParallaxLoop();
    };

    const handleStagePointerLeave = () => {
        targetRef.current = { x: 0, y: 0 };
        startParallaxLoop();
    };

    const handleSectionKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
        if (e.key === "ArrowRight") {
            e.preventDefault();
            handleNext();
        } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            handlePrev();
        } else if (e.key === "1") setDeviceMode("3d");
        else if (e.key === "2") setDeviceMode("pc");
        else if (e.key === "3") setDeviceMode("tab");
        else if (e.key === "4") setDeviceMode("mob");
    };

    const liveHref = activeProject.liveUrl || "#projects";
    const externalProps = activeProject.liveUrl
        ? { target: "_blank" as const, rel: "noopener noreferrer" }
        : {};

    return (
        <section
            id="projects"
            aria-labelledby="projects-heading"
            onKeyDown={handleSectionKeyDown}
            onPointerEnter={(e) => {
                if (e.pointerType === "mouse") setIsPausedByHover(true);
            }}
            onPointerLeave={(e) => {
                if (e.pointerType === "mouse") setIsPausedByHover(false);
            }}
            className="relative flex scroll-mt-[78px] flex-col justify-center overflow-x-clip pb-8 pt-10 sm:scroll-mt-[80px] sm:pb-10 sm:pt-12 lg:scroll-mt-[86px] lg:pb-4 lg:pt-7 xl:pb-5 xl:pt-9"
        >
            {/* Soft studio depth wash (rich in Light, whisper-subtle in Dark) */}
            <div
                aria-hidden="true"
                className="studio-ambient-wash pointer-events-none absolute right-[-5%] top-1/2 z-0 h-[620px] w-[70%] -translate-y-1/2 rounded-full"
                style={{
                    background: "radial-gradient(ellipse at center, color-mix(in srgb, var(--accent) 14%, transparent) 0%, transparent 70%)",
                }}
            />

            <div className="container-studio relative z-10 flex w-full flex-col">
                {/* Compact Architectural Header Row — Keeps Full Exhibition Inside Visible Screen */}
                <div className="mb-3.5 flex flex-col justify-between gap-3 border-b border-[var(--border-color)] pb-2.5 lg:mb-3 lg:flex-row lg:items-end lg:pb-2.5 xl:mb-4 xl:pb-3">
                    <div>
                        <p
                            className="font-mono-code text-[10.5px] font-semibold uppercase tracking-[0.26em] transition-colors duration-500"
                            style={{ color: activeAccent }}
                        >
                            01 / Production Showcase
                        </p>
                        <h2
                            id="projects-heading"
                            className="font-heading mt-1 text-2xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-3xl lg:text-[2.25rem] xl:text-[2.55rem]"
                        >
                            Featured{" "}
                            <span
                                className="font-serif-editorial font-extrabold transition-colors duration-500"
                                style={{ color: activeAccent }}
                            >
                                Works
                            </span>
                        </h2>
                        <p className="mt-1 max-w-2xl text-[13px] leading-snug text-[var(--text-secondary)] sm:text-sm">
                            Real responsive captures across desktop, landscape iPad Pro, and flagship mobile.
                        </p>
                    </div>

                    {/* Device Switcher + Prev/Next */}
                    <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
                        <div
                            ref={modeRowRef}
                            role="group"
                            aria-label="Inspect device viewport"
                            className="relative inline-flex items-center gap-1 rounded-full border border-[var(--border-color)] bg-[var(--bg-primary)]/80 p-1 backdrop-blur-md"
                        >
                            {/* GPU-smooth gliding active pill */}
                            {modePill.ready && modePill.w > 0 && (
                                <span
                                    aria-hidden="true"
                                    className="pointer-events-none absolute bottom-1 top-1 left-0 rounded-full will-change-[transform,width] motion-reduce:transition-none"
                                    style={{
                                        width: `${modePill.w}px`,
                                        transform: `translate3d(${modePill.x}px, 0, 0)`,
                                        transitionProperty: modePill.animated
                                            ? "transform, width"
                                            : "none",
                                        transitionDuration: modePill.animated ? "260ms" : "0ms",
                                        transitionTimingFunction:
                                            "cubic-bezier(0.23, 1, 0.32, 1)",
                                        backgroundColor: "var(--accent)",
                                        boxShadow: isLight
                                            ? "0 4px 14px -6px var(--accent-glow)"
                                            : "0 0 18px -6px var(--accent-glow)",
                                    }}
                                />
                            )}
                            {VIEW_MODES.map((item, idx) => {
                                const isActive = deviceMode === item.id;
                                return (
                                    <button
                                        key={item.id}
                                        ref={(el) => {
                                            modeBtnRefs.current[idx] = el;
                                        }}
                                        type="button"
                                        onClick={() => setDeviceMode(item.id)}
                                        aria-pressed={isActive}
                                        title={`${item.label} (${item.spec}) · Press ${item.key}`}
                                        className={`relative z-10 inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 py-1 font-mono-code text-[10.5px] font-bold uppercase tracking-[0.12em] transition-[color,transform] duration-200 active:scale-[0.97] sm:px-3.5 ${
                                            isActive
                                                ? ""
                                                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                        }`}
                                        style={
                                            isActive
                                                ? {
                                                      color: "var(--accent-fg)",
                                                      backgroundColor: modePill.ready
                                                          ? "transparent"
                                                          : "var(--accent)",
                                                  }
                                                : undefined
                                        }
                                    >
                                        <span className="hidden sm:inline">{item.label}</span>
                                        <span className="sm:hidden">{item.shortLabel}</span>
                                    </button>
                                );
                            })}
                        </div>

                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                onClick={() => setAutoPlay((v) => !v)}
                                aria-pressed={!autoPlay}
                                aria-label={autoPlay ? "Pause auto slide" : "Play auto slide"}
                                title={autoPlay ? "Auto-slide ON (3s) — click to pause" : "Auto-slide PAUSED — click to play"}
                                className="flex h-10 w-10 items-center justify-center rounded-full border bg-[var(--bg-primary)]/65 text-[var(--text-primary)] backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--border-hover)] active:scale-95"
                                style={{
                                    borderColor: autoPlay ? "color-mix(in srgb, var(--accent) 45%, var(--border-color))" : "var(--border-color)",
                                    color: autoPlay ? "var(--accent)" : "var(--text-muted)",
                                }}
                            >
                                {autoPlay ? (
                                    <svg xmlns="http://www.w3.org/2000/svg" width={13} height={13} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                        <rect x="6" y="4" width="4" height="16" rx="1" />
                                        <rect x="14" y="4" width="4" height="16" rx="1" />
                                    </svg>
                                ) : (
                                    <svg xmlns="http://www.w3.org/2000/svg" width={13} height={13} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                        <polygon points="7 4 20 12 7 20 7 4" />
                                    </svg>
                                )}
                            </button>
                            <button
                                type="button"
                                onClick={handlePrev}
                                aria-label="Previous project"
                                className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-color)] bg-[var(--bg-primary)]/65 text-[var(--text-primary)] backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--border-hover)] active:scale-95"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="15 18 9 12 15 6" />
                                </svg>
                            </button>
                            <button
                                type="button"
                                onClick={handleNext}
                                aria-label="Next project"
                                className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-color)] bg-[var(--bg-primary)]/65 text-[var(--text-primary)] backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--border-hover)] active:scale-95"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="9 18 15 12 9 6" />
                                </svg>
                            </button>
                        </div>
                    </div>
                </div>

                {/* =====================================================
                    3E · BORDERLESS ARCHITECTURAL GALLERY
                    Col 1: Vertical 01–05 Index Rail (lg+)
                    Col 2: Zero-Box Editorial Column
                    Col 3: 3D Multi-Plane Titanium Hardware Stage
                    ===================================================== */}
                <div className="grid items-center gap-7 lg:grid-cols-[52px_minmax(318px,0.98fr)_minmax(0,1.62fr)] lg:gap-6 xl:gap-9">
                    {/* Mobile & Tablet Horizontal 01–05 Rail */}
                    <div
                        role="tablist"
                        aria-label="Select featured project"
                        className="scroll-edge-fade scrollbar-hide flex items-center gap-2 overflow-x-auto border-b border-[var(--border-color)] pb-3 pr-8 lg:hidden"
                    >
                        {projects.map((project, idx) => {
                            const selected = idx === activeIndex;
                            const num = String(idx + 1).padStart(2, "0");
                            return (
                                <button
                                    key={project.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={selected}
                                    onClick={() => handleSelect(idx)}
                                    className={`inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-full px-3.5 py-1.5 font-mono-code text-xs font-semibold transition-all duration-300 ${
                                        selected
                                            ? "text-[var(--text-primary)]"
                                            : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                    }`}
                                    style={
                                        selected
                                            ? {
                                                  backgroundColor: "var(--accent-soft)",
                                                  boxShadow: "inset 0 0 0 1px color-mix(in srgb, var(--accent) 40%, transparent)",
                                              }
                                            : undefined
                                    }
                                >
                                    <span
                                        className="font-poster text-[11px] font-bold"
                                        style={{ color: selected ? activeAccent : "currentColor" }}
                                    >
                                        {num}
                                    </span>
                                    <span>{project.shortTitle ?? project.title.split("—")[0]?.trim()}</span>
                                </button>
                            );
                        })}
                    </div>

                    {/* Desktop Vertical 01–05 Index Rail */}
                    <nav
                        aria-label="Featured project index"
                        className="hidden h-full flex-col items-center justify-center gap-3.5 border-r border-[var(--border-color)] py-3 pr-4 lg:flex"
                    >
                        {projects.map((project, idx) => {
                            const selected = idx === activeIndex;
                            const num = String(idx + 1).padStart(2, "0");
                            return (
                                <div key={project.id} className="flex flex-col items-center gap-2.5">
                                    <button
                                        type="button"
                                        onClick={() => handleSelect(idx)}
                                        aria-current={selected ? "true" : undefined}
                                        aria-label={`View project ${num}: ${project.title}`}
                                        className="flex h-10 w-10 items-center justify-center rounded-full font-poster text-[11px] font-bold tracking-[0.06em] transition-all duration-300 hover:scale-110 active:scale-95"
                                        style={{
                                            color: selected ? activeAccent : "var(--text-muted)",
                                            textShadow:
                                                selected && !isLight
                                                    ? "0 0 14px var(--accent-glow)"
                                                    : "none",
                                        }}
                                    >
                                        {num}
                                    </button>
                                    {selected && (
                                        <span
                                            aria-hidden="true"
                                            className="h-8 w-[1.5px] rounded-full transition-all duration-500"
                                            style={{
                                                background: `linear-gradient(180deg, ${activeAccent} 0%, transparent 100%)`,
                                            }}
                                        />
                                    )}
                                </div>
                            );
                        })}
                    </nav>

                    {/* Column 2: Zero-Box Minimalist Editorial Narrative */}
                    <div key={activeProject.id} className="animate-logo-fade flex flex-col">
                        <div className="mb-3 flex items-center gap-2">
                            <span className="relative flex h-2 w-2">
                                <span
                                    className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
                                    style={{ backgroundColor: activeAccent }}
                                />
                                <span
                                    className="relative inline-flex h-2 w-2 rounded-full"
                                    style={{ backgroundColor: activeAccent }}
                                />
                            </span>
                            <span
                                className="font-mono-code text-[10.5px] font-bold uppercase tracking-[0.22em]"
                                style={{ color: activeAccent }}
                            >
                                Live &middot; {activeProject.category ?? "Full-Stack App"}
                            </span>
                        </div>

                        <h3 className="font-poster text-[2rem] font-black leading-[1.02] tracking-[-0.015em] text-[var(--text-primary)] sm:text-[2.45rem] xl:text-[2.85rem]">
                            <span className="block">{displayParts[0]}</span>
                            {displayParts[1] && (
                                <span
                                    className="block transition-colors duration-500"
                                    style={{ color: activeAccent }}
                                >
                                    {displayParts[1]}
                                </span>
                            )}
                        </h3>

                        <span
                            aria-hidden="true"
                            className="my-3.5 block h-[2px] w-10 rounded-full transition-all duration-500 xl:my-4"
                            style={{
                                backgroundColor: activeAccent,
                                boxShadow: isLight ? "none" : "0 0 14px var(--accent-glow)",
                            }}
                        />

                        {/* Inline Sliding-Underline Tabs */}
                        <div
                            ref={detailRowRef}
                            role="tablist"
                            aria-label="Project case study details"
                            className="relative flex flex-wrap gap-5 border-b border-[var(--border-color)]"
                        >
                            {detailLine.ready && detailLine.w > 0 && (
                                <span
                                    aria-hidden="true"
                                    className="pointer-events-none absolute bottom-[-1px] left-0 h-[2px] rounded-full will-change-[transform,width] motion-reduce:transition-none"
                                    style={{
                                        width: `${detailLine.w}px`,
                                        transform: `translate3d(${detailLine.x}px, 0, 0)`,
                                        transitionProperty: detailLine.animated
                                            ? "transform, width, background-color"
                                            : "none",
                                        transitionDuration: detailLine.animated ? "240ms" : "0ms",
                                        transitionTimingFunction:
                                            "cubic-bezier(0.23, 1, 0.32, 1)",
                                        backgroundColor: activeAccent,
                                    }}
                                />
                            )}
                            {DETAIL_TABS.map((tab, idx) => {
                                const isActive = detailTab === tab.id;
                                return (
                                    <button
                                        key={tab.id}
                                        ref={(el) => {
                                            detailBtnRefs.current[idx] = el;
                                        }}
                                        type="button"
                                        role="tab"
                                        aria-selected={isActive}
                                        onClick={() => setDetailTab(tab.id)}
                                        className={`relative min-h-[38px] pb-2.5 font-mono-code text-[10.5px] font-bold uppercase tracking-[0.16em] transition-colors duration-200 ${
                                            isActive
                                                ? "text-[var(--text-primary)]"
                                                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                        }`}
                                    >
                                        {tab.label}
                                        {!detailLine.ready && isActive && (
                                            <span
                                                className="absolute bottom-[-1px] left-0 right-0 h-[2px] rounded-full"
                                                style={{ backgroundColor: activeAccent }}
                                            />
                                        )}
                                    </button>
                                );
                            })}
                        </div>

                        <p
                            key={`${activeProject.id}-${detailTab}`}
                            className="tab-switch-in mt-3.5 min-h-[72px] max-w-[40ch] text-[14px] leading-[1.6] text-[var(--text-secondary)]"
                        >
                            {detailTab === "overview" && activeProject.description}
                            {detailTab === "challenges" &&
                                (activeProject.challenges || "Production optimization and architecture scaling.")}
                            {detailTab === "roadmap" &&
                                (activeProject.improvements || "Continuous feature rollout and performance tuning.")}
                        </p>

                        <div className="mt-3.5 flex flex-wrap items-center gap-1.5 text-[10px] font-medium">
                            {activeProject.tech.map((tech) => (
                                <span
                                    key={tech}
                                    className="whitespace-nowrap rounded-md border border-[var(--border-color)] bg-[var(--surface-recessed)] px-2 py-[3px] text-[var(--text-secondary)]"
                                >
                                    {tech}
                                </span>
                            ))}
                        </div>

                        <div className="mt-5 flex flex-wrap items-center gap-2.5">
                            {activeProject.liveUrl && (
                                <Link
                                    href={liveHref}
                                    {...externalProps}
                                    className="btn-atelier-primary inline-flex min-h-[42px] items-center gap-2 rounded-full px-5 py-2.5 font-mono-code text-[11px] font-bold uppercase tracking-[0.15em] active:scale-[0.98]"
                                >
                                    Open Live
                                    <svg xmlns="http://www.w3.org/2000/svg" width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                                        <line x1="7" y1="17" x2="17" y2="7" />
                                        <polyline points="7 7 17 7 17 17" />
                                    </svg>
                                </Link>
                            )}
                            {activeProject.githubUrl && (
                                <Link
                                    href={activeProject.githubUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[var(--border-hover)] px-5 py-2.5 font-mono-code text-[11px] font-semibold uppercase tracking-[0.15em] text-[var(--text-primary)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--text-primary)] active:scale-[0.98]"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" width={13} height={13} viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
                                    </svg>
                                    GitHub
                                </Link>
                            )}
                        </div>
                    </div>

                    {/* Column 3: 3D Multi-Plane Titanium Hardware Stage */}
                    <div
                        ref={stageRef}
                        onPointerMove={handleStagePointerMove}
                        onPointerLeave={handleStagePointerLeave}
                        className="gallery-stage-perspective relative mx-auto w-full max-w-[980px] lg:max-w-none"
                        style={{ ["--px" as string]: 0, ["--py" as string]: 0 }}
                    >
                        {/* Luminous Studio Horizon Hairline */}
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -left-6 -right-6 bottom-[7%] h-px transition-all duration-700"
                            style={{
                                background:
                                    "linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--accent) 42%, transparent) 50%, transparent 100%)",
                            }}
                        />

                        {/* =============================================
                            MODE: 3D TRIO
                            MacBook Pro (16:10) + Wide iPad Pro (4:3) + iPhone 16 Pro (9:19.5)
                            ============================================= */}
                        {deviceMode === "3d" && (
                            <div
                                key={`trio-${activeProject.id}`}
                                className="tab-switch-in relative mx-auto h-[265px] w-full sm:h-[355px] lg:h-[clamp(260px,42svh,380px)] xl:h-[clamp(290px,44svh,405px)] 2xl:h-[clamp(330px,48svh,455px)]"
                            >
                                {/* 1. BACK PLANE: MacBook Pro Display (16:10) */}
                                <div
                                    className="gallery-device-transition absolute right-[6%] top-[2%] z-10 w-[82%] max-w-[680px] will-change-transform sm:right-[7%] sm:w-[78%] lg:w-[min(78%,68svh)] xl:max-w-[700px] 2xl:max-w-[740px]"
                                    style={{
                                        transform:
                                            "translate3d(calc(var(--px) * -5px), calc(var(--py) * -3px), 0) perspective(1600px) rotateY(calc(-7deg + var(--px) * 2.4deg)) rotateX(calc(2deg - var(--py) * 1.6deg))",
                                    }}
                                >
                                    <Link
                                        href={liveHref}
                                        {...externalProps}
                                        data-cursor="VIEW ↗"
                                        aria-label={`Open ${activeProject.title} desktop live app`}
                                        className="group block transition-transform duration-500 ease-out hover:-translate-y-1"
                                    >
                                        <div className="gallery-pc-bezel rounded-[13px] p-[3px] sm:rounded-[17px] sm:p-[4.5px]">
                                            <div className="relative overflow-hidden rounded-[10px] bg-[#0a0f1d] sm:rounded-[13px]">
                                                {/* Browser Chrome Bar */}
                                                <div className="gallery-chrome-bar relative z-10 flex h-5 items-center justify-between px-2.5 sm:h-6 sm:px-3.5">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="h-[7px] w-[7px] rounded-full bg-rose-500/90 sm:h-2 sm:w-2" />
                                                        <span className="h-[7px] w-[7px] rounded-full bg-amber-400/90 sm:h-2 sm:w-2" />
                                                        <span className="h-[7px] w-[7px] rounded-full bg-emerald-400/90 sm:h-2 sm:w-2" />
                                                    </div>
                                                    <span className="max-w-[140px] truncate font-mono-code text-[8.5px] tracking-[0.06em] opacity-80 sm:max-w-[260px] sm:text-[9.5px]">
                                                        {host}
                                                    </span>
                                                    <span
                                                        className="inline-flex items-center gap-1 font-mono-code text-[8px] font-bold tracking-wider sm:text-[9px]"
                                                        style={{ color: isLight ? "#059669" : "#34d399" }}
                                                    >
                                                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                                                        LIVE
                                                    </span>
                                                </div>

                                                {/* Crisp 16:10 Viewport + Glass Sheen */}
                                                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0a0f1d]">
                                                    {activeProject.image && (
                                                        <Image
                                                            src={activeProject.image}
                                                            alt={`${activeProject.title} desktop view`}
                                                            fill
                                                            priority={activeIndex === 0}
                                                            sizes="(max-width: 1024px) 84vw, 48vw"
                                                            className="object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.02]"
                                                        />
                                                    )}
                                                    <div aria-hidden="true" className="gallery-glass-sheen pointer-events-none absolute inset-0" />
                                                </div>
                                            </div>
                                        </div>

                                        {/* Machined Anodized Aluminum Unibody Lip */}
                                        <div className="gallery-screen-lip mx-[-2.5%] h-[6px] rounded-b-[9px] sm:h-[8px] sm:rounded-b-[12px]" />

                                        {/* Whisper-soft reflection dissolving cleanly above the bottom index strip */}
                                        {activeProject.image && (
                                            <div
                                                aria-hidden="true"
                                                className="gallery-reflection relative mt-0.5 hidden h-5 w-full overflow-hidden rounded-b-xl sm:block lg:h-7"
                                                style={{ transform: "scaleY(-1)" }}
                                            >
                                                <Image
                                                    src={activeProject.image}
                                                    alt=""
                                                    fill
                                                    sizes="45vw"
                                                    className="object-cover object-bottom"
                                                />
                                            </div>
                                        )}
                                    </Link>
                                </div>

                                {/* 2. MID PLANE: Wide iPad Pro Landscape (4:3 · 1024×768) — Front-Left */}
                                <div
                                    className="gallery-device-transition absolute bottom-[5%] left-0 z-20 w-[41%] max-w-[335px] will-change-transform sm:bottom-[6%] sm:left-[2%] sm:w-[40%] lg:left-[4%] lg:w-[min(41%,39svh)] xl:left-[6%] xl:max-w-[340px]"
                                    style={{
                                        transform:
                                            "translate3d(calc(var(--px) * 7px), calc(var(--py) * 4px), 0) perspective(1400px) rotateY(calc(11deg + var(--px) * 3.8deg)) rotateX(calc(2deg - var(--py) * 2deg)) rotateZ(-1.6deg)",
                                    }}
                                >
                                    <button
                                        type="button"
                                        onClick={() => setDeviceMode("tab")}
                                        aria-label={`Inspect ${activeProject.shortTitle ?? activeProject.title} landscape tablet view`}
                                        data-cursor="IPAD 1024"
                                        className="group relative block w-full transition-transform duration-500 ease-out hover:-translate-y-1.5"
                                    >
                                        {/* Top hardware edge key */}
                                        <span aria-hidden="true" className="gallery-side-key absolute -top-[2px] right-[12%] h-[2.5px] w-[9%] rounded-t-sm" />
                                        <div className="gallery-tablet-bezel rounded-[11px] p-[3.5px] sm:rounded-[16px] sm:p-[5px]">
                                            <div className="relative overflow-hidden rounded-[8px] border-[2px] border-[#070b14] bg-[#0a0f1d] sm:rounded-[11.5px] sm:border-[3.5px]">
                                                {/* Subtle Landscape Front Camera Dot on top bezel */}
                                                <span
                                                    aria-hidden="true"
                                                    className="gallery-island-lens absolute left-1/2 top-[2px] z-20 h-[3px] w-[3px] -translate-x-1/2 rounded-full opacity-75 sm:h-[4px] sm:w-[4px]"
                                                />
                                                <div className="relative aspect-[4/3] w-full overflow-hidden">
                                                    <Image
                                                        src={activeProject.tabletImage || activeProject.image || ""}
                                                        alt={`${activeProject.title} landscape tablet capture (1024×768)`}
                                                        fill
                                                        sizes="(max-width: 640px) 41vw, 24vw"
                                                        className="object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                                                    />
                                                    <div aria-hidden="true" className="gallery-glass-sheen pointer-events-none absolute inset-0" />
                                                </div>
                                            </div>
                                        </div>
                                        {/* Clean hover-only hardware spec badge */}
                                        <span
                                            className="pointer-events-none absolute -bottom-5 left-3 hidden font-mono-code text-[9px] font-bold uppercase tracking-[0.16em] opacity-0 transition-opacity duration-300 group-hover:opacity-100 sm:block"
                                            style={{ color: activeAccent }}
                                        >
                                            iPad Pro &middot; 1024×768
                                        </span>
                                    </button>
                                </div>

                                {/* 3. FRONT PLANE: Flagship iPhone 16 Pro Titanium (9:19.5 · 390×844) — Front-Right */}
                                <div
                                    className="gallery-device-transition absolute bottom-[3%] right-[1%] z-30 w-[20.5%] max-w-[162px] will-change-transform sm:bottom-[4%] sm:right-[1%] sm:w-[19.5%] lg:w-[min(20%,19svh)] xl:max-w-[166px]"
                                    style={{
                                        transform:
                                            "translate3d(calc(var(--px) * 13px), calc(var(--py) * 7px), 0) perspective(1400px) rotateY(calc(-13deg + var(--px) * 5deg)) rotateX(calc(2deg - var(--py) * 2.4deg)) rotateZ(1.6deg)",
                                    }}
                                >
                                    <button
                                        type="button"
                                        onClick={() => setDeviceMode("mob")}
                                        aria-label={`Inspect ${activeProject.shortTitle ?? activeProject.title} mobile view`}
                                        data-cursor="MOB 390"
                                        className="group relative block w-full transition-transform duration-500 ease-out hover:-translate-y-2"
                                    >
                                        {/* Left Physical Titanium Keys: Action + Vol Up + Vol Down */}
                                        <span aria-hidden="true" className="gallery-side-key absolute -left-[2px] top-[15%] h-[4.5%] w-[2.5px] rounded-l-sm" />
                                        <span aria-hidden="true" className="gallery-side-key absolute -left-[2px] top-[23%] h-[8%] w-[2.5px] rounded-l-sm" />
                                        <span aria-hidden="true" className="gallery-side-key absolute -left-[2px] top-[33%] h-[8%] w-[2.5px] rounded-l-sm" />
                                        {/* Right Physical Titanium Key: Power / Side */}
                                        <span aria-hidden="true" className="gallery-side-key absolute -right-[2px] top-[25%] h-[11%] w-[2.5px] rounded-r-sm" />

                                        <div className="gallery-phone-bezel rounded-[18px] p-[2.5px] sm:rounded-[26px] sm:p-[3.5px]">
                                            <div className="relative flex flex-col overflow-hidden rounded-[15.5px] border-[2px] border-[#050811] bg-[#050811] sm:rounded-[22.5px] sm:border-[3px]">
                                                {/* Dedicated safe-area status bar so Dynamic Island never overlaps app text */}
                                                <IPhoneStatusBar bg={statusBarBg} darkText={statusBarDarkText} compact />

                                                {/* Crisp 390×844 Live Mobile Viewport */}
                                                <div className="relative aspect-[390/790] w-full overflow-hidden">
                                                    <Image
                                                        src={activeProject.mobileImage || activeProject.image || ""}
                                                        alt={`${activeProject.title} mobile capture (390×844)`}
                                                        fill
                                                        sizes="(max-width: 640px) 22vw, 13vw"
                                                        className="object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                                                    />
                                                    <div aria-hidden="true" className="gallery-glass-sheen pointer-events-none absolute inset-0" />
                                                </div>
                                            </div>
                                        </div>
                                        {/* Clean hover-only hardware spec badge */}
                                        <span
                                            className="pointer-events-none absolute -bottom-5 right-1 hidden whitespace-nowrap font-mono-code text-[9px] font-bold uppercase tracking-[0.16em] opacity-0 transition-opacity duration-300 group-hover:opacity-100 sm:block"
                                            style={{ color: activeAccent }}
                                        >
                                            Mobile &middot; 390×844
                                        </span>
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* =============================================
                            MODE: PC FOCUS (1440×900)
                            ============================================= */}
                        {deviceMode === "pc" && (
                            <div
                                key={`pc-${activeProject.id}`}
                                className="tab-switch-in mx-auto flex min-h-[265px] flex-col items-center justify-center sm:min-h-[365px] lg:min-h-[clamp(320px,50svh,445px)] xl:min-h-[clamp(360px,53svh,480px)]"
                            >
                                <div className="mb-2.5 flex w-full max-w-[740px] items-center justify-between px-1 font-mono-code text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
                                    <span>Desktop Viewport &middot; 1440×900</span>
                                    <button
                                        type="button"
                                        onClick={() => setDeviceMode("3d")}
                                        className="transition-colors hover:text-[var(--text-primary)]"
                                        style={{ color: activeAccent }}
                                    >
                                        Back to 3D Trio
                                    </button>
                                </div>
                                <Link
                                    href={liveHref}
                                    {...externalProps}
                                    data-cursor="VIEW ↗"
                                    className="group block w-full max-w-[740px] transition-transform duration-500 hover:-translate-y-1"
                                >
                                    <div className="gallery-pc-bezel rounded-[16px] p-[4px] sm:rounded-[20px] sm:p-[5px]">
                                        <div className="overflow-hidden rounded-[12px] bg-[#0a0f1d] sm:rounded-[15px]">
                                            <div className="gallery-chrome-bar flex h-6 items-center justify-between px-4 sm:h-7">
                                                <div className="flex items-center gap-1.5">
                                                    <span className="h-2 w-2 rounded-full bg-rose-500/90" />
                                                    <span className="h-2 w-2 rounded-full bg-amber-400/90" />
                                                    <span className="h-2 w-2 rounded-full bg-emerald-400/90" />
                                                </div>
                                                <span className="font-mono-code text-[10px] opacity-80">{host}</span>
                                                <span
                                                    className="font-mono-code text-[9.5px] font-bold"
                                                    style={{ color: isLight ? "#059669" : "#34d399" }}
                                                >
                                                    LIVE
                                                </span>
                                            </div>
                                            <div className="relative aspect-[16/10] w-full overflow-hidden">
                                                {activeProject.image && (
                                                    <Image
                                                        src={activeProject.image}
                                                        alt={`${activeProject.title} desktop screenshot`}
                                                        fill
                                                        sizes="(max-width: 1024px) 94vw, 56vw"
                                                        className="object-cover object-top transition-transform duration-700 group-hover:scale-[1.02]"
                                                    />
                                                )}
                                                <div aria-hidden="true" className="gallery-glass-sheen pointer-events-none absolute inset-0" />
                                            </div>
                                        </div>
                                    </div>
                                    <div className="gallery-screen-lip mx-[-2%] h-2.5 rounded-b-[12px]" />
                                </Link>
                            </div>
                        )}

                        {/* =============================================
                            MODE: TABLET FOCUS (REAL 1024×768 LANDSCAPE)
                            ============================================= */}
                        {deviceMode === "tab" && (
                            <div
                                key={`tab-${activeProject.id}`}
                                className="tab-switch-in mx-auto flex min-h-[290px] flex-col items-center justify-center sm:min-h-[385px] lg:min-h-[clamp(320px,50svh,445px)] xl:min-h-[clamp(360px,53svh,480px)]"
                            >
                                <div className="mb-2.5 flex w-full max-w-[600px] items-center justify-between px-1 font-mono-code text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
                                    <span>Real Capture &middot; iPad Pro 1024×768</span>
                                    <button
                                        type="button"
                                        onClick={() => setDeviceMode("3d")}
                                        className="transition-colors hover:text-[var(--text-primary)]"
                                        style={{ color: activeAccent }}
                                    >
                                        3D Trio
                                    </button>
                                </div>
                                <Link
                                    href={liveHref}
                                    {...externalProps}
                                    data-cursor="VIEW ↗"
                                    className="group relative block w-full max-w-[600px] transition-transform duration-500 hover:-translate-y-1"
                                >
                                    <span aria-hidden="true" className="gallery-side-key absolute -top-[2px] right-[12%] h-[3px] w-[9%] rounded-t-sm" />
                                    <div className="gallery-tablet-bezel rounded-[20px] p-[5px] sm:rounded-[24px] sm:p-[6px]">
                                        <div className="relative overflow-hidden rounded-[15px] border-[4px] border-[#070b14] bg-[#0a0f1d] sm:rounded-[18px]">
                                            <span
                                                aria-hidden="true"
                                                className="gallery-island-lens absolute left-1/2 top-1 z-20 h-1.5 w-1.5 -translate-x-1/2 rounded-full opacity-75"
                                            />
                                            <div className="relative aspect-[4/3] w-full overflow-hidden">
                                                <Image
                                                    src={activeProject.tabletImage || activeProject.image || ""}
                                                    alt={`${activeProject.title} real landscape tablet capture (1024×768)`}
                                                    fill
                                                    sizes="(max-width: 640px) 92vw, 600px"
                                                    className="object-cover object-top transition-transform duration-700 group-hover:scale-[1.02]"
                                                />
                                                <div aria-hidden="true" className="gallery-glass-sheen pointer-events-none absolute inset-0" />
                                            </div>
                                        </div>
                                    </div>
                                </Link>
                            </div>
                        )}

                        {/* =============================================
                            MODE: MOBILE FOCUS (REAL 390×844 IPHONE 16 PRO)
                            ============================================= */}
                        {deviceMode === "mob" && (
                            <div
                                key={`mob-${activeProject.id}`}
                                className="tab-switch-in mx-auto flex min-h-[380px] flex-col items-center justify-center sm:min-h-[400px] lg:min-h-[clamp(320px,50svh,445px)] xl:min-h-[clamp(360px,53svh,480px)]"
                            >
                                <div className="mb-2.5 flex items-center gap-4 font-mono-code text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
                                    <span>Real Capture &middot; Mobile 390×844</span>
                                    <button
                                        type="button"
                                        onClick={() => setDeviceMode("3d")}
                                        className="transition-colors hover:text-[var(--text-primary)]"
                                        style={{ color: activeAccent }}
                                    >
                                        3D Trio
                                    </button>
                                </div>
                                <Link
                                    href={liveHref}
                                    {...externalProps}
                                    data-cursor="VIEW ↗"
                                    className="group relative block w-[200px] transition-transform duration-500 hover:-translate-y-1 sm:w-[216px] xl:w-[228px]"
                                >
                                    <span aria-hidden="true" className="gallery-side-key absolute -left-[2.5px] top-[15%] h-[4.5%] w-[3px] rounded-l-sm" />
                                    <span aria-hidden="true" className="gallery-side-key absolute -left-[2.5px] top-[23%] h-[8%] w-[3px] rounded-l-sm" />
                                    <span aria-hidden="true" className="gallery-side-key absolute -left-[2.5px] top-[33%] h-[8%] w-[3px] rounded-l-sm" />
                                    <span aria-hidden="true" className="gallery-side-key absolute -right-[2.5px] top-[25%] h-[11%] w-[3px] rounded-r-sm" />
                                    <div className="gallery-phone-bezel rounded-[34px] p-[5px]">
                                        <div className="relative flex flex-col overflow-hidden rounded-[29px] border-[4px] border-[#050811] bg-[#050811]">
                                            <IPhoneStatusBar bg={statusBarBg} darkText={statusBarDarkText} />
                                            <div className="relative aspect-[390/790] w-full overflow-hidden">
                                                <Image
                                                    src={activeProject.mobileImage || activeProject.image || ""}
                                                    alt={`${activeProject.title} real mobile capture (390×844)`}
                                                    fill
                                                    sizes="228px"
                                                    className="object-cover object-top transition-transform duration-700 group-hover:scale-[1.02]"
                                                />
                                                <div aria-hidden="true" className="gallery-glass-sheen pointer-events-none absolute inset-0" />
                                            </div>
                                        </div>
                                    </div>
                                </Link>
                            </div>
                        )}
                    </div>
                </div>

                {/* Minimal Bottom Hairline Index — Single Clean Row Across All Shipped Builds */}
                <div
                    className={`relative z-20 mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 border-t border-[var(--border-color)] pt-2 sm:grid-cols-3 lg:mt-2.5 xl:mt-3.5 ${
                        projects.length >= 6 ? "lg:grid-cols-6" : "lg:grid-cols-5"
                    }`}
                >
                    {projects.map((project, idx) => {
                        const selected = idx === activeIndex;
                        const itemAccent = "var(--accent)";
                        const num = String(idx + 1).padStart(2, "0");
                        return (
                            <button
                                key={project.id}
                                type="button"
                                onClick={() => handleSelect(idx)}
                                aria-pressed={selected}
                                className="group relative flex min-h-[44px] flex-col items-start justify-center gap-0.5 pb-1.5 pt-1 text-left transition-opacity duration-300"
                                style={{ opacity: selected ? 1 : 0.62 }}
                            >
                                <div className="flex w-full items-center gap-2">
                                    <span
                                        className="font-poster text-[10px] font-bold"
                                        style={{ color: selected ? itemAccent : "var(--text-muted)" }}
                                    >
                                        {num}
                                    </span>
                                    <span className="truncate font-heading text-xs font-bold tracking-wide text-[var(--text-primary)] group-hover:opacity-100 sm:text-[13px]">
                                        {project.shortTitle ?? project.title.split("—")[0]?.trim()}
                                    </span>
                                </div>
                                <span className="w-full truncate font-mono-code text-[10px] text-[var(--text-muted)]">
                                    {project.tech.slice(0, 2).join(" · ")}
                                </span>
                                <span
                                    aria-hidden="true"
                                    className="mt-1 h-[2px] w-full origin-left rounded-full transition-transform duration-500"
                                    style={{
                                        backgroundColor: selected ? itemAccent : "transparent",
                                        transform: selected ? "scaleX(1)" : "scaleX(0)",
                                    }}
                                />
                            </button>
                        );
                    })}
                </div>
            </div>
        </section>
    );
};

export default Projects;
