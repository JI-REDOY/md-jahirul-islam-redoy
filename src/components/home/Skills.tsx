"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import AdvancedTechGlobe from "../shared/AdvancedTechGlobe";
import { iconPaths } from "../shared/SkillIconSVG";
import { usePortfolio } from "@/components/shared/PortfolioProvider";
import { Skill } from "@/types/skill.types";
import { Project } from "@/types/project.types";
import { useTheme } from "@/context/ThemeContext";

type FilterKey = "All" | Skill["category"];

const FILTERS: { key: FilterKey; label: string }[] = [
    { key: "All", label: "All" },
    { key: "Frontend", label: "Frontend" },
    { key: "Backend", label: "Backend" },
    { key: "Tools", label: "Tools" },
    { key: "AI", label: "AI" },
];

const SKILL_NOTES: Record<string, string> = {
    React: "Component architecture, hooks, Context API & responsive SPA interfaces.",
    "Next.js": "App Router, Server Components, SSR/SSG optimization & full-stack routes.",
    TypeScript: "Strict typing, clean contracts, scalable refactors & safer releases.",
    JavaScript: "Modern ES2024 logic, async API workflows & interactive DOM engineering.",
    HTML5: "Semantic document structure, accessibility landmarks & technical SEO.",
    CSS3: "Modern Grid, Flexbox, responsive systems, fluid motion & custom tokens.",
    "Tailwind CSS": "Consistent design tokens, fast UI iteration & zero-bloat stylesheets.",
    "Node.js": "REST API services, auth integration, server utilities & runtime tooling.",
    MongoDB: "Document schema design, Atlas cloud hosting, indexing & real-world CRUD.",
    Express: "Structured middleware, protected API endpoints & reliable route handlers.",
    Git: "Clean branching history, safe merges, conflict recovery & daily workflow.",
    GitHub: "Pull requests, repository organization, code reviews & deployment sync.",
    "VS Code": "Fast debugging, linting, TypeScript diagnostics & extension workflows.",
    Vercel: "Production CI/CD builds, preview deployments, env config & edge delivery.",
    Gemini: "Multimodal workflows, structured API integration, code synthesis & rapid prototyping.",
    ChatGPT: "Architecture brainstorming, debugging assistance, technical writing & prompt workflows.",
    Claude: "Deep codebase reasoning, refactors, long-context analysis & UI craft reviews.",
    Copilot: "In-editor autocomplete, boilerplate generation & faster TypeScript iteration.",
};

const TIER_LABEL = (level: number) => {
    if (level >= 88) return "Advanced";
    if (level >= 78) return "Proficient";
    return "Working";
};

function getMatchingProjects(skill: Skill, projects: Project[]): Project[] {
    const key = skill.name.toLowerCase().replace(".js", "").trim();
    const isWorkflowCore =
        key === "git" ||
        key === "github" ||
        key === "vs code" ||
        key === "vercel" ||
        key === "html5" ||
        key === "css3" ||
        key === "gemini" ||
        key === "chatgpt" ||
        key === "claude" ||
        key === "copilot";

    if (isWorkflowCore) return projects.slice(0, 4);

    return projects
        .filter((p) => p.tech.join(" ").toLowerCase().includes(key))
        .slice(0, 4);
}

function avgLevel(list: Skill[]): number {
    if (!list.length) return 0;
    return Math.round(list.reduce((sum, s) => sum + s.level, 0) / list.length);
}

const DIAL_RADIUS = 38;
const DIAL_CIRC = 2 * Math.PI * DIAL_RADIUS;
const TICK_ANGLES = Array.from({ length: 24 }, (_, i) => i * 15);

const Skills = () => {
    const { skills, projects } = usePortfolio();
    const { mode } = useTheme();
    const isLight = mode === "light";

    const [viewMode, setViewMode] = useState<"globe" | "matrix">("globe");
    const [filter, setFilter] = useState<FilterKey>("All");
    const [activeSkill, setActiveSkill] = useState<Skill>(
        () => skills.find((s) => s.name === "Next.js") ?? skills[0]
    );
    const barsRef = useRef<HTMLDivElement>(null);
    const [barsVisible, setBarsVisible] = useState(false);
    const [barAnimPct, setBarAnimPct] = useState(0);
    const [barReplayKey, setBarReplayKey] = useState(0);

    // Smooth GPU sliding pill for Globe | Matrix view switcher
    const viewRowRef = useRef<HTMLDivElement>(null);
    const viewBtnRefs = useRef<(HTMLButtonElement | null)[]>([]);
    const viewAnimatedRef = useRef(false);
    const [viewPill, setViewPill] = useState<{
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

    const measureViewPill = useCallback(() => {
        const idx = viewMode === "globe" ? 0 : 1;
        const btn = viewBtnRefs.current[idx];
        const row = viewRowRef.current;
        if (!btn || !row) return;
        const rr = row.getBoundingClientRect();
        const br = btn.getBoundingClientRect();
        setViewPill({
            x: br.left - rr.left,
            w: br.width,
            ready: true,
            animated: viewAnimatedRef.current,
        });
    }, [viewMode]);

    useLayoutEffect(() => {
        measureViewPill();
    }, [measureViewPill]);

    useEffect(() => {
        const raf = requestAnimationFrame(() => {
            viewAnimatedRef.current = true;
            measureViewPill();
        });
        const row = viewRowRef.current;
        const ro =
            row && typeof ResizeObserver !== "undefined"
                ? new ResizeObserver(measureViewPill)
                : null;
        if (row) ro?.observe(row);
        window.addEventListener("resize", measureViewPill);
        document.fonts?.ready?.then(measureViewPill);
        return () => {
            cancelAnimationFrame(raf);
            ro?.disconnect();
            window.removeEventListener("resize", measureViewPill);
        };
    }, [measureViewPill]);

    // Smooth GPU sliding pill for filter tabs
    const tabRowRef = useRef<HTMLDivElement>(null);
    const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
    const tabAnimatedRef = useRef(false);
    const [pillStyle, setPillStyle] = useState<{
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

    const measureTabPill = useCallback(() => {
        const idx = FILTERS.findIndex((f) => f.key === filter);
        const btn = tabRefs.current[idx];
        const row = tabRowRef.current;
        if (!btn || !row) return;
        const rr = row.getBoundingClientRect();
        const br = btn.getBoundingClientRect();
        setPillStyle({
            x: br.left - rr.left + row.scrollLeft,
            w: br.width,
            ready: true,
            animated: tabAnimatedRef.current,
        });
    }, [filter]);

    useLayoutEffect(() => {
        measureTabPill();
    }, [measureTabPill]);

    useEffect(() => {
        const raf = requestAnimationFrame(() => {
            tabAnimatedRef.current = true;
            measureTabPill();
        });
        const row = tabRowRef.current;
        const ro =
            row && typeof ResizeObserver !== "undefined"
                ? new ResizeObserver(measureTabPill)
                : null;
        if (row) ro?.observe(row);
        window.addEventListener("resize", measureTabPill);
        document.fonts?.ready?.then(measureTabPill);
        return () => {
            cancelAnimationFrame(raf);
            ro?.disconnect();
            window.removeEventListener("resize", measureTabPill);
        };
    }, [measureTabPill]);

    const frontend = useMemo(() => skills.filter((s) => s.category === "Frontend"), [skills]);
    const backend = useMemo(() => skills.filter((s) => s.category === "Backend"), [skills]);
    const tools = useMemo(() => skills.filter((s) => s.category === "Tools"), [skills]);
    const ai = useMemo(() => skills.filter((s) => s.category === "AI"), [skills]);

    const feAvg = useMemo(() => avgLevel(frontend), [frontend]);
    const beAvg = useMemo(() => avgLevel(backend), [backend]);
    const toolsAvg = useMemo(() => avgLevel(tools), [tools]);
    const aiAvg = useMemo(() => avgLevel(ai), [ai]);

    const disciplineBars: {
        key: Skill["category"];
        label: string;
        count: number;
        avg: number;
    }[] = useMemo(
        () => [
            { key: "Frontend", label: "Frontend", count: frontend.length, avg: feAvg },
            { key: "Backend", label: "Backend", count: backend.length, avg: beAvg },
            { key: "Tools", label: "Workflow & Deploy", count: tools.length, avg: toolsAvg },
            ...(ai.length > 0
                ? [{ key: "AI" as const, label: "AI Tools", count: ai.length, avg: aiAvg }]
                : []),
        ],
        [frontend.length, backend.length, tools.length, ai.length, feAvg, beAvg, toolsAvg, aiAvg]
    );

    // Trigger Discipline Mix 0 -> target% animation whenever section enters view
    useEffect(() => {
        const el = barsRef.current;
        if (!el || typeof IntersectionObserver === "undefined") {
            const raf = requestAnimationFrame(() => setBarsVisible(true));
            return () => cancelAnimationFrame(raf);
        }
        const io = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setBarsVisible(true);
                    io.disconnect();
                }
            },
            { threshold: 0.2 }
        );
        io.observe(el);
        return () => io.disconnect();
    }, [viewMode]);

    // Smooth 0 -> 100% eased count-up synchronized with the GPU scaleX progress bars
    useEffect(() => {
        if (!barsVisible) return;
        const reduced =
            typeof window !== "undefined" &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (reduced) {
            const raf = requestAnimationFrame(() => setBarAnimPct(1));
            return () => cancelAnimationFrame(raf);
        }

        let rafId = 0;
        const durationMs = 760;
        const startedAt = performance.now();

        const tick = (now: number) => {
            const t = Math.min(1, (now - startedAt) / durationMs);
            // Smooth cubic-out matching cubic-bezier(0.22, 1, 0.36, 1)
            const eased = 1 - Math.pow(1 - t, 3);
            setBarAnimPct(eased);
            if (t < 1) {
                rafId = requestAnimationFrame(tick);
            }
        };

        rafId = requestAnimationFrame(() => {
            setBarAnimPct(0);
            rafId = requestAnimationFrame(tick);
        });
        return () => cancelAnimationFrame(rafId);
    }, [barsVisible, barReplayKey]);

    const handleFilterChange = (next: FilterKey) => {
        setFilter(next);
        if (next === "All" || next !== filter) {
            setBarReplayKey((k) => k + 1);
        }
        if (next !== "All" && activeSkill.category !== next) {
            const firstMatch = skills.find((s) => s.category === next);
            if (firstMatch) setActiveSkill(firstMatch);
        }
    };

    const handleSpotMove = (e: React.MouseEvent<HTMLDivElement>) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
    };

    const isMutedTile = (skill: Skill) => filter !== "All" && skill.category !== filter;

    const getIconColor = (skill: Skill) => {
        const upper = skill.color.toUpperCase();
        if (upper === "#FFFFFF" || upper === "#FFF") {
            return "var(--text-primary)";
        }
        // Darken yellow slightly in light mode for crisp readability
        if (isLight && upper === "#F7DF1E") return "#CA8A04";
        return skill.color;
    };

    const relatedProjects = useMemo(
        () => getMatchingProjects(activeSkill, projects),
        [activeSkill, projects]
    );
    const activeIconPath = activeSkill.iconPath || iconPaths[activeSkill.icon];
    const dialOffset = DIAL_CIRC * (1 - activeSkill.level / 100);
    const emerald = isLight ? "#047857" : "#34D399";

    const renderTile = (skill: Skill) => {
        const path = skill.iconPath || iconPaths[skill.icon];
        const isActive = activeSkill.name === skill.name;
        const dimmed = isMutedTile(skill);
        const iconColor = getIconColor(skill);
        const shortName = skill.name === "Tailwind CSS" ? "Tailwind" : skill.name;

        return (
            <button
                key={skill.name}
                type="button"
                data-active={isActive}
                aria-pressed={isActive}
                onClick={() => setActiveSkill(skill)}
                onMouseEnter={() => {
                    if (window.matchMedia("(pointer: fine)").matches && !dimmed) {
                        setActiveSkill(skill);
                    }
                }}
                className={`skill-keycap group flex h-[74px] w-full flex-col justify-between overflow-hidden rounded-[16px] p-2.5 text-left sm:h-[74px] sm:p-3 ${
                    dimmed ? "opacity-30 hover:opacity-75" : "opacity-100"
                }`}
            >
                {/* Top row: real brand icon + numeric proficiency */}
                <div className="flex w-full items-start justify-between gap-2">
                    <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--border-color)] transition-colors"
                        style={{
                            backgroundColor: isActive
                                ? "var(--accent-soft)"
                                : "var(--surface-recessed)",
                            borderColor: isActive ? "color-mix(in srgb, var(--accent) 45%, transparent)" : undefined,
                        }}
                    >
                        {path ? (
                            <svg
                                width={16}
                                height={16}
                                viewBox="0 0 24 24"
                                style={{ fill: iconColor }}
                                aria-hidden="true"
                            >
                                <path d={path} />
                            </svg>
                        ) : (
                            <span
                                className="font-heading text-[10px] font-extrabold leading-none tracking-tight"
                                style={{ color: iconColor }}
                                aria-hidden="true"
                            >
                                {skill.name.slice(0, 2).toUpperCase()}
                            </span>
                        )}
                    </span>

                    <span
                        className="font-mono-code text-[10.5px] font-bold tabular-nums transition-colors"
                        style={{
                            color: isActive ? "var(--accent)" : "var(--text-muted)",
                        }}
                    >
                        {skill.level}%
                    </span>
                </div>

                {/* Bottom row: crisp name + subtle bottom meter */}
                <div className="flex w-full flex-col gap-1.5">
                    <span className="truncate font-heading text-[12.5px] font-bold tracking-tight text-[var(--text-primary)]">
                        {shortName}
                    </span>
                    <div className="h-[2px] w-full overflow-hidden rounded-full bg-[var(--border-color)]">
                        <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                                width: `${skill.level}%`,
                                backgroundColor: isActive
                                    ? "var(--accent)"
                                    : isLight
                                      ? "rgba(15, 23, 42, 0.34)"
                                      : "rgba(226, 232, 240, 0.36)",
                            }}
                        />
                    </div>
                </div>
            </button>
        );
    };

    const renderShelfHeader = (
        label: string,
        count: number,
        avg: number,
        key: Skill["category"]
    ) => {
        const dim = filter !== "All" && filter !== key;
        // Subtle subtle shelf label height so right card aligns cleanly
        return (
            <div
                className={`mb-2 flex h-4 items-center justify-between gap-3 transition-opacity duration-200 ${
                    dim ? "opacity-35" : "opacity-100"
                }`}
            >
                <div className="flex items-center gap-2">
                    <span className="font-mono-code text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--text-primary)]">
                        {label}
                    </span>
                    <span className="font-mono-code text-[9.5px] font-semibold tabular-nums text-[var(--text-muted)]">
                        {String(count).padStart(2, "0")}
                    </span>
                </div>
                <span className="font-mono-code text-[9.5px] font-semibold uppercase tracking-[0.14em] tabular-nums text-[var(--text-muted)]">
                    Avg {avg}%
                </span>
            </div>
        );
    };

    return (
        <section
            id="skills"
            aria-labelledby="skills-heading"
            className="skills-bp-grid relative flex scroll-mt-[78px] flex-col justify-center overflow-x-clip pb-8 pt-8 sm:scroll-mt-[80px] sm:pb-10 sm:pt-10 lg:min-h-[calc(100svh-88px)] lg:scroll-mt-[86px] lg:pb-4 lg:pt-4 xl:pb-5 xl:pt-5"
        >
            {/* Soft studio wash (rich in Light, whisper-subtle in Dark) */}
            <div
                aria-hidden="true"
                className="studio-ambient-wash pointer-events-none absolute right-[16%] top-[44%] z-0 h-[520px] w-[640px] -translate-y-1/2 rounded-full"
                style={{
                    background: `radial-gradient(ellipse at center, color-mix(in srgb, var(--accent) ${isLight ? 10 : 12}%, transparent) 0%, transparent 70%)`,
                }}
            />

            <div className="container-studio relative z-10 flex w-full flex-col gap-5 lg:gap-5 xl:gap-6">
                {/* =========================================================
                    1. CLEAN ARCHITECTURAL MASTHEAD + SLIDING FILTER TABS
                    ========================================================= */}
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end lg:gap-6">
                    <div className="flex flex-col gap-1.5">
                        <div className="flex flex-wrap items-center gap-3">
                            <span className="font-mono-code text-[10.5px] font-semibold uppercase tracking-[0.26em] text-accent">
                                02 / Technical Stack
                            </span>
                            <span className="font-mono-code text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                {skills.length} technologies &middot; {projects.length} live apps
                            </span>
                        </div>
                        <h2
                            id="skills-heading"
                            className="font-heading text-3xl font-extrabold leading-[1.06] tracking-tight text-[var(--text-primary)] sm:text-4xl lg:text-[2.45rem] xl:text-[2.85rem]"
                        >
                            Tools behind every release.
                        </h2>
                    </div>

                    {/* Controls: View Mode Switcher + GPU Sliding-Pill Category Filter */}
                    <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:flex-nowrap">
                        <div
                            ref={viewRowRef}
                            role="group"
                            aria-label="Switch skills view mode"
                            className="relative inline-flex items-center gap-0.5 rounded-full border border-[var(--border-hover)] bg-[var(--bg-card-solid)]/80 p-1 backdrop-blur-md"
                        >
                            {viewPill.ready && viewPill.w > 0 && (
                                <span
                                    aria-hidden="true"
                                    className="pointer-events-none absolute bottom-1 top-1 left-0 rounded-full bg-[var(--accent)] will-change-[transform,width] motion-reduce:transition-none"
                                    style={{
                                        width: `${viewPill.w}px`,
                                        transform: `translate3d(${viewPill.x}px, 0, 0)`,
                                        transitionProperty: viewPill.animated
                                            ? "transform, width"
                                            : "none",
                                        transitionDuration: viewPill.animated ? "260ms" : "0ms",
                                        transitionTimingFunction:
                                            "cubic-bezier(0.23, 1, 0.32, 1)",
                                    }}
                                />
                            )}
                            <button
                                ref={(el) => {
                                    viewBtnRefs.current[0] = el;
                                }}
                                type="button"
                                aria-pressed={viewMode === "globe"}
                                onClick={() => setViewMode("globe")}
                                className="relative z-10 inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 py-1 font-mono-code text-[10px] font-bold uppercase tracking-[0.11em] transition-[color,transform] duration-200 active:scale-[0.97]"
                                style={{
                                    backgroundColor:
                                        viewMode === "globe" && !viewPill.ready
                                            ? "var(--accent)"
                                            : "transparent",
                                    color:
                                        viewMode === "globe"
                                            ? "var(--accent-fg)"
                                            : "var(--text-secondary)",
                                }}
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <circle cx="12" cy="12" r="10" />
                                    <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
                                    <path d="M2 12h20" />
                                </svg>
                                Globe
                            </button>
                            <button
                                ref={(el) => {
                                    viewBtnRefs.current[1] = el;
                                }}
                                type="button"
                                aria-pressed={viewMode === "matrix"}
                                onClick={() => setViewMode("matrix")}
                                className="relative z-10 inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 py-1 font-mono-code text-[10px] font-bold uppercase tracking-[0.11em] transition-[color,transform] duration-200 active:scale-[0.97]"
                                style={{
                                    backgroundColor:
                                        viewMode === "matrix" && !viewPill.ready
                                            ? "var(--accent)"
                                            : "transparent",
                                    color:
                                        viewMode === "matrix"
                                            ? "var(--accent-fg)"
                                            : "var(--text-secondary)",
                                }}
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <rect width="7" height="7" x="3" y="3" rx="1.5" />
                                    <rect width="7" height="7" x="14" y="3" rx="1.5" />
                                    <rect width="7" height="7" x="14" y="14" rx="1.5" />
                                    <rect width="7" height="7" x="3" y="14" rx="1.5" />
                                </svg>
                                Matrix
                            </button>
                        </div>

                        {/* GPU Sliding-Pill Category Switcher */}
                        <div
                            ref={tabRowRef}
                            role="tablist"
                            aria-label="Filter skills by category"
                            className="scrollbar-hide relative inline-flex w-fit max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-[var(--border-hover)] bg-[var(--bg-card-solid)]/90 p-1 sm:backdrop-blur-sm"
                        >
                        {pillStyle.ready && pillStyle.w > 0 && (
                            <span
                                aria-hidden="true"
                                className="pointer-events-none absolute bottom-1 top-1 rounded-full bg-[var(--accent)] will-change-[transform,width] motion-reduce:transition-none"
                                style={{
                                    left: 0,
                                    width: `${pillStyle.w}px`,
                                    transform: `translate3d(${pillStyle.x}px, 0, 0)`,
                                    transitionProperty: pillStyle.animated
                                        ? "transform, width"
                                        : "none",
                                    transitionDuration: pillStyle.animated ? "260ms" : "0ms",
                                    transitionTimingFunction:
                                        "cubic-bezier(0.23, 1, 0.32, 1)",
                                }}
                            />
                        )}
                        {FILTERS.map((item, idx) => {
                            const active = filter === item.key;
                            return (
                                <button
                                    key={item.key}
                                    ref={(el) => {
                                        tabRefs.current[idx] = el;
                                    }}
                                    type="button"
                                    role="tab"
                                    aria-selected={active}
                                    onClick={() => handleFilterChange(item.key)}
                                    className="relative z-10 min-h-[34px] shrink-0 rounded-full px-2.5 py-1 font-mono-code text-[9.5px] font-bold uppercase tracking-[0.08em] transition-[color,transform] duration-200 active:scale-[0.97] sm:px-3.5 sm:text-[10.5px] sm:tracking-[0.11em]"
                                    style={{
                                        backgroundColor:
                                            active && !pillStyle.ready
                                                ? "var(--accent)"
                                                : "transparent",
                                        color: active
                                            ? "var(--accent-fg)"
                                            : "var(--text-secondary)",
                                    }}
                                >
                                    {item.label}
                                </button>
                            );
                        })}
                        </div>
                    </div>
                </div>

                {/* =========================================================
                    2. EQUAL-EDGE 12-COL SPLIT:
                       LEFT (7 cols) — Advanced 3D Constellation Globe OR Keycap Shelves
                       RIGHT (5 cols) — Precision Dial & Live Proof Inspector
                    ========================================================= */}
                <div className="grid items-stretch gap-5 lg:grid-cols-12 lg:gap-6">
                    {/* LEFT: Dual-Mode Stage (Globe or Matrix) */}
                    <div className="flex min-w-0 flex-col lg:col-span-7">
                        {viewMode === "globe" ? (
                            <div key="skills-globe" className="tab-switch-in flex w-full">
                                <AdvancedTechGlobe
                                    skills={skills}
                                    projects={projects}
                                    activeSkill={activeSkill}
                                    filterCategory={filter}
                                    onSelectSkill={setActiveSkill}
                                />
                            </div>
                        ) : (
                        <div key="skills-matrix" className="tab-switch-in flex h-full flex-col justify-between gap-3 xl:gap-3.5">
                        {/* Shelf 1: Frontend (4×2 rectangular grid with quiet Avg capstone tile) */}
                        <div>
                            {renderShelfHeader("Frontend", frontend.length, feAvg, "Frontend")}
                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-2.5">
                                {frontend.map((s) => renderTile(s))}

                                {/* Balanced 8th Capstone Summary Slot */}
                                <div
                                    aria-hidden="true"
                                    className={`flex h-[74px] flex-col justify-between rounded-[16px] border border-dashed border-[var(--border-hover)] p-2.5 sm:h-[74px] ${
                                        filter !== "All" && filter !== "Frontend"
                                            ? "opacity-25"
                                            : "opacity-100"
                                    }`}
                                    style={{
                                        backgroundColor: "var(--surface-recessed)",
                                    }}
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="font-mono-code text-[8.5px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
                                            UI Focus
                                        </span>
                                        <span
                                            className="h-1.5 w-1.5 rounded-full"
                                            style={{ backgroundColor: emerald }}
                                        />
                                    </div>
                                    <div className="flex flex-col gap-0.5">
                                        <p className="font-heading text-[17px] font-extrabold leading-none tabular-nums text-[var(--text-primary)]">
                                            {feAvg}%
                                        </p>
                                        <p className="font-mono-code text-[8.5px] leading-none uppercase tracking-[0.12em] text-[var(--text-muted)]">
                                            {frontend.length} core tools
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Shelf 2: Backend (3 wide flush tiles; Express spans 2 cols on mobile for flush rectangle) */}
                        <div>
                            {renderShelfHeader("Backend & Database", backend.length, beAvg, "Backend")}
                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-2.5">
                                {backend.map((s, idx) => (
                                    <div
                                        key={s.name}
                                        className={idx === 2 ? "col-span-2 sm:col-span-1" : ""}
                                    >
                                        {renderTile(s)}
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Shelf 3: Workflow & Deploy (4 flush tiles) */}
                        <div>
                            {renderShelfHeader("Workflow & Deploy", tools.length, toolsAvg, "Tools")}
                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-2.5">
                                {tools.map((s) => renderTile(s))}
                            </div>
                        </div>

                        {/* Shelf 4: AI Tools (4 flush tiles) */}
                        {ai.length > 0 && (
                        <div>
                            {renderShelfHeader("AI Tools", ai.length, aiAvg, "AI")}
                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-2.5">
                                {ai.map((s) => renderTile(s))}
                            </div>
                        </div>
                        )}
                        </div>
                        )}
                    </div>

                    {/* RIGHT: Precision Dial & Live Proof Dossier (flush in both Globe & Matrix modes) */}
                    <div className={`flex min-w-0 flex-col lg:col-span-5 ${viewMode === "matrix" ? "lg:pt-[24px]" : "lg:min-h-[492px]"}`}>
                        <div
                            onMouseMove={handleSpotMove}
                            className="about-spotlight-row flex w-full flex-1 flex-col justify-between rounded-[24px] border border-[var(--border-hover)] p-5 sm:p-6"
                            style={
                                {
                                    "--spot-color": isLight
                                        ? "color-mix(in srgb, var(--accent) 9%, transparent)"
                                        : "color-mix(in srgb, var(--accent) 14%, transparent)",
                                    backgroundColor: "var(--bg-card-solid)",
                                    boxShadow: isLight
                                        ? "0 24px 60px -30px rgba(15, 23, 42, 0.18)"
                                        : "0 30px 70px -34px rgba(0, 0, 0, 0.85)",
                                } as React.CSSProperties
                            }
                        >
                            {/* Top: Skill Identity + Braun-inspired SVG Precision Gauge */}
                            <div
                                key={activeSkill.name}
                                className="tab-switch-in relative z-10 flex items-center justify-between gap-4 border-b border-[var(--border-color)] pb-4"
                            >
                                <div className="flex min-w-0 flex-col gap-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="rounded-full border border-[var(--border-color)] bg-[var(--surface-recessed)] px-2.5 py-0.5 font-mono-code text-[9px] font-bold uppercase tracking-[0.16em] text-accent">
                                            {activeSkill.category}
                                        </span>
                                        <span className="font-mono-code text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                            {TIER_LABEL(activeSkill.level)}
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-2.5">
                                        {activeIconPath ? (
                                            <svg
                                                width={22}
                                                height={22}
                                                viewBox="0 0 24 24"
                                                className="shrink-0"
                                                style={{ fill: getIconColor(activeSkill) }}
                                                aria-hidden="true"
                                            >
                                                <path d={activeIconPath} />
                                            </svg>
                                        ) : (
                                            <span
                                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hover)] bg-[var(--surface-recessed)] font-heading text-[11px] font-extrabold"
                                                style={{ color: getIconColor(activeSkill) }}
                                                aria-hidden="true"
                                            >
                                                {activeSkill.name.slice(0, 2).toUpperCase()}
                                            </span>
                                        )}
                                        <h3 className="truncate font-heading text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
                                            {activeSkill.name}
                                        </h3>
                                    </div>

                                    <p className="max-w-[34ch] text-[13px] leading-snug text-[var(--text-secondary)]">
                                        {SKILL_NOTES[activeSkill.name] ??
                                            "Used across full-stack production deployments."}
                                    </p>
                                </div>

                                {/* Precision Circular SVG Dial */}
                                <div className="relative flex h-[92px] w-[92px] shrink-0 items-center justify-center sm:h-[98px] sm:w-[98px]">
                                    <svg
                                        viewBox="0 0 96 96"
                                        className="h-full w-full -rotate-90"
                                        aria-hidden="true"
                                    >
                                        {/* Precision tick marks */}
                                        {TICK_ANGLES.map((deg) => (
                                            <line
                                                key={deg}
                                                x1="48"
                                                y1="3"
                                                x2="48"
                                                y2={deg % 90 === 0 ? "7" : "5.5"}
                                                stroke="var(--border-hover)"
                                                strokeWidth={deg % 90 === 0 ? "1.3" : "0.9"}
                                                transform={`rotate(${deg} 48 48)`}
                                            />
                                        ))}
                                        {/* Track */}
                                        <circle
                                            cx="48"
                                            cy="48"
                                            r={DIAL_RADIUS}
                                            fill="none"
                                            stroke="var(--border-color)"
                                            strokeWidth="5"
                                        />
                                        {/* Active value arc */}
                                        <circle
                                            cx="48"
                                            cy="48"
                                            r={DIAL_RADIUS}
                                            fill="none"
                                            stroke="var(--accent)"
                                            strokeWidth="5"
                                            strokeLinecap="round"
                                            strokeDasharray={DIAL_CIRC}
                                            strokeDashoffset={dialOffset}
                                            className="skill-dial-arc"
                                        />
                                    </svg>
                                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                                        <span className="font-heading text-xl font-extrabold leading-none tabular-nums text-[var(--text-primary)]">
                                            {activeSkill.level}
                                            <span className="text-[11px] font-bold text-accent">
                                                %
                                            </span>
                                        </span>
                                        <span className="mt-0.5 font-mono-code text-[8px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
                                            Level
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Middle: Discipline Balance Micro-Bars (GPU 0 -> target% animated + clickable!) */}
                            <div ref={barsRef} className="relative z-10 my-3 flex flex-col gap-2">
                                <div className="mb-0.5 flex items-center justify-between font-mono-code text-[9px] font-bold uppercase tracking-[0.18em] text-[var(--text-muted)]">
                                    <span>Discipline Mix</span>
                                    <span className="opacity-70">Click to filter</span>
                                </div>
                                {disciplineBars.map((bar, idx) => {
                                    const active = filter === "All" || filter === bar.key;
                                    const displayAvg = Math.round(bar.avg * barAnimPct);
                                    const scaleTarget = (bar.avg * barAnimPct) / 100;
                                    return (
                                        <button
                                            key={bar.key}
                                            type="button"
                                            onClick={() => handleFilterChange(bar.key)}
                                            className="group flex flex-col gap-1 text-left"
                                        >
                                            <div className="flex items-center justify-between font-mono-code text-[10px]">
                                                <span
                                                    className={`font-semibold uppercase tracking-[0.14em] transition-colors ${
                                                        active
                                                            ? "text-[var(--text-primary)]"
                                                            : "text-[var(--text-muted)] group-hover:text-[var(--text-primary)]"
                                                    }`}
                                                >
                                                    {bar.label}{" "}
                                                    <span className="opacity-65">({bar.count})</span>
                                                </span>
                                                <span
                                                    className="font-bold tabular-nums"
                                                    style={{
                                                        color: active
                                                            ? "var(--accent)"
                                                            : "var(--text-secondary)",
                                                    }}
                                                >
                                                    {displayAvg}%
                                                </span>
                                            </div>
                                            <div className="h-[4px] w-full overflow-hidden rounded-full bg-[var(--surface-recessed)]">
                                                <div
                                                    className="h-full w-full origin-left rounded-full transition-colors duration-200 will-change-transform"
                                                    style={{
                                                        transform: `scaleX(${Math.min(1, Math.max(0, scaleTarget)).toFixed(4)})`,
                                                        transitionDelay: `${idx * 25}ms`,
                                                        backgroundColor: active
                                                            ? "var(--accent)"
                                                            : isLight
                                                              ? "rgba(15, 23, 42, 0.25)"
                                                              : "rgba(226, 232, 240, 0.28)",
                                                    }}
                                                />
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Bottom: Live Production Proof Thumbnails */}
                            <div className="relative z-10 border-t border-[var(--border-color)] pt-3.5">
                                <div className="mb-2.5 flex items-center justify-between gap-2">
                                    <span className="font-mono-code text-[9.5px] font-bold uppercase tracking-[0.18em] text-[var(--text-muted)]">
                                        Shipped in production
                                    </span>
                                    <span className="font-mono-code text-[9.5px] font-semibold tabular-nums text-accent">
                                        {relatedProjects.length} live app
                                        {relatedProjects.length === 1 ? "" : "s"}
                                    </span>
                                </div>

                                <div
                                    className={`grid gap-2 ${
                                        relatedProjects.length === 1
                                            ? "grid-cols-1"
                                            : "grid-cols-1 sm:grid-cols-2"
                                    }`}
                                >
                                    {relatedProjects.map((project) => (
                                        <a
                                            key={project.id}
                                            href={project.liveUrl ?? "#projects"}
                                            target={project.liveUrl ? "_blank" : undefined}
                                            rel={project.liveUrl ? "noreferrer" : undefined}
                                            className="group flex items-center gap-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--surface-recessed)] p-1.5 pr-2.5 transition-all hover:border-[var(--accent)]"
                                        >
                                            <div className="relative h-9 w-14 shrink-0 overflow-hidden rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)]">
                                                {project.image && (
                                                    <Image
                                                        src={project.image}
                                                        alt={`${project.shortTitle ?? project.title} preview`}
                                                        fill
                                                        sizes="56px"
                                                        className="object-cover object-top transition-transform duration-300 group-hover:scale-105"
                                                    />
                                                )}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <p className="truncate font-heading text-[11.5px] font-bold leading-tight text-[var(--text-primary)] group-hover:text-accent">
                                                    {project.shortTitle ??
                                                        project.title.split("—")[0]?.trim()}
                                                </p>
                                                <p className="truncate font-mono-code text-[9px] text-[var(--text-muted)]">
                                                    {project.category}
                                                </p>
                                            </div>
                                            <span
                                                aria-hidden="true"
                                                className="shrink-0 text-[11px] text-[var(--text-muted)] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent"
                                            >
                                                ↗
                                            </span>
                                        </a>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default Skills;
