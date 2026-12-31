"use client";

import React, { useEffect, useRef, useState } from "react";
import { iconPaths } from "@/components/shared/SkillIconSVG";

export interface ChatMsg {
    id: string;
    role: "user" | "assistant";
    text: string;
    timestamp: string;
    actionType?:
        | "none"
        | "update_bio"
        | "add_skill"
        | "add_skills"
        | "update_skill"
        | "remove_skill"
        | "add_project"
        | "update_project"
        | "update_brand"
        | "update_theme"
        | "add_experience"
        | "add_education"
        | "add_contact";
    draft?: Record<string, unknown> | null;
    applied?: boolean;
    dismissed?: boolean;
}

interface AdminChatDockProps {
    messages: ChatMsg[];
    busy: boolean;
    mode: "dock" | "full";
    onSend: (text: string) => void;
    onApplyDraft: (msg: ChatMsg) => void;
    onDismissDraft: (msgId: string) => void;
    onClear: () => void;
    onToggleExpand?: () => void;
    onClose?: () => void;
}

const STARTER_PROMPTS = [
    {
        label: "Rewrite Bio",
        text: "Amar bio ta international remote Full-Stack job er jonno aro sharp kore draft dew",
    },
    {
        label: "Add PostgreSQL",
        text: "PostgreSQL 75% Backend skill add korar draft dew",
    },
    {
        label: "Add Project",
        text: "Notun project 'Bechedaw' add korar ready card banaw — React, Next.js, MongoDB marketplace app",
    },
    {
        label: "Polish Project #1",
        text: "NihongoBD project er challenges ar roadmap aro strong kore draft dew",
    },
    {
        label: "Default Theme",
        text: "Default visitor theme Matcha Cream (light mode) set kore dew",
    },
    {
        label: "Portfolio Audit",
        text: "Amar current portfolio dekhe 3 ta high-impact improvement suggest koro",
    },
];

function GeminiAvatar() {
    return (
        <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] text-accent shadow-[0_0_16px_-6px_var(--accent-glow)]"
        >
            <svg width={15} height={15} viewBox="0 0 24 24" fill="currentColor">
                <path d={iconPaths.googlegemini} />
            </svg>
        </span>
    );
}

function UserAvatar() {
    return (
        <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl font-heading text-[11px] font-extrabold tracking-tight"
            style={{
                backgroundColor: "var(--accent)",
                color: "var(--accent-fg)",
            }}
        >
            JR
        </span>
    );
}

function DraftPreviewCard({
    msg,
    onApply,
    onDismiss,
}: {
    msg: ChatMsg;
    onApply: () => void;
    onDismiss: () => void;
}) {
    if (!msg.draft || !msg.actionType || msg.actionType === "none" || msg.dismissed) {
        return null;
    }

    const d = msg.draft;
    const isSkills = msg.actionType === "add_skills" || msg.actionType === "add_skill";
    const isUpdateSkill = msg.actionType === "update_skill";
    const isRemoveSkill = msg.actionType === "remove_skill";
    const isBio = msg.actionType === "update_bio";
    const isAddProj = msg.actionType === "add_project";
    const isProj = msg.actionType === "update_project";
    const isBrand = msg.actionType === "update_brand";
    const isTheme = msg.actionType === "update_theme";
    const isExp = msg.actionType === "add_experience";
    const isEdu = msg.actionType === "add_education";
    const isContact = msg.actionType === "add_contact";

    const skillList: Record<string, unknown>[] = isSkills
        ? Array.isArray(d.skills)
            ? (d.skills as Record<string, unknown>[])
            : [d]
        : [];

    const draftTitle = isBio
        ? "Bio update draft"
        : isSkills
          ? `${skillList.length} skill${skillList.length === 1 ? "" : "s"} ready (with icons)`
          : isUpdateSkill
            ? `Update skill: ${String(d.name || "")}`
            : isRemoveSkill
              ? `Remove skill: ${String(d.name || "")}`
              : isAddProj
                ? `New project: ${String(d.shortTitle || d.title || "Untitled")}`
                : isProj
                  ? `Project #${String(d.id ?? "")} update`
                  : isBrand
                    ? "Brand copy draft"
                    : isTheme
                      ? "Default visitor theme"
                      : isExp
                      ? "New experience entry"
                      : isEdu
                        ? "New education entry"
                        : isContact
                          ? "New contact channel"
                          : "Suggested update";

    return (
        <div className="mt-3 overflow-hidden rounded-2xl border border-[var(--accent)]/35 bg-[var(--surface-recessed)]">
            <div className="flex items-center justify-between border-b border-[var(--border-color)] px-3.5 py-2">
                <span className="font-heading text-xs font-semibold text-accent">
                    {draftTitle}
                </span>
                {msg.applied && (
                    <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-400">
                        Applied
                    </span>
                )}
            </div>

            <div className="p-3.5 text-[13px] leading-relaxed text-[var(--text-primary)]">
                {isBio && (
                    <div className="flex flex-col gap-2">
                        {typeof d.bio1 === "string" && (
                            <p className="rounded-xl bg-[var(--bg-card-solid)] p-2.5 text-[13px] text-[var(--text-secondary)]">
                                {d.bio1}
                            </p>
                        )}
                        {typeof d.bio2 === "string" && (
                            <p className="rounded-xl bg-[var(--bg-card-solid)] p-2.5 text-[13px] text-[var(--text-secondary)]">
                                {d.bio2}
                            </p>
                        )}
                    </div>
                )}

                {isTheme && (
                    <div className="flex flex-wrap gap-2 rounded-xl bg-[var(--bg-card-solid)] p-3 text-[12.5px]">
                        {typeof d.mode === "string" && (
                            <span className="rounded-full border border-[var(--border-hover)] px-2.5 py-0.5 font-mono-code text-[11px] uppercase">
                                Mode: <strong>{d.mode}</strong>
                            </span>
                        )}
                        {typeof d.darkColor === "string" && (
                            <span className="rounded-full border border-[var(--border-hover)] px-2.5 py-0.5 font-mono-code text-[11px]">
                                Dark: <strong className="capitalize">{d.darkColor}</strong>
                            </span>
                        )}
                        {typeof d.lightColor === "string" && (
                            <span className="rounded-full border border-[var(--border-hover)] px-2.5 py-0.5 font-mono-code text-[11px]">
                                Light: <strong className="capitalize">{d.lightColor}</strong>
                            </span>
                        )}
                    </div>
                )}

                {isBrand && (
                    <div className="flex flex-col gap-2 rounded-xl bg-[var(--bg-card-solid)] p-3 text-[13px]">
                        {typeof d.heroWordmark === "string" && (
                            <p>
                                <span className="text-[var(--text-muted)]">Hero wordmark: </span>
                                <strong className="uppercase">{d.heroWordmark}</strong>
                            </p>
                        )}
                        {typeof d.motto === "string" && (
                            <p>
                                <span className="text-[var(--text-muted)]">Motto: </span>
                                <strong>{d.motto}</strong>
                            </p>
                        )}
                        {typeof d.summary === "string" && (
                            <p className="text-[var(--text-secondary)]">{d.summary}</p>
                        )}
                        {Array.isArray(d.headlineRoles) && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                                {d.headlineRoles.map((r) => (
                                    <span key={String(r)} className="rounded-full border border-[var(--border-hover)] px-2.5 py-0.5 text-xs">
                                        {String(r)}
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {isSkills && (
                    <div className="flex flex-col gap-2">
                        {skillList.map((sk, idx) => {
                            const sName = String(sk.name || "New Skill");
                            const sLevel = Math.max(1, Math.min(100, Number(sk.level) || 75));
                            const sColor = typeof sk.color === "string" ? sk.color : "var(--accent)";
                            const sPath =
                                (typeof sk.iconPath === "string" && sk.iconPath) ||
                                (typeof sk.icon === "string" ? iconPaths[sk.icon] : undefined);
                            return (
                                <div key={`${sName}-${idx}`} className="flex items-center gap-3 rounded-xl bg-[var(--bg-card-solid)] p-2.5">
                                    <span
                                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-color)] bg-[var(--surface-recessed)]"
                                        style={{ color: sColor.toUpperCase() === "#FFFFFF" ? "var(--text-primary)" : sColor }}
                                    >
                                        {sPath ? (
                                            <svg width={17} height={17} viewBox="0 0 24 24" fill="currentColor">
                                                <path d={sPath} />
                                            </svg>
                                        ) : (
                                            <span className="font-heading text-xs font-extrabold">
                                                {sName.slice(0, 2).toUpperCase()}
                                            </span>
                                        )}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="truncate font-heading text-sm font-bold">{sName}</span>
                                            <span className="text-xs font-semibold tabular-nums text-accent">{sLevel}%</span>
                                        </div>
                                        <p className="text-[11px] text-[var(--text-muted)]">{String(sk.category || "Tools")}</p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {(isUpdateSkill || isRemoveSkill) && (
                    <div className="rounded-xl bg-[var(--bg-card-solid)] p-3 text-[13px]">
                        <p className="font-heading font-bold text-[var(--text-primary)]">
                            {isRemoveSkill ? "Remove" : "Update"}: {String(d.name || "")}
                        </p>
                        {isUpdateSkill && (
                            <p className="mt-1 text-xs text-[var(--text-secondary)]">
                                {d.level ? `Level → ${String(d.level)}%` : ""}
                                {d.category ? ` · Category → ${String(d.category)}` : ""}
                                {d.color ? ` · Color → ${String(d.color)}` : ""}
                            </p>
                        )}
                    </div>
                )}

                {(isExp || isEdu || isContact) && (
                    <div className="rounded-xl bg-[var(--bg-card-solid)] p-3 text-[13px] text-[var(--text-secondary)]">
                        {isExp && (
                            <>
                                <p className="font-heading font-bold text-[var(--text-primary)]">{String(d.role || "")}</p>
                                <p className="text-xs text-[var(--text-muted)]">{String(d.organization || "")} &middot; {String(d.period || "")}</p>
                                {Array.isArray(d.bullets) && (
                                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs">
                                        {d.bullets.map((b, i) => (
                                            <li key={i}>{String(b)}</li>
                                        ))}
                                    </ul>
                                )}
                            </>
                        )}
                        {isEdu && (
                            <>
                                <p className="font-heading font-bold text-[var(--text-primary)]">{String(d.degree || "")}</p>
                                <p className="text-xs text-[var(--text-muted)]">{String(d.institution || "")} &middot; {String(d.period || "")} &middot; {String(d.grade || "")}</p>
                            </>
                        )}
                        {isContact && (
                            <>
                                <p className="font-heading font-bold text-[var(--text-primary)]">{String(d.label || "")}</p>
                                <p className="text-xs text-accent">{String(d.value || "")}</p>
                                <p className="truncate font-mono-code text-[11px] text-[var(--text-muted)]">{String(d.url || "")}</p>
                            </>
                        )}
                    </div>
                )}

                {(isAddProj || isProj) && (
                    <div className="flex flex-col gap-2 text-[13px]">
                        {(typeof d.title === "string" || typeof d.category === "string") && (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-card-solid)] p-2.5">
                                {typeof d.title === "string" && (
                                    <span className="font-heading text-sm font-bold text-[var(--text-primary)]">
                                        {d.title}
                                    </span>
                                )}
                                {typeof d.category === "string" && (
                                    <span className="rounded-full border border-[var(--border-hover)] px-2.5 py-0.5 text-[10.5px] font-medium text-[var(--text-muted)]">
                                        {d.category}
                                    </span>
                                )}
                            </div>
                        )}
                        {Array.isArray(d.tech) && d.tech.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                                {d.tech.map((t) => (
                                    <span
                                        key={String(t)}
                                        className="rounded-full border border-[var(--border-color)] bg-[var(--bg-card-solid)] px-2.5 py-0.5 font-mono-code text-[10.5px] text-[var(--text-secondary)]"
                                    >
                                        {String(t)}
                                    </span>
                                ))}
                            </div>
                        )}
                        {typeof d.description === "string" && d.description && (
                            <div>
                                <span className="text-[11px] font-medium text-[var(--text-muted)]">
                                    Overview
                                </span>
                                <p className="mt-0.5 rounded-xl bg-[var(--bg-card-solid)] p-2.5 text-[var(--text-secondary)]">
                                    {d.description}
                                </p>
                            </div>
                        )}
                        {typeof d.challenges === "string" && d.challenges && (
                            <div>
                                <span className="text-[11px] font-medium text-[var(--text-muted)]">
                                    Challenges
                                </span>
                                <p className="mt-0.5 rounded-xl bg-[var(--bg-card-solid)] p-2.5 text-[var(--text-secondary)]">
                                    {d.challenges}
                                </p>
                            </div>
                        )}
                        {typeof d.improvements === "string" && d.improvements && (
                            <div>
                                <span className="text-[11px] font-medium text-[var(--text-muted)]">
                                    Roadmap
                                </span>
                                <p className="mt-0.5 rounded-xl bg-[var(--bg-card-solid)] p-2.5 text-[var(--text-secondary)]">
                                    {d.improvements}
                                </p>
                            </div>
                        )}
                        {(typeof d.liveUrl === "string" || typeof d.githubUrl === "string") && (
                            <div className="flex flex-wrap gap-2 text-[11px] text-accent">
                                {typeof d.liveUrl === "string" && <span className="truncate">Live: {d.liveUrl}</span>}
                                {typeof d.githubUrl === "string" && <span className="truncate">Repo: {d.githubUrl}</span>}
                            </div>
                        )}
                    </div>
                )}

                {!msg.applied && (
                    <div className="mt-3 flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onApply}
                            className="flex-1 rounded-full px-4 py-2 font-heading text-xs font-bold transition-transform hover:-translate-y-0.5 active:scale-[0.97]"
                            style={{
                                backgroundColor: "var(--accent)",
                                color: "var(--accent-fg)",
                            }}
                        >
                            {isAddProj
                                ? "Add & save project"
                                : isProj
                                  ? "Apply & save project"
                                  : isTheme
                                    ? "Apply & save default"
                                    : "Apply draft"}
                        </button>
                        <button
                            type="button"
                            onClick={onDismiss}
                            className="rounded-full border border-[var(--border-hover)] px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                        >
                            Dismiss
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}

export default function AdminChatDock({
    messages,
    busy,
    mode,
    onSend,
    onApplyDraft,
    onDismissDraft,
    onClear,
    onToggleExpand,
    onClose,
}: AdminChatDockProps) {
    const [draftText, setDraftText] = useState("");
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const listRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);

    useEffect(() => {
        const el = listRef.current;
        if (!el) return;
        el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }, [messages.length, busy]);

    useEffect(() => {
        const ta = inputRef.current;
        if (!ta) return;
        ta.style.height = "auto";
        ta.style.height = `${Math.min(128, Math.max(40, ta.scrollHeight))}px`;
    }, [draftText]);

    const submit = () => {
        const cleaned = draftText.trim();
        if (!cleaned || busy) return;
        onSend(cleaned);
        setDraftText("");
        if (inputRef.current) inputRef.current.style.height = "46px";
    };

    const copyMsg = async (id: string, text: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopiedId(id);
            setTimeout(() => {
                setCopiedId((c) => (c === id ? null : c));
            }, 1400);
        } catch {
            // ignore
        }
    };

    return (
        <div
            className={`flex h-full min-h-0 flex-col overflow-hidden bg-[var(--bg-card-solid)] ${
                mode === "full"
                    ? "rounded-[24px] border border-[var(--border-hover)] shadow-[0_24px_70px_-36px_rgba(0,0,0,0.65)]"
                    : "border-l border-[var(--border-hover)]"
            }`}
        >
            {/* Chat Header */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-color)] px-4 py-3.5 sm:px-5">
                <div className="flex min-w-0 items-center gap-3">
                    <div className="relative">
                        <GeminiAvatar />
                        <span
                            aria-hidden="true"
                            className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--bg-card-solid)] bg-emerald-400"
                        />
                    </div>
                    <div className="min-w-0">
                        <h3 className="truncate font-heading text-[15px] font-bold leading-tight text-[var(--text-primary)]">
                            Gemini Copilot
                        </h3>
                        <p className="truncate text-xs text-[var(--text-muted)]">
                            {busy ? "Thinking..." : "Online · Bangla & English"}
                        </p>
                    </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                    <button
                        type="button"
                        onClick={onClear}
                        title="New conversation"
                        aria-label="Clear chat history"
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-color)] bg-[var(--surface-recessed)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]"
                    >
                        <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M3 6h18" />
                            <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                            <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                        </svg>
                    </button>
                    {onToggleExpand && (
                        <button
                            type="button"
                            onClick={onToggleExpand}
                            title={mode === "full" ? "Dock to side panel" : "Expand full chat"}
                            aria-label={mode === "full" ? "Dock chat" : "Expand chat"}
                            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-color)] bg-[var(--surface-recessed)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]"
                        >
                            {mode === "full" ? (
                                <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="4 14 10 14 10 20" />
                                    <polyline points="20 10 14 10 14 4" />
                                    <line x1="14" y1="10" x2="21" y2="3" />
                                    <line x1="3" y1="21" x2="10" y2="14" />
                                </svg>
                            ) : (
                                <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="15 3 21 3 21 9" />
                                    <polyline points="9 21 3 21 3 15" />
                                    <line x1="21" y1="3" x2="14" y2="10" />
                                    <line x1="3" y1="21" x2="10" y2="14" />
                                </svg>
                            )}
                        </button>
                    )}
                    {onClose && (
                        <button
                            type="button"
                            onClick={onClose}
                            title="Close chat (Ctrl+J)"
                            aria-label="Close AI chat panel"
                            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] text-[var(--text-primary)] transition-colors hover:border-rose-400 hover:bg-rose-500/15 hover:text-rose-300"
                        >
                            <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="18" y1="6" x2="6" y2="18" />
                                <line x1="6" y1="6" x2="18" y2="18" />
                            </svg>
                        </button>
                    )}
                </div>
            </div>

            {/* Conversation Stream */}
            <div
                ref={listRef}
                className="studio-scroll flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 sm:px-5"
            >
                {messages.map((m) => {
                    const isUser = m.role === "user";
                    return (
                        <div
                            key={m.id}
                            className={`tab-switch-in group flex items-end gap-2.5 ${
                                isUser ? "flex-row-reverse" : "flex-row"
                            }`}
                        >
                            {isUser ? <UserAvatar /> : <GeminiAvatar />}

                            <div
                                className={`flex min-w-0 flex-col ${
                                    mode === "full" ? "max-w-[74%]" : "max-w-[85%]"
                                } ${isUser ? "items-end" : "items-start"}`}
                            >
                                <div
                                    className={`w-full rounded-2xl px-4 py-3 text-[14px] leading-[1.55] ${
                                        isUser
                                            ? "rounded-br-md shadow-[0_8px_24px_-12px_var(--accent-glow)]"
                                            : "rounded-bl-md border border-[var(--border-color)] bg-[var(--surface-recessed)] text-[var(--text-primary)]"
                                    }`}
                                    style={
                                        isUser
                                            ? {
                                                  backgroundColor: "var(--accent)",
                                                  color: "var(--accent-fg)",
                                              }
                                            : undefined
                                    }
                                >
                                    <p className="whitespace-pre-wrap break-words">{m.text}</p>
                                    {!isUser && (
                                        <DraftPreviewCard
                                            msg={m}
                                            onApply={() => onApplyDraft(m)}
                                            onDismiss={() => onDismissDraft(m.id)}
                                        />
                                    )}
                                </div>

                                <div className="mt-1 flex items-center gap-2 px-1 text-[11px] text-[var(--text-muted)]">
                                    <span className="tabular-nums">{m.timestamp}</span>
                                    {!isUser && (
                                        <button
                                            type="button"
                                            onClick={() => copyMsg(m.id, m.text)}
                                            className="opacity-0 transition-opacity hover:text-accent group-hover:opacity-100"
                                        >
                                            {copiedId === m.id ? "Copied" : "Copy"}
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })}

                {busy && (
                    <div className="flex items-end gap-2.5">
                        <GeminiAvatar />
                        <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-[var(--border-color)] bg-[var(--surface-recessed)] px-4 py-3.5">
                            <span
                                className="studio-typing-dot h-2 w-2 rounded-full bg-accent"
                                style={{ animationDelay: "0ms" }}
                            />
                            <span
                                className="studio-typing-dot h-2 w-2 rounded-full bg-accent"
                                style={{ animationDelay: "160ms" }}
                            />
                            <span
                                className="studio-typing-dot h-2 w-2 rounded-full bg-accent"
                                style={{ animationDelay: "320ms" }}
                            />
                        </div>
                    </div>
                )}
            </div>

            {/* Starter Prompt Chips */}
            <div className="studio-scroll flex shrink-0 gap-1.5 overflow-x-auto border-t border-[var(--border-color)]/60 px-4 py-2.5 sm:px-5">
                {STARTER_PROMPTS.map((chip) => (
                    <button
                        key={chip.label}
                        type="button"
                        disabled={busy}
                        onClick={() => onSend(chip.text)}
                        className="shrink-0 rounded-full border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-accent disabled:opacity-50"
                    >
                        {chip.label}
                    </button>
                ))}
            </div>

            {/* Messenger Composer */}
            <div className="shrink-0 border-t border-[var(--border-color)] p-3 sm:p-4">
                <div className="flex items-end gap-2.5 rounded-2xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] p-1.5 pl-4 transition-[border-color,box-shadow] duration-200 focus-within:border-[var(--accent)] focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_16%,transparent)]">
                    <textarea
                        ref={inputRef}
                        rows={1}
                        value={draftText}
                        onChange={(e) => setDraftText(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                                e.preventDefault();
                                submit();
                            }
                        }}
                        placeholder="Message Gemini Copilot... (Enter to send)"
                        className="studio-scroll max-h-32 min-h-[40px] flex-1 resize-none border-0 bg-transparent py-2 text-[14px] leading-[22px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:outline-none focus-visible:outline-none"
                    />
                    <button
                        type="button"
                        disabled={busy || !draftText.trim()}
                        onClick={submit}
                        aria-label="Send message"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all hover:opacity-90 active:scale-95 disabled:opacity-35"
                        style={{
                            backgroundColor: "var(--accent)",
                            color: "var(--accent-fg)",
                        }}
                    >
                        <svg width={17} height={17} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="22" y1="2" x2="11" y2="13" />
                            <polygon points="22 2 15 22 11 13 2 9 22 2" />
                        </svg>
                    </button>
                </div>
            </div>
        </div>
    );
}
