"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Project } from "@/types/project.types";
import TiltCard3D from "./TiltCard3D";

type SubTab = "media" | "details" | "story";

const SUB_TABS: { id: SubTab; label: string }[] = [
    { id: "media", label: "Media & 3D" },
    { id: "details", label: "Details & URLs" },
    { id: "story", label: "Case Study" },
];

function CloseIcon({ size = 15, strokeWidth = 2.4 }: { size?: number; strokeWidth?: number }) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
    );
}

function GripIcon() {
    return (
        <svg width={14} height={14} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <circle cx="9" cy="5" r="1.8" />
            <circle cx="15" cy="5" r="1.8" />
            <circle cx="9" cy="12" r="1.8" />
            <circle cx="15" cy="12" r="1.8" />
            <circle cx="9" cy="19" r="1.8" />
            <circle cx="15" cy="19" r="1.8" />
        </svg>
    );
}

interface AdminProjectsTabProps {
    projects: Project[];
    dirty: boolean;
    onChange: (next: Project[]) => void;
    onSave: (next: Project[]) => Promise<void>;
    onNotify: (msg: string, tone?: "ok" | "err") => void;
}

export default function AdminProjectsTab({
    projects,
    dirty,
    onChange,
    onSave,
    onNotify,
}: AdminProjectsTabProps) {
    const [selectedIdx, setSelectedIdx] = useState(0);
    const [subTab, setSubTab] = useState<SubTab>("media");
    const [query, setQuery] = useState("");
    const [techInput, setTechInput] = useState("");
    const [showImportModal, setShowImportModal] = useState(false);

    const [githubUrl, setGithubUrl] = useState("");
    const [readmeText, setReadmeText] = useState("");
    const [importing, setImporting] = useState(false);
    const [analyzingSlot, setAnalyzingSlot] = useState<string | null>(null);
    const [readmeImages, setReadmeImages] = useState<string[]>([]);
    const [saving, setSaving] = useState(false);
    const [aiPrompt, setAiPrompt] = useState("");
    const [aiBusy, setAiBusy] = useState(false);
    const [dragIdx, setDragIdx] = useState<number | null>(null);
    const [dropTarget, setDropTarget] = useState<{ idx: number; pos: "before" | "after" } | null>(null);

    // Smooth GPU sliding underline on sub-tabs
    const tabRowRef = useRef<HTMLDivElement>(null);
    const tabBtnRefs = useRef<(HTMLButtonElement | null)[]>([]);
    const tabAnimRef = useRef(false);
    const [tabLine, setTabLine] = useState({ x: 0, w: 0, ready: false, animated: false });

    const measureTabLine = useCallback(() => {
        const idx = SUB_TABS.findIndex((t) => t.id === subTab);
        const btn = tabBtnRefs.current[idx];
        const row = tabRowRef.current;
        if (!btn || !row) return;
        const rr = row.getBoundingClientRect();
        const br = btn.getBoundingClientRect();
        setTabLine({
            x: br.left - rr.left,
            w: br.width,
            ready: true,
            animated: tabAnimRef.current,
        });
    }, [subTab]);

    useLayoutEffect(() => {
        measureTabLine();
    }, [measureTabLine]);

    useEffect(() => {
        const raf = requestAnimationFrame(() => {
            tabAnimRef.current = true;
            measureTabLine();
        });
        window.addEventListener("resize", measureTabLine);
        return () => {
            cancelAnimationFrame(raf);
            window.removeEventListener("resize", measureTabLine);
        };
    }, [measureTabLine]);

    const safeIdx = Math.min(selectedIdx, Math.max(0, projects.length - 1));
    const active = projects[safeIdx] ?? null;

    const filteredList = useMemo(() => {
        const q = query.trim().toLowerCase();
        return projects
            .map((proj, idx) => ({ proj, idx }))
            .filter(({ proj }) => {
                if (!q) return true;
                return (
                    proj.title.toLowerCase().includes(q) ||
                    (proj.shortTitle || "").toLowerCase().includes(q) ||
                    (proj.category || "").toLowerCase().includes(q) ||
                    proj.tech.some((t) => t.toLowerCase().includes(q))
                );
            });
    }, [projects, query]);

    const updateActive = (patch: Partial<Project>) => {
        if (!active) return;
        onChange(projects.map((p, i) => (i === safeIdx ? { ...p, ...patch } : p)));
    };

    const handleAddNew = () => {
        const nextId = Math.max(0, ...projects.map((p) => p.id)) + 1;
        const blank: Project = {
            id: nextId,
            title: "New Project — Web App",
            shortTitle: "New App",
            displayTitle: ["New", "App."],
            category: "Full-Stack App",
            description: "Describe what this project solves and its key highlights.",
            image: null,
            tabletImage: null,
            mobileImage: null,
            statusBarBg: "#0a0a0a",
            statusBarDarkText: false,
            tech: ["Next.js", "TypeScript", "Tailwind CSS"],
            liveUrl: null,
            githubUrl: null,
            featured: true,
            challenges: "",
            improvements: "",
        };
        const next = [...projects, blank];
        onChange(next);
        setSelectedIdx(next.length - 1);
        setSubTab("details");
    };

    const handleDuplicate = (idx: number) => {
        const orig = projects[idx];
        if (!orig) return;
        const nextId = Math.max(0, ...projects.map((p) => p.id)) + 1;
        const copy: Project = {
            ...orig,
            id: nextId,
            title: `${orig.title} (Copy)`,
            shortTitle: orig.shortTitle ? `${orig.shortTitle} Copy` : "Copy",
        };
        const next = [...projects];
        next.splice(idx + 1, 0, copy);
        onChange(next);
        setSelectedIdx(idx + 1);
        onNotify("Project duplicated — remember to Save.");
    };

    const handleDelete = (idx: number) => {
        if (projects.length <= 1) {
            onNotify("Keep at least one project in the showcase.", "err");
            return;
        }
        const next = projects.filter((_, i) => i !== idx);
        onChange(next);
        setSelectedIdx(Math.max(0, Math.min(safeIdx, next.length - 1)));
    };

    const handleMove = (idx: number, dir: -1 | 1) => {
        const target = idx + dir;
        if (target < 0 || target >= projects.length) return;
        const next = [...projects];
        const [item] = next.splice(idx, 1);
        next.splice(target, 0, item);
        onChange(next);
        setSelectedIdx(target);
    };

    const handleReorder = (fromIdx: number, toIdx: number, pos: "before" | "after") => {
        if (fromIdx === toIdx) return;
        const activeId = projects[safeIdx]?.id;
        const next = [...projects];
        const [moved] = next.splice(fromIdx, 1);
        let insertAt = pos === "after" ? toIdx + 1 : toIdx;
        if (fromIdx < insertAt) insertAt -= 1;
        insertAt = Math.max(0, Math.min(next.length, insertAt));
        if (insertAt === fromIdx) return;
        next.splice(insertAt, 0, moved);
        onChange(next);
        if (activeId !== undefined) {
            const newSelected = next.findIndex((p) => p.id === activeId);
            if (newSelected >= 0) setSelectedIdx(newSelected);
        }
        onNotify(`Moved "${moved.shortTitle || moved.title}" — click Save Projects *`);
    };

    const handleAddTech = () => {
        const clean = techInput.trim();
        if (!clean || !active) return;
        if (active.tech.some((t) => t.toLowerCase() === clean.toLowerCase())) {
            setTechInput("");
            return;
        }
        updateActive({ tech: [...active.tech, clean] });
        setTechInput("");
    };

    const handleAiImport = async () => {
        if (!githubUrl.trim() && !readmeText.trim()) {
            onNotify("Paste a GitHub repo URL or README markdown first.", "err");
            return;
        }
        setImporting(true);
        try {
            const res = await fetch("/api/admin/ai/import-readme", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ githubUrl, readmeText }),
            });
            const data = (await res.json()) as {
                ok?: boolean;
                error?: string;
                draft?: {
                    title: string;
                    shortTitle: string;
                    displayTitle: [string, string];
                    category: string;
                    description: string;
                    tech: string[];
                    liveUrl: string | null;
                    githubUrl: string | null;
                    challenges: string;
                    improvements: string;
                    readmeImages: string[];
                    usedAi: boolean;
                    note?: string;
                };
            };
            if (!res.ok || !data.draft) {
                onNotify(data.error || "Import failed.", "err");
                return;
            }
            const nextId = Math.max(0, ...projects.map((p) => p.id)) + 1;
            const created: Project = {
                id: nextId,
                title: data.draft.title,
                shortTitle: data.draft.shortTitle,
                displayTitle: data.draft.displayTitle,
                category: data.draft.category,
                description: data.draft.description,
                tech: data.draft.tech,
                liveUrl: data.draft.liveUrl,
                githubUrl: data.draft.githubUrl,
                featured: true,
                challenges: data.draft.challenges,
                improvements: data.draft.improvements,
                image: data.draft.readmeImages[0] || null,
                tabletImage: null,
                mobileImage: null,
                statusBarBg: "#0a0a0a",
                statusBarDarkText: false,
            };
            const next = [...projects, created];
            onChange(next);
            setSelectedIdx(next.length - 1);
            setReadmeImages(data.draft.readmeImages || []);
            setGithubUrl("");
            setReadmeText("");
            setShowImportModal(false);
            setSubTab("media");
            onNotify(
                data.draft.usedAi
                    ? "AI drafted project from README! Review & click Save."
                    : data.draft.note || "Draft created from README parser."
            );
        } catch {
            onNotify("Failed to import README.", "err");
        } finally {
            setImporting(false);
        }
    };

    const handleSmartScreenshot = async (
        file: File | undefined,
        slot: "auto" | "desktop" | "tablet" | "mobile" = "auto"
    ) => {
        if (!file || !active) return;
        setAnalyzingSlot(slot);
        try {
            const fd = new FormData();
            fd.append("file", file);
            fd.append("slot", slot);
            const res = await fetch("/api/admin/ai/analyze-image", {
                method: "POST",
                body: fd,
            });
            const data = (await res.json()) as {
                ok?: boolean;
                error?: string;
                asset?: { url: string };
                analysis?: {
                    device: "desktop" | "tablet" | "mobile";
                    statusBarBg: string;
                    statusBarDarkText: boolean;
                    outputDimensions: string;
                };
            };
            if (!res.ok || !data.asset || !data.analysis) {
                onNotify(data.error || "Image analysis failed.", "err");
                return;
            }
            const patch: Partial<Project> = {};
            if (data.analysis.device === "desktop") patch.image = data.asset.url;
            if (data.analysis.device === "tablet") patch.tabletImage = data.asset.url;
            if (data.analysis.device === "mobile") {
                patch.mobileImage = data.asset.url;
                patch.statusBarBg = data.analysis.statusBarBg;
                patch.statusBarDarkText = data.analysis.statusBarDarkText;
            } else if (!active.statusBarBg) {
                patch.statusBarBg = data.analysis.statusBarBg;
                patch.statusBarDarkText = data.analysis.statusBarDarkText;
            }
            updateActive(patch);
            onNotify(
                `Fitted to ${data.analysis.device.toUpperCase()} (${data.analysis.outputDimensions})`
            );
        } catch {
            onNotify("Screenshot upload failed.", "err");
        } finally {
            setAnalyzingSlot(null);
        }
    };

    const handlePersist = async () => {
        setSaving(true);
        try {
            await onSave(projects);
        } finally {
            setSaving(false);
        }
    };

    const handleAiPolish = async (target: "project_details" | "project_story") => {
        if (!active) return;
        const prompt =
            aiPrompt.trim() ||
            (target === "project_details"
                ? "Polish title, shortTitle, category and tech tags for a crisp modern portfolio."
                : "Rewrite description, engineering challenges, and roadmap into punchy recruiter-ready copy.");
        setAiBusy(true);
        try {
            const res = await fetch("/api/admin/ai/enhance", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    target,
                    instruction: prompt,
                    context: {
                        title: active.title,
                        shortTitle: active.shortTitle,
                        category: active.category,
                        tech: active.tech,
                        description: active.description,
                        challenges: active.challenges,
                        improvements: active.improvements,
                    },
                }),
            });
            const data = (await res.json()) as {
                ok?: boolean;
                error?: string;
                summary?: string;
                patch?: Partial<Project>;
            };
            if (!res.ok || !data.patch) {
                onNotify(data.error || "AI polish failed.", "err");
                return;
            }
            const p = data.patch;
            updateActive({
                ...(typeof p.title === "string" && p.title ? { title: p.title } : {}),
                ...(typeof p.shortTitle === "string" && p.shortTitle ? { shortTitle: p.shortTitle } : {}),
                ...(typeof p.category === "string" && p.category ? { category: p.category } : {}),
                ...(Array.isArray(p.tech) && p.tech.length > 0 ? { tech: p.tech.map(String) } : {}),
                ...(typeof p.description === "string" && p.description ? { description: p.description } : {}),
                ...(typeof p.challenges === "string" ? { challenges: p.challenges } : {}),
                ...(typeof p.improvements === "string" ? { improvements: p.improvements } : {}),
            });
            setAiPrompt("");
            onNotify(data.summary || "AI polished this project!");
        } catch {
            onNotify("AI polish error.", "err");
        } finally {
            setAiBusy(false);
        }
    };

    return (
        <div className="flex h-full min-h-0 flex-col gap-4 lg:flex-row">
            {/* LEFT: Drag-and-Drop Searchable Project Rail */}
            <aside className="flex shrink-0 flex-col gap-3 rounded-[22px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)] p-3.5 lg:min-h-0 lg:w-[252px] xl:w-[272px] 2xl:w-[292px]">
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setShowImportModal(true)}
                        className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--accent)]/50 bg-[var(--accent-soft)] px-3 font-heading text-xs font-bold text-accent transition-colors hover:bg-[var(--accent)] hover:text-[var(--accent-fg)]"
                    >
                        <span>AI Import</span>
                    </button>
                    <button
                        type="button"
                        onClick={handleAddNew}
                        className="flex h-10 items-center justify-center rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-3.5 font-heading text-xs font-bold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-accent"
                    >
                        + New
                    </button>
                </div>

                <div className="flex flex-col gap-1.5">
                    <input
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Filter projects..."
                        className="h-10 w-full rounded-xl border border-[var(--border-color)] bg-[var(--surface-recessed)] px-3.5 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
                    />
                    <div className="flex items-center justify-between px-1 text-[11px] text-[var(--text-muted)]">
                        <span>Drag handle to reorder</span>
                        <span className="font-mono-code font-semibold tabular-nums">{projects.length} total</span>
                    </div>
                </div>

                <div className="studio-scroll flex min-h-0 max-h-[280px] flex-1 flex-col gap-2 overflow-y-auto pr-0.5 lg:max-h-none">
                    {filteredList.map(({ proj, idx }) => {
                        const isActive = idx === safeIdx;
                        const isDragging = dragIdx === idx;
                        const showBefore = dropTarget?.idx === idx && dropTarget.pos === "before" && dragIdx !== idx;
                        const showAfter = dropTarget?.idx === idx && dropTarget.pos === "after" && dragIdx !== idx;
                        const canDrag = !query.trim();
                        return (
                            <div
                                key={proj.id}
                                draggable={canDrag}
                                onDragStart={(e) => {
                                    if (!canDrag) return;
                                    setDragIdx(idx);
                                    e.dataTransfer.effectAllowed = "move";
                                    e.dataTransfer.setData("text/plain", String(idx));
                                }}
                                onDragOver={(e) => {
                                    if (dragIdx === null || !canDrag) return;
                                    e.preventDefault();
                                    e.dataTransfer.dropEffect = "move";
                                    const rect = e.currentTarget.getBoundingClientRect();
                                    const pos = e.clientY - rect.top < rect.height / 2 ? "before" : "after";
                                    if (dropTarget?.idx !== idx || dropTarget.pos !== pos) {
                                        setDropTarget({ idx, pos });
                                    }
                                }}
                                onDragLeave={() => {
                                    setDropTarget((curr) => (curr?.idx === idx ? null : curr));
                                }}
                                onDrop={(e) => {
                                    if (!canDrag) return;
                                    e.preventDefault();
                                    const from = dragIdx ?? Number(e.dataTransfer.getData("text/plain"));
                                    const rect = e.currentTarget.getBoundingClientRect();
                                    const pos = e.clientY - rect.top < rect.height / 2 ? "before" : "after";
                                    setDragIdx(null);
                                    setDropTarget(null);
                                    if (Number.isInteger(from) && from >= 0 && from < projects.length) {
                                        handleReorder(from, idx, pos);
                                    }
                                }}
                                onDragEnd={() => {
                                    setDragIdx(null);
                                    setDropTarget(null);
                                }}
                                className={`group relative flex items-center gap-2 rounded-2xl border p-2 transition-[border-color,background-color,opacity,transform] duration-150 ${
                                    isActive
                                        ? "border-[var(--accent)] bg-[var(--accent-soft)] shadow-[0_10px_28px_-18px_var(--accent-glow)]"
                                        : "border-[var(--border-color)] bg-[var(--surface-recessed)]/70 hover:border-[var(--border-hover)]"
                                } ${isDragging ? "scale-[0.98] opacity-40" : "opacity-100"}`}
                            >
                                {showBefore && (
                                    <span
                                        aria-hidden="true"
                                        className="pointer-events-none absolute -top-[5px] left-3 right-3 h-[3px] rounded-full"
                                        style={{ backgroundColor: "var(--accent)", boxShadow: "0 0 10px var(--accent-glow)" }}
                                    />
                                )}
                                {showAfter && (
                                    <span
                                        aria-hidden="true"
                                        className="pointer-events-none absolute -bottom-[5px] left-3 right-3 h-[3px] rounded-full"
                                        style={{ backgroundColor: "var(--accent)", boxShadow: "0 0 10px var(--accent-glow)" }}
                                    />
                                )}

                                {canDrag && (
                                    <span
                                        title="Drag to reorder"
                                        className="flex h-9 w-5 shrink-0 cursor-grab items-center justify-center text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] active:cursor-grabbing"
                                    >
                                        <GripIcon />
                                    </span>
                                )}

                                <button
                                    type="button"
                                    onClick={() => setSelectedIdx(idx)}
                                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                                >
                                    <div className="relative h-11 w-14 shrink-0 overflow-hidden rounded-lg border border-[var(--border-color)] bg-black/40">
                                        {proj.image ? (
                                            <img
                                                src={proj.image}
                                                alt=""
                                                className="h-full w-full object-cover object-top"
                                            />
                                        ) : (
                                            <div className="flex h-full w-full items-center justify-center text-[10px] text-[var(--text-muted)]">
                                                No img
                                            </div>
                                        )}
                                        <span className="absolute left-1 top-1 rounded bg-black/75 px-1 font-mono-code text-[9px] font-bold text-white/90">
                                            {String(idx + 1).padStart(2, "0")}
                                        </span>
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate font-heading text-[13.5px] font-bold text-[var(--text-primary)]">
                                            {proj.shortTitle || proj.title}
                                        </p>
                                        <p className="truncate text-[11.5px] text-[var(--text-muted)]">
                                            {proj.tech.length} tech &middot; {proj.featured ? "Featured" : "Hidden"}
                                        </p>
                                    </div>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => handleDelete(idx)}
                                    title="Delete project"
                                    aria-label={`Delete ${proj.shortTitle || proj.title}`}
                                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-rose-500/35 bg-rose-500/10 text-rose-400 transition-colors hover:border-rose-400 hover:bg-rose-500/20 hover:text-rose-200"
                                >
                                    <CloseIcon size={15} strokeWidth={2.5} />
                                </button>
                            </div>
                        );
                    })}
                </div>

                <button
                    type="button"
                    disabled={saving}
                    onClick={handlePersist}
                    className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-full font-heading text-sm font-bold transition-transform hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-50"
                    style={{ backgroundColor: "var(--accent)", color: "var(--accent-fg)" }}
                >
                    {saving ? "Saving..." : dirty ? "Save Projects *" : "Save Projects"}
                </button>
            </aside>

            {/* RIGHT: One-Screen Tabbed Project Editor + 3D Hardware Stage */}
            {active && (
                <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[22px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)]">
                    {/* Header + Sliding Sub-tabs */}
                    <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--border-color)] px-5 py-3.5">
                        <div className="min-w-0">
                            <h2 className="truncate font-heading text-lg font-bold text-[var(--text-primary)]">
                                {active.shortTitle || active.title}
                            </h2>
                            <p className="truncate text-xs text-[var(--text-muted)]">
                                Project #{active.id} &middot; {active.category || "Full-Stack App"}
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <div className="flex items-center gap-1 rounded-full border border-[var(--border-hover)] bg-[var(--surface-recessed)] p-1">
                                <button
                                    type="button"
                                    disabled={safeIdx <= 0}
                                    onClick={() => handleMove(safeIdx, -1)}
                                    title="Move up"
                                    aria-label="Move project up"
                                    className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-card-solid)] hover:text-[var(--text-primary)] disabled:opacity-30"
                                >
                                    ↑
                                </button>
                                <button
                                    type="button"
                                    disabled={safeIdx >= projects.length - 1}
                                    onClick={() => handleMove(safeIdx, 1)}
                                    title="Move down"
                                    aria-label="Move project down"
                                    className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-card-solid)] hover:text-[var(--text-primary)] disabled:opacity-30"
                                >
                                    ↓
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleDuplicate(safeIdx)}
                                    title="Duplicate project"
                                    className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-card-solid)] hover:text-accent"
                                >
                                    Duplicate
                                </button>
                            </div>

                            <button
                                type="button"
                                role="switch"
                                aria-checked={active.featured}
                                onClick={() => updateActive({ featured: !active.featured })}
                                className="inline-flex h-9 items-center gap-2 rounded-full border px-3 text-xs font-semibold transition-colors"
                                style={{
                                    borderColor: active.featured
                                        ? "color-mix(in srgb, #34d399 45%, transparent)"
                                        : "var(--border-hover)",
                                    backgroundColor: active.featured
                                        ? "rgba(16,185,129,0.1)"
                                        : "var(--surface-recessed)",
                                    color: active.featured ? "#34d399" : "var(--text-muted)",
                                }}
                            >
                                <span>{active.featured ? "Featured" : "Hidden"}</span>
                                <span
                                    aria-hidden="true"
                                    className="relative inline-flex h-4 w-7 items-center rounded-full transition-colors"
                                    style={{ backgroundColor: active.featured ? "#10b981" : "var(--border-hover)" }}
                                >
                                    <span
                                        className="h-3 w-3 rounded-full bg-white shadow transition-transform"
                                        style={{ transform: active.featured ? "translateX(14px)" : "translateX(2px)" }}
                                    />
                                </span>
                            </button>
                            {active.liveUrl && (
                                <a
                                    href={active.liveUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="rounded-full border border-[var(--border-hover)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-accent"
                                >
                                    Open live ↗
                                </a>
                            )}
                        </div>
                    </div>

                    {/* Sliding Sub-Tab Bar */}
                    <div
                        ref={tabRowRef}
                        role="tablist"
                        className="relative flex shrink-0 gap-6 border-b border-[var(--border-color)] px-5"
                    >
                        {tabLine.ready && tabLine.w > 0 && (
                            <span
                                aria-hidden="true"
                                className="pointer-events-none absolute bottom-[-1px] left-0 h-[2px] rounded-full will-change-[transform,width] motion-reduce:transition-none"
                                style={{
                                    width: `${tabLine.w}px`,
                                    transform: `translate3d(${tabLine.x}px, 0, 0)`,
                                    transitionProperty: tabLine.animated ? "transform, width" : "none",
                                    transitionDuration: tabLine.animated ? "240ms" : "0ms",
                                    transitionTimingFunction: "cubic-bezier(0.23, 1, 0.32, 1)",
                                    backgroundColor: "var(--accent)",
                                }}
                            />
                        )}
                        {SUB_TABS.map((t, idx) => {
                            const selected = subTab === t.id;
                            return (
                                <button
                                    key={t.id}
                                    ref={(el) => {
                                        tabBtnRefs.current[idx] = el;
                                    }}
                                    type="button"
                                    role="tab"
                                    aria-selected={selected}
                                    onClick={() => setSubTab(t.id)}
                                    className={`relative py-3 font-heading text-sm font-semibold transition-colors ${
                                        selected
                                            ? "text-[var(--text-primary)]"
                                            : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                    }`}
                                >
                                    {t.label}
                                </button>
                            );
                        })}
                    </div>

                    {/* Active Sub-Tab Body */}
                    <div className="studio-scroll flex min-h-0 flex-1 flex-col overflow-y-auto p-5">
                        {subTab === "media" && (
                            <div key={`m-${active.id}`} className="tab-switch-in flex h-full flex-col justify-between gap-4">
                                {/* Live Interactive 3D Multi-Device Preview Stage */}
                                <TiltCard3D
                                    maxTilt={5}
                                    className="flex min-h-[260px] flex-1 items-center justify-center overflow-hidden rounded-[22px] border border-[var(--border-color)] bg-[var(--surface-recessed)] p-5"
                                >
                                    <div
                                        aria-hidden="true"
                                        className="pointer-events-none absolute inset-0"
                                        style={{
                                            background:
                                                "radial-gradient(ellipse at 50% 45%, color-mix(in srgb, var(--accent) 16%, transparent) 0%, transparent 70%)",
                                        }}
                                    />
                                    <div className="relative flex w-full max-w-[660px] items-end justify-center gap-0">
                                        {/* Desktop Frame */}
                                        <div className="relative z-10 w-[72%] overflow-hidden rounded-xl border border-white/15 bg-[#0a0f1d] shadow-[0_32px_70px_-24px_rgba(0,0,0,0.9)]">
                                            <div className="flex h-5 items-center gap-1.5 bg-[#121723] px-3">
                                                <span className="h-2 w-2 rounded-full bg-rose-500/80" />
                                                <span className="h-2 w-2 rounded-full bg-amber-400/80" />
                                                <span className="h-2 w-2 rounded-full bg-emerald-400/80" />
                                            </div>
                                            <div className="aspect-[16/10] w-full bg-[#0a0f1d]">
                                                {active.image ? (
                                                    <img
                                                        src={active.image}
                                                        alt="Desktop live preview"
                                                        className="h-full w-full object-cover object-top"
                                                    />
                                                ) : (
                                                    <div className="flex h-full items-center justify-center text-sm text-[var(--text-muted)]">
                                                        Upload desktop screenshot
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Tablet Frame Overlapping Left */}
                                        <div className="absolute -left-2 bottom-2 z-20 w-[34%] overflow-hidden rounded-xl border-2 border-white/15 bg-[#070b14] shadow-[0_24px_50px_-18px_rgba(0,0,0,0.85)]">
                                            <div className="aspect-[4/3] w-full bg-[#0a0f1d]">
                                                {active.tabletImage || active.image ? (
                                                    <img
                                                        src={active.tabletImage || active.image || ""}
                                                        alt="Tablet live preview"
                                                        className="h-full w-full object-cover object-top"
                                                    />
                                                ) : (
                                                    <div className="flex h-full items-center justify-center text-[11px] text-[var(--text-muted)]">
                                                        Tablet
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Mobile iPhone Frame Overlapping Right with Live Status Bar */}
                                        <div className="absolute bottom-1 right-0 z-30 w-[20%] min-w-[96px] overflow-hidden rounded-[18px] border-2 border-white/20 bg-[#050811] shadow-[0_24px_55px_-16px_rgba(0,0,0,0.92)]">
                                            <div
                                                className="flex h-4 items-center justify-between px-2 text-[7px] font-bold"
                                                style={{
                                                    backgroundColor: active.statusBarBg || "#0a0a0a",
                                                    color: active.statusBarDarkText ? "#0f172a" : "#f8fafc",
                                                }}
                                            >
                                                <span>9:41</span>
                                                <span className="h-2 w-7 rounded-full bg-[#050811]" />
                                                <span>100</span>
                                            </div>
                                            <div className="aspect-[390/760] w-full bg-[#0a0f1d]">
                                                {active.mobileImage || active.image ? (
                                                    <img
                                                        src={active.mobileImage || active.image || ""}
                                                        alt="Mobile live preview"
                                                        className="h-full w-full object-cover object-top"
                                                    />
                                                ) : (
                                                    <div className="flex h-full items-center justify-center text-[10px] text-[var(--text-muted)]">
                                                        Mobile
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </TiltCard3D>

                                {/* Compact Upload Controls Strip */}
                                <div className="flex flex-col gap-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                                        <div className="flex flex-wrap items-center gap-3 text-sm text-[var(--text-secondary)]">
                                            <label className="flex items-center gap-2">
                                                <span className="text-xs font-medium text-[var(--text-muted)]">
                                                    Phone status bar
                                                </span>
                                                <input
                                                    type="color"
                                                    value={
                                                        /^#[0-9a-fA-F]{6}$/.test(active.statusBarBg || "")
                                                            ? (active.statusBarBg as string)
                                                            : "#0a0a0a"
                                                    }
                                                    onChange={(e) => updateActive({ statusBarBg: e.target.value })}
                                                    className="h-8 w-8 cursor-pointer rounded-lg border border-[var(--border-hover)] bg-transparent p-0.5"
                                                />
                                                <input
                                                    type="text"
                                                    value={active.statusBarBg || "#0a0a0a"}
                                                    onChange={(e) => updateActive({ statusBarBg: e.target.value })}
                                                    className="h-8 w-24 rounded-lg border border-[var(--border-color)] bg-[var(--surface-recessed)] px-2 font-mono-code text-xs text-[var(--text-primary)]"
                                                />
                                            </label>
                                            <label className="inline-flex cursor-pointer items-center gap-2 text-xs">
                                                <input
                                                    type="checkbox"
                                                    checked={Boolean(active.statusBarDarkText)}
                                                    onChange={(e) =>
                                                        updateActive({ statusBarDarkText: e.target.checked })
                                                    }
                                                    className="h-4 w-4 accent-[var(--accent)]"
                                                />
                                                Dark icons
                                            </label>
                                        </div>

                                        <label
                                            className="cursor-pointer rounded-full px-4 py-2 font-heading text-xs font-bold transition-opacity hover:opacity-90"
                                            style={{
                                                backgroundColor: "var(--accent)",
                                                color: "var(--accent-fg)",
                                            }}
                                        >
                                            {analyzingSlot === "auto"
                                                ? "AI detecting..."
                                                : "Smart auto-fit upload"}
                                            <input
                                                type="file"
                                                accept="image/png,image/jpeg,image/webp"
                                                className="hidden"
                                                onChange={(e) =>
                                                    handleSmartScreenshot(e.target.files?.[0], "auto")
                                                }
                                            />
                                        </label>
                                    </div>

                                    <div className="grid gap-2.5 sm:grid-cols-3">
                                        {(["desktop", "tablet", "mobile"] as const).map((slot) => {
                                            const url =
                                                slot === "desktop"
                                                    ? active.image
                                                    : slot === "tablet"
                                                      ? active.tabletImage
                                                      : active.mobileImage;
                                            const spec =
                                                slot === "desktop"
                                                    ? "1440×900"
                                                    : slot === "tablet"
                                                      ? "1024×768"
                                                      : "390×844";
                                            return (
                                                <label
                                                    key={slot}
                                                    className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-3.5 py-2.5 transition-colors hover:border-[var(--accent)]"
                                                >
                                                    <div className="min-w-0">
                                                        <p className="font-heading text-sm font-semibold capitalize text-[var(--text-primary)]">
                                                            {slot}
                                                        </p>
                                                        <p className="text-xs text-[var(--text-muted)]">
                                                            {analyzingSlot === slot
                                                                ? "Uploading..."
                                                                : url
                                                                  ? `${spec} · Replace`
                                                                  : `${spec} · Upload`}
                                                        </p>
                                                    </div>
                                                    <span className="text-xs font-bold text-accent">↑</span>
                                                    <input
                                                        type="file"
                                                        accept="image/png,image/jpeg,image/webp"
                                                        className="hidden"
                                                        onChange={(e) =>
                                                            handleSmartScreenshot(
                                                                e.target.files?.[0],
                                                                slot
                                                            )
                                                        }
                                                    />
                                                </label>
                                            );
                                        })}
                                    </div>

                                    {readmeImages.length > 0 && (
                                        <div className="flex flex-wrap items-center gap-2 pt-1">
                                            <span className="text-xs text-[var(--text-muted)]">
                                                Imported README images:
                                            </span>
                                            {readmeImages.map((u, i) => (
                                                <button
                                                    key={u}
                                                    type="button"
                                                    onClick={() => updateActive({ image: u })}
                                                    className="rounded-full border border-[var(--border-hover)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-accent"
                                                >
                                                    Use Img {i + 1}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {subTab === "details" && (
                            <div key={`d-${active.id}`} className="tab-switch-in grid gap-4 sm:grid-cols-2">
                                <div
                                    data-busy={aiBusy}
                                    className="studio-ai-bar flex items-center gap-2 rounded-2xl p-2 pl-4 sm:col-span-2"
                                >
                                    <input
                                        value={aiPrompt}
                                        onChange={(e) => setAiPrompt(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                                e.preventDefault();
                                                void handleAiPolish("project_details");
                                            }
                                        }}
                                        placeholder="AI Polish details... e.g. 'Add crisp tech tags & shorter title'"
                                        className="h-9 flex-1 bg-transparent text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
                                    />
                                    <button
                                        type="button"
                                        disabled={aiBusy}
                                        onClick={() => void handleAiPolish("project_details")}
                                        className="h-9 shrink-0 rounded-full px-4 font-heading text-xs font-bold disabled:opacity-50"
                                        style={{ backgroundColor: "var(--accent)", color: "var(--accent-fg)" }}
                                    >
                                        {aiBusy ? "Polishing..." : "AI Polish"}
                                    </button>
                                </div>
                                <label className="flex flex-col gap-1.5 sm:col-span-2">
                                    <span className="text-xs font-semibold text-[var(--text-secondary)]">
                                        Full project title
                                    </span>
                                    <input
                                        value={active.title}
                                        onChange={(e) => updateActive({ title: e.target.value })}
                                        className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                                    />
                                </label>
                                <label className="flex flex-col gap-1.5">
                                    <span className="text-xs font-semibold text-[var(--text-secondary)]">
                                        Short title
                                    </span>
                                    <input
                                        value={active.shortTitle || ""}
                                        onChange={(e) => updateActive({ shortTitle: e.target.value })}
                                        className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                                    />
                                </label>
                                <label className="flex flex-col gap-1.5">
                                    <span className="text-xs font-semibold text-[var(--text-secondary)]">
                                        Category
                                    </span>
                                    <input
                                        value={active.category || ""}
                                        onChange={(e) => updateActive({ category: e.target.value })}
                                        className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                                    />
                                </label>
                                <label className="flex flex-col gap-1.5">
                                    <span className="text-xs font-semibold text-[var(--text-secondary)]">
                                        Live URL
                                    </span>
                                    <input
                                        value={active.liveUrl || ""}
                                        onChange={(e) =>
                                            updateActive({ liveUrl: e.target.value || null })
                                        }
                                        placeholder="https://..."
                                        className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 font-mono-code text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                                    />
                                </label>
                                <label className="flex flex-col gap-1.5">
                                    <span className="text-xs font-semibold text-[var(--text-secondary)]">
                                        GitHub repository URL
                                    </span>
                                    <input
                                        value={active.githubUrl || ""}
                                        onChange={(e) =>
                                            updateActive({ githubUrl: e.target.value || null })
                                        }
                                        placeholder="https://github.com/..."
                                        className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 font-mono-code text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                                    />
                                </label>

                                {/* Chip-based Tech Stack Editor */}
                                <div className="flex flex-col gap-2 sm:col-span-2">
                                    <span className="text-xs font-semibold text-[var(--text-secondary)]">
                                        Tech stack tags
                                    </span>
                                    <div className="flex flex-wrap gap-2 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-recessed)] p-3">
                                        {active.tech.map((t) => (
                                            <span
                                                key={t}
                                                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hover)] bg-[var(--bg-card-solid)] px-3 py-1 text-xs font-semibold text-[var(--text-primary)]"
                                            >
                                                {t}
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        updateActive({
                                                            tech: active.tech.filter((x) => x !== t),
                                                        })
                                                    }
                                                    className="flex h-5 w-5 items-center justify-center rounded-full bg-white/10 text-[var(--text-secondary)] transition-colors hover:bg-rose-500/25 hover:text-rose-200"
                                                    aria-label={`Remove ${t}`}
                                                >
                                                    <CloseIcon size={11} strokeWidth={2.6} />
                                                </button>
                                            </span>
                                        ))}
                                        <input
                                            value={techInput}
                                            onChange={(e) => setTechInput(e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === "Enter") {
                                                    e.preventDefault();
                                                    handleAddTech();
                                                }
                                            }}
                                            placeholder="Type & press Enter..."
                                            className="h-7 min-w-[140px] flex-1 bg-transparent px-2 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        {subTab === "story" && (
                            <div key={`s-${active.id}`} className="tab-switch-in flex h-full flex-col gap-4">
                                <div
                                    data-busy={aiBusy}
                                    className="studio-ai-bar flex items-center gap-2 rounded-2xl p-2 pl-4"
                                >
                                    <input
                                        value={aiPrompt}
                                        onChange={(e) => setAiPrompt(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                                e.preventDefault();
                                                void handleAiPolish("project_story");
                                            }
                                        }}
                                        placeholder="AI rewrite case study... e.g. 'Make challenges sound senior & concise'"
                                        className="h-9 flex-1 bg-transparent text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
                                    />
                                    <button
                                        type="button"
                                        disabled={aiBusy}
                                        onClick={() => void handleAiPolish("project_story")}
                                        className="h-9 shrink-0 rounded-full px-4 font-heading text-xs font-bold disabled:opacity-50"
                                        style={{ backgroundColor: "var(--accent)", color: "var(--accent-fg)" }}
                                    >
                                        {aiBusy ? "Writing..." : "AI Rewrite"}
                                    </button>
                                </div>
                                <label className="flex flex-col gap-1.5">
                                    <span className="text-xs font-semibold text-[var(--text-secondary)]">
                                        Overview description
                                    </span>
                                    <textarea
                                        rows={3}
                                        value={active.description}
                                        onChange={(e) => updateActive({ description: e.target.value })}
                                        className="rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] p-4 text-[14.5px] leading-relaxed text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                                    />
                                </label>
                                <div className="grid flex-1 gap-4 sm:grid-cols-2">
                                    <label className="flex flex-col gap-1.5">
                                        <span className="text-xs font-semibold text-[var(--text-secondary)]">
                                            Engineering challenges
                                        </span>
                                        <textarea
                                            rows={5}
                                            value={active.challenges || ""}
                                            onChange={(e) => updateActive({ challenges: e.target.value })}
                                            className="flex-1 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] p-4 text-[14.5px] leading-relaxed text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                                        />
                                    </label>
                                    <label className="flex flex-col gap-1.5">
                                        <span className="text-xs font-semibold text-[var(--text-secondary)]">
                                            Roadmap &amp; future improvements
                                        </span>
                                        <textarea
                                            rows={5}
                                            value={active.improvements || ""}
                                            onChange={(e) =>
                                                updateActive({ improvements: e.target.value })
                                            }
                                            className="flex-1 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] p-4 text-[14.5px] leading-relaxed text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                                        />
                                    </label>
                                </div>
                            </div>
                        )}
                    </div>
                </section>
            )}

            {/* AI GitHub / README Auto-Importer Modal */}
            {showImportModal && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Import project from GitHub or README"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setShowImportModal(false);
                    }}
                >
                    <div className="tab-switch-in w-full max-w-xl rounded-[24px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)] p-6 shadow-2xl">
                        <div className="mb-4 flex items-start justify-between gap-4">
                            <div>
                                <h3 className="font-heading text-lg font-bold text-[var(--text-primary)]">
                                    Import from GitHub or README
                                </h3>
                                <p className="mt-0.5 text-sm text-[var(--text-muted)]">
                                    Gemini reads the README and builds a ready-to-edit project draft.
                                </p>
                            </div>
                            <button
                                type="button"
                                aria-label="Close import modal"
                                onClick={() => setShowImportModal(false)}
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] text-[var(--text-primary)] transition-colors hover:border-rose-400 hover:bg-rose-500/15 hover:text-rose-300"
                            >
                                <CloseIcon size={16} strokeWidth={2.4} />
                            </button>
                        </div>

                        <div className="flex flex-col gap-3">
                            <input
                                type="url"
                                value={githubUrl}
                                onChange={(e) => setGithubUrl(e.target.value)}
                                placeholder="https://github.com/JI-REDOY/your-repo"
                                className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 font-mono-code text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                            />
                            <textarea
                                rows={5}
                                value={readmeText}
                                onChange={(e) => setReadmeText(e.target.value)}
                                placeholder="Or paste README.md markdown here..."
                                className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-recessed)] p-3.5 font-mono-code text-xs leading-relaxed text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                            />
                            <div className="mt-2 flex items-center justify-end gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => setShowImportModal(false)}
                                    className="rounded-full border border-[var(--border-hover)] px-4 py-2 text-sm font-medium text-[var(--text-secondary)]"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    disabled={importing}
                                    onClick={handleAiImport}
                                    className="rounded-full px-6 py-2 font-heading text-sm font-bold disabled:opacity-50"
                                    style={{
                                        backgroundColor: "var(--accent)",
                                        color: "var(--accent-fg)",
                                    }}
                                >
                                    {importing ? "Reading README..." : "Generate draft"}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
