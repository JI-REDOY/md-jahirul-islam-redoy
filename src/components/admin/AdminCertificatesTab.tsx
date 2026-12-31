"use client";

import React, { useMemo, useState } from "react";
import { Certificate, CertificateCategory } from "@/types/certificate.types";

const CATEGORIES: CertificateCategory[] = [
    "Engineering",
    "Education",
    "AI",
    "Cloud",
    "Other",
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

interface AdminCertificatesTabProps {
    certificates: Certificate[];
    dirty: boolean;
    onChange: (next: Certificate[]) => void;
    onSave: (next: Certificate[]) => Promise<void>;
    onNotify: (msg: string, tone?: "ok" | "err") => void;
}

export default function AdminCertificatesTab({
    certificates,
    dirty,
    onChange,
    onSave,
    onNotify,
}: AdminCertificatesTabProps) {
    const [selectedIdx, setSelectedIdx] = useState(0);
    const [query, setQuery] = useState("");
    const [skillInput, setSkillInput] = useState("");
    const [uploading, setUploading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [dragIdx, setDragIdx] = useState<number | null>(null);
    const [dropTarget, setDropTarget] = useState<{ idx: number; pos: "before" | "after" } | null>(null);

    const safeIdx = Math.min(selectedIdx, Math.max(0, certificates.length - 1));
    const active = certificates[safeIdx] ?? null;

    const filteredList = useMemo(() => {
        const q = query.trim().toLowerCase();
        return certificates
            .map((cert, idx) => ({ cert, idx }))
            .filter(({ cert }) => {
                if (!q) return true;
                return (
                    cert.title.toLowerCase().includes(q) ||
                    cert.issuer.toLowerCase().includes(q) ||
                    cert.year.toLowerCase().includes(q)
                );
            });
    }, [certificates, query]);

    const updateActive = (patch: Partial<Certificate>) => {
        if (!active) return;
        onChange(
            certificates.map((c, i) => (i === safeIdx ? { ...c, ...patch } : c))
        );
    };

    const handleAddNew = () => {
        const nextId = Math.max(0, ...certificates.map((c) => c.id)) + 1;
        const yr = String(new Date().getFullYear());
        const blank: Certificate = {
            id: nextId,
            title: "New Certificate",
            issuer: "Issuer Organization",
            category: "Engineering",
            issueDate: yr,
            year: yr,
            credentialId: "",
            description: "Describe the key skills or project completed for this credential.",
            skills: ["Web Development"],
            imageUrl: null,
            verifyUrl: null,
            pdfUrl: null,
            verified: true,
            featured: true,
        };
        const next = [blank, ...certificates];
        onChange(next);
        setSelectedIdx(0);
    };

    const handleDelete = (idx: number) => {
        const next = certificates.filter((_, i) => i !== idx);
        onChange(next);
        setSelectedIdx(Math.max(0, Math.min(safeIdx, next.length - 1)));
    };

    const handleMove = (idx: number, dir: -1 | 1) => {
        const target = idx + dir;
        if (target < 0 || target >= certificates.length) return;
        const next = [...certificates];
        const [item] = next.splice(idx, 1);
        next.splice(target, 0, item);
        onChange(next);
        setSelectedIdx(target);
    };

    const handleReorder = (fromIdx: number, toIdx: number, pos: "before" | "after") => {
        if (fromIdx === toIdx) return;
        const activeId = certificates[safeIdx]?.id;
        const next = [...certificates];
        const [moved] = next.splice(fromIdx, 1);
        let insertAt = pos === "after" ? toIdx + 1 : toIdx;
        if (fromIdx < insertAt) insertAt -= 1;
        insertAt = Math.max(0, Math.min(next.length, insertAt));
        if (insertAt === fromIdx) return;
        next.splice(insertAt, 0, moved);
        onChange(next);
        if (activeId !== undefined) {
            const newSelected = next.findIndex((c) => c.id === activeId);
            if (newSelected >= 0) setSelectedIdx(newSelected);
        }
        onNotify(`Moved "${moved.title}" — click Save Certificates *`);
    };

    const handleAiUpload = async (file: File | undefined, autoCreate = false) => {
        if (!file) return;
        setUploading(true);
        try {
            const fd = new FormData();
            fd.append("file", file);
            const res = await fetch("/api/admin/ai/extract-certificate", {
                method: "POST",
                body: fd,
            });
            const data = (await res.json()) as {
                ok?: boolean;
                error?: string;
                url?: string | null;
                extracted?: {
                    title: string;
                    issuer: string;
                    category: CertificateCategory;
                    issueDate: string;
                    year: string;
                    credentialId: string;
                    description: string;
                    skills: string[];
                    usedAi: boolean;
                };
            };
            if (!res.ok || !data.extracted) {
                onNotify(data.error || "Certificate upload failed.", "err");
                return;
            }
            const ex = data.extracted;
            if (autoCreate || !active) {
                const nextId = Math.max(0, ...certificates.map((c) => c.id)) + 1;
                const created: Certificate = {
                    id: nextId,
                    title: ex.title,
                    issuer: ex.issuer,
                    category: ex.category,
                    issueDate: ex.issueDate,
                    year: ex.year,
                    credentialId: ex.credentialId,
                    description: ex.description,
                    skills: ex.skills,
                    imageUrl: data.url || null,
                    verifyUrl: null,
                    pdfUrl: null,
                    verified: true,
                    featured: true,
                };
                onChange([created, ...certificates]);
                setSelectedIdx(0);
            } else {
                updateActive({
                    title: ex.title,
                    issuer: ex.issuer,
                    category: ex.category,
                    issueDate: ex.issueDate,
                    year: ex.year,
                    credentialId: ex.credentialId,
                    description: ex.description,
                    skills: ex.skills,
                    ...(data.url ? { imageUrl: data.url } : {}),
                });
            }
            onNotify(
                ex.usedAi
                    ? `Gemini Vision read "${ex.title}"! Review & click Save.`
                    : "Uploaded certificate image — fill remaining fields."
            );
        } catch {
            onNotify("Certificate AI upload error.", "err");
        } finally {
            setUploading(false);
        }
    };

    const handlePersist = async () => {
        setSaving(true);
        try {
            await onSave(certificates);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="flex h-full min-h-0 flex-col gap-4 lg:flex-row">
            {/* LEFT: Drag-and-Drop Searchable Certificates List */}
            <aside className="flex shrink-0 flex-col gap-3 rounded-[22px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)] p-3.5 lg:min-h-0 lg:w-[272px] xl:w-[288px]">
                <div className="flex items-center gap-2">
                    <label className="flex h-10 flex-1 cursor-pointer items-center justify-center rounded-xl border border-[var(--accent)]/50 bg-[var(--accent-soft)] px-3 font-heading text-xs font-bold text-accent hover:bg-[var(--accent)] hover:text-[var(--accent-fg)]">
                        {uploading ? "Reading..." : "AI Scan New"}
                        <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="hidden"
                            onChange={(e) => void handleAiUpload(e.target.files?.[0], true)}
                        />
                    </label>
                    <button
                        type="button"
                        onClick={handleAddNew}
                        className="flex h-10 items-center justify-center rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-3.5 font-heading text-xs font-bold hover:border-[var(--accent)] hover:text-accent"
                    >
                        + New
                    </button>
                </div>

                <div className="flex flex-col gap-1.5">
                    <input
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Filter certificates..."
                        className="h-10 w-full rounded-xl border border-[var(--border-color)] bg-[var(--surface-recessed)] px-3.5 text-sm outline-none focus:border-[var(--accent)]"
                    />
                    <div className="flex items-center justify-between px-1 text-[11px] text-[var(--text-muted)]">
                        <span>Drag handle to reorder</span>
                        <span className="font-mono-code font-semibold tabular-nums">{certificates.length} total</span>
                    </div>
                </div>

                <div className="studio-scroll flex min-h-0 max-h-[260px] flex-1 flex-col gap-2 overflow-y-auto pr-0.5 lg:max-h-none">
                    {filteredList.map(({ cert, idx }) => {
                        const isActive = idx === safeIdx;
                        const isDragging = dragIdx === idx;
                        const showBefore = dropTarget?.idx === idx && dropTarget.pos === "before" && dragIdx !== idx;
                        const showAfter = dropTarget?.idx === idx && dropTarget.pos === "after" && dragIdx !== idx;
                        const canDrag = !query.trim();
                        return (
                            <div
                                key={cert.id}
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
                                    if (Number.isInteger(from) && from >= 0 && from < certificates.length) {
                                        handleReorder(from, idx, pos);
                                    }
                                }}
                                onDragEnd={() => {
                                    setDragIdx(null);
                                    setDropTarget(null);
                                }}
                                className={`group relative flex items-center gap-2 rounded-2xl border p-2.5 transition-[border-color,background-color,opacity,transform] duration-150 ${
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
                                        className="flex h-8 w-5 shrink-0 cursor-grab items-center justify-center text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] active:cursor-grabbing"
                                    >
                                        <GripIcon />
                                    </span>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setSelectedIdx(idx)}
                                    className="min-w-0 flex-1 text-left"
                                >
                                    <p className="truncate font-heading text-[13.5px] font-bold text-[var(--text-primary)]">
                                        {String(idx + 1).padStart(2, "0")} &middot; {cert.title}
                                    </p>
                                    <p className="truncate text-[11.5px] text-[var(--text-muted)]">
                                        {cert.issuer} &middot; {cert.year}
                                    </p>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleDelete(idx)}
                                    title="Delete certificate"
                                    aria-label={`Delete ${cert.title}`}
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
                    className="flex h-11 shrink-0 items-center justify-center rounded-full font-heading text-sm font-bold disabled:opacity-50"
                    style={{ backgroundColor: "var(--accent)", color: "var(--accent-fg)" }}
                >
                    {saving ? "Saving..." : dirty ? "Save Certificates *" : "Save Certificates"}
                </button>
            </aside>

            {/* RIGHT: Certificate Editor + Live Preview */}
            <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[22px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)]">
                {!active ? (
                    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
                        <p className="font-heading text-lg font-bold">No certificates yet</p>
                        <p className="max-w-sm text-sm text-[var(--text-muted)]">
                            Upload a certificate image with AI Scan New — Gemini Vision fills Title, Issuer, Date, ID &amp; Skills automatically!
                        </p>
                    </div>
                ) : (
                    <div className="studio-scroll flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
                        {/* Header + Upload */}
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-color)] pb-3.5">
                            <div className="min-w-0">
                                <h2 className="truncate font-heading text-lg font-bold">{active.title}</h2>
                                <p className="truncate text-xs text-[var(--text-muted)]">
                                    #{active.id} &middot; {active.issuer} &middot; {active.issueDate}
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <div className="flex items-center gap-1 rounded-full border border-[var(--border-hover)] bg-[var(--surface-recessed)] p-1">
                                    <button
                                        type="button"
                                        disabled={safeIdx <= 0}
                                        onClick={() => handleMove(safeIdx, -1)}
                                        aria-label="Move up"
                                        className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold hover:bg-[var(--bg-card-solid)] disabled:opacity-30"
                                    >
                                        ↑
                                    </button>
                                    <button
                                        type="button"
                                        disabled={safeIdx >= certificates.length - 1}
                                        onClick={() => handleMove(safeIdx, 1)}
                                        aria-label="Move down"
                                        className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold hover:bg-[var(--bg-card-solid)] disabled:opacity-30"
                                    >
                                        ↓
                                    </button>
                                </div>
                                <button
                                    type="button"
                                    role="switch"
                                    aria-checked={active.verified}
                                    onClick={() => updateActive({ verified: !active.verified })}
                                    className="inline-flex h-9 items-center gap-2 rounded-full border px-3 text-xs font-semibold transition-colors"
                                    style={{
                                        borderColor: active.verified
                                            ? "color-mix(in srgb, #34d399 45%, transparent)"
                                            : "var(--border-hover)",
                                        backgroundColor: active.verified
                                            ? "rgba(16,185,129,0.1)"
                                            : "var(--surface-recessed)",
                                        color: active.verified ? "#34d399" : "var(--text-muted)",
                                    }}
                                >
                                    <span>Verified</span>
                                    <span
                                        aria-hidden="true"
                                        className="relative inline-flex h-4 w-7 items-center rounded-full transition-colors"
                                        style={{ backgroundColor: active.verified ? "#10b981" : "var(--border-hover)" }}
                                    >
                                        <span
                                            className="h-3 w-3 rounded-full bg-white shadow transition-transform"
                                            style={{ transform: active.verified ? "translateX(14px)" : "translateX(2px)" }}
                                        />
                                    </span>
                                </button>
                                <label className="cursor-pointer rounded-full border border-[var(--accent)]/60 bg-[var(--accent-soft)] px-4 py-2 text-xs font-bold text-accent hover:bg-[var(--accent)] hover:text-[var(--accent-fg)]">
                                    {uploading ? "Scanning..." : "Upload / AI Fill Image"}
                                    <input
                                        type="file"
                                        accept="image/png,image/jpeg,image/webp"
                                        className="hidden"
                                        onChange={(e) => void handleAiUpload(e.target.files?.[0], false)}
                                    />
                                </label>
                            </div>
                        </div>

                        {/* Live Image Preview */}
                        {active.imageUrl && (
                            <div className="relative h-44 overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[#0b0408] p-2">
                                <img
                                    src={active.imageUrl}
                                    alt={active.title}
                                    className="h-full w-full rounded-xl object-contain"
                                />
                                <button
                                    type="button"
                                    onClick={() => updateActive({ imageUrl: null })}
                                    className="absolute right-3 top-3 rounded-full bg-black/75 px-2.5 py-1 text-[11px] font-semibold text-rose-300"
                                >
                                    Use Diploma Plaque
                                </button>
                            </div>
                        )}

                        <div className="grid gap-3.5 sm:grid-cols-2">
                            <label className="flex flex-col gap-1 sm:col-span-2">
                                <span className="text-xs font-semibold text-[var(--text-secondary)]">Certificate title</span>
                                <input value={active.title} onChange={(e) => updateActive({ title: e.target.value })} className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 text-sm outline-none focus:border-[var(--accent)]" />
                            </label>
                            <label className="flex flex-col gap-1">
                                <span className="text-xs font-semibold text-[var(--text-secondary)]">Issuer</span>
                                <input value={active.issuer} onChange={(e) => updateActive({ issuer: e.target.value })} className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 text-sm outline-none focus:border-[var(--accent)]" />
                            </label>
                            <label className="flex flex-col gap-1">
                                <span className="text-xs font-semibold text-[var(--text-secondary)]">Category</span>
                                <select value={active.category} onChange={(e) => updateActive({ category: e.target.value as CertificateCategory })} className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-3 text-sm outline-none">
                                    {CATEGORIES.map((c) => (
                                        <option key={c} value={c}>{c}</option>
                                    ))}
                                </select>
                            </label>
                            <label className="flex flex-col gap-1">
                                <span className="text-xs font-semibold text-[var(--text-secondary)]">Issue date text</span>
                                <input value={active.issueDate} onChange={(e) => updateActive({ issueDate: e.target.value })} placeholder="e.g. Mar 2026" className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 text-sm outline-none focus:border-[var(--accent)]" />
                            </label>
                            <label className="flex flex-col gap-1">
                                <span className="text-xs font-semibold text-[var(--text-secondary)]">Timeline year (4 digits)</span>
                                <input value={active.year} maxLength={4} onChange={(e) => updateActive({ year: e.target.value.replace(/\D/g, "") })} placeholder="2026" className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 font-mono-code text-sm outline-none focus:border-[var(--accent)]" />
                            </label>
                            <label className="flex flex-col gap-1">
                                <span className="text-xs font-semibold text-[var(--text-secondary)]">Credential ID / Score (optional)</span>
                                <input value={active.credentialId || ""} onChange={(e) => updateActive({ credentialId: e.target.value })} placeholder="e.g. PH-2026-084" className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 font-mono-code text-sm outline-none focus:border-[var(--accent)]" />
                            </label>
                            <label className="flex flex-col gap-1">
                                <span className="text-xs font-semibold text-[var(--text-secondary)]">Verify link URL (optional)</span>
                                <input value={active.verifyUrl || ""} onChange={(e) => updateActive({ verifyUrl: e.target.value || null })} placeholder="https://..." className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 font-mono-code text-sm outline-none focus:border-[var(--accent)]" />
                            </label>
                        </div>

                        <label className="flex flex-col gap-1">
                            <span className="text-xs font-semibold text-[var(--text-secondary)]">Description</span>
                            <textarea rows={2} value={active.description} onChange={(e) => updateActive({ description: e.target.value })} className="rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] p-3.5 text-sm leading-relaxed outline-none focus:border-[var(--accent)]" />
                        </label>

                        {/* Skills Chips */}
                        <div className="flex flex-col gap-1.5">
                            <span className="text-xs font-semibold text-[var(--text-secondary)]">Skills earned</span>
                            <div className="flex flex-wrap gap-2 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-recessed)] p-2.5">
                                {active.skills.map((sk) => (
                                    <span key={sk} className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hover)] bg-[var(--bg-card-solid)] px-3 py-1 text-xs font-semibold">
                                        {sk}
                                        <button
                                            type="button"
                                            aria-label={`Remove ${sk}`}
                                            onClick={() => updateActive({ skills: active.skills.filter((x) => x !== sk) })}
                                            className="flex h-5 w-5 items-center justify-center rounded-full bg-white/10 text-[var(--text-secondary)] transition-colors hover:bg-rose-500/25 hover:text-rose-200"
                                        >
                                            <CloseIcon size={11} strokeWidth={2.6} />
                                        </button>
                                    </span>
                                ))}
                                <input
                                    value={skillInput}
                                    onChange={(e) => setSkillInput(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter") {
                                            e.preventDefault();
                                            const v = skillInput.trim();
                                            if (v && !active.skills.includes(v)) {
                                                updateActive({ skills: [...active.skills, v] });
                                            }
                                            setSkillInput("");
                                        }
                                    }}
                                    placeholder="Type skill & press Enter..."
                                    className="h-7 min-w-[140px] flex-1 bg-transparent px-2 text-xs outline-none"
                                />
                            </div>
                        </div>
                    </div>
                )}
            </section>
        </div>
    );
}
