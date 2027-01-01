"use client";

import React, { useEffect, useRef, useState } from "react";
import { iconPaths } from "@/components/shared/SkillIconSVG";
import NimoRobot, { NimoMood } from "@/components/shared/NimoRobot";
import { speakAsNimo, stopNimoVoice } from "@/lib/nimo-voice";

export interface ChatImageAttachment {
    base64: string;
    mimeType: "image/png" | "image/jpeg" | "image/webp";
    name: string;
    dataUrl: string;
}

interface BrowserSpeechRecognitionResult extends ArrayLike<{ transcript: string }> {
    isFinal?: boolean;
}
interface BrowserSpeechRecognition extends EventTarget {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    maxAlternatives: number;
    onresult: ((ev: { resultIndex?: number; results: ArrayLike<BrowserSpeechRecognitionResult> }) => void) | null;
    onerror: ((ev: { error?: string }) => void) | null;
    onend: (() => void) | null;
    start: () => void;
    stop: () => void;
    abort: () => void;
}

export interface ChatMsg {
    id: string;
    role: "user" | "assistant";
    text: string;
    timestamp: string;
    imageDataUrl?: string;
    imageName?: string;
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
    onSend: (text: string, image?: ChatImageAttachment | null) => void;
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

function GeminiAvatar({ mood = "idle", size = 34, jelly = false }: { mood?: NimoMood; size?: number; jelly?: boolean }) {
    return (
        <span
            className="inline-flex shrink-0 items-center justify-center rounded-full"
            style={{
                width: size,
                height: size,
                filter: "drop-shadow(0 3px 8px rgba(0, 0, 0, 0.35))",
            }}
        >
            <NimoRobot size={size} mood={mood} jelly={jelly} />
        </span>
    );
}

function UserAvatar() {
    return (
        <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-heading text-[10.5px] font-extrabold tracking-tight"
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
    const [attachedImage, setAttachedImage] = useState<ChatImageAttachment | null>(null);
    const [attachError, setAttachError] = useState<string | null>(null);
    const [listening, setListening] = useState(false);
    const [voiceLang, setVoiceLang] = useState<"en-US" | "bn-BD">("en-US");
    const [autoSpeak, setAutoSpeak] = useState(false);
    const [speakingId, setSpeakingId] = useState<string | null>(null);

    const listRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
    const lastSpokenIdRef = useRef<string | null>(null);
    const onSendRef = useRef(onSend);
    const busyRef = useRef(busy);
    const attachedImgRef = useRef(attachedImage);

    useEffect(() => {
        onSendRef.current = onSend;
        busyRef.current = busy;
        attachedImgRef.current = attachedImage;
    }, [onSend, busy, attachedImage]);

    useEffect(() => {
        const el = listRef.current;
        if (!el) return;
        el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }, [messages.length, busy]);

    useEffect(() => {
        const ta = inputRef.current;
        if (!ta) return;
        ta.style.height = "auto";
        ta.style.height = `${Math.min(120, Math.max(30, ta.scrollHeight))}px`;
    }, [draftText]);

    useEffect(() => {
        return () => {
            try {
                recognitionRef.current?.stop();
                window.speechSynthesis?.cancel();
            } catch {
                // ignore
            }
        };
    }, []);

    const stopSpeaking = () => {
        stopNimoVoice();
        setSpeakingId(null);
    };

    const speakText = (id: string, rawText: string) => {
        if (speakingId === id) {
            stopSpeaking();
            return;
        }
        setSpeakingId(id);
        const started = speakAsNimo(rawText, {
            onEnd: () => setSpeakingId(null),
            onError: () => setSpeakingId(null),
        });
        if (!started) setSpeakingId(null);
    };

    // Auto-speak Nimo's newest reply when Voice Reply mode is toggled ON
    useEffect(() => {
        if (!autoSpeak || busy || messages.length === 0) return;
        const last = messages[messages.length - 1];
        if (!last || last.role !== "assistant" || last.id === lastSpokenIdRef.current) return;
        lastSpokenIdRef.current = last.id;
        if (last.id === "welcome-1") return;
        const raf = requestAnimationFrame(() => speakText(last.id, last.text));
        return () => cancelAnimationFrame(raf);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [messages, busy, autoSpeak]);

    const readImageFile = (file: File | undefined | null) => {
        if (!file) return;
        setAttachError(null);
        const allowed = ["image/png", "image/jpeg", "image/webp"];
        if (!allowed.includes(file.type)) {
            setAttachError("Only PNG, JPEG, or WebP images are supported.");
            return;
        }
        if (file.size > 4 * 1024 * 1024) {
            setAttachError("Image max size is 4MB.");
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            const dataUrl = typeof reader.result === "string" ? reader.result : "";
            const comma = dataUrl.indexOf(",");
            if (comma < 0) return;
            setAttachedImage({
                base64: dataUrl.slice(comma + 1),
                mimeType: file.type as ChatImageAttachment["mimeType"],
                name: file.name || "pasted-image.png",
                dataUrl,
            });
        };
        reader.readAsDataURL(file);
    };

    const toggleMic = () => {
        if (typeof window === "undefined") return;
        if (listening && recognitionRef.current) {
            try {
                recognitionRef.current.stop();
            } catch {
                // ignore
            }
            setListening(false);
            return;
        }
        setAttachError(null);
        if (!window.isSecureContext) {
            setAttachError("Mic requires HTTPS (or localhost). Open the live site.");
            return;
        }
        const w = window as unknown as {
            SpeechRecognition?: new () => BrowserSpeechRecognition;
            webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
        };
        const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
        if (!Rec) {
            setAttachError("Voice input requires Chrome, Edge, or Safari.");
            return;
        }
        try {
            recognitionRef.current?.abort();
        } catch {
            // ignore
        }
        stopSpeaking();

        const rec = new Rec();
        rec.lang = voiceLang;
        rec.continuous = false;
        rec.interimResults = true;
        rec.maxAlternatives = 1;
        let finalText = draftText.trim();
        let latestText = finalText;
        let didSend = false;
        rec.onresult = (ev) => {
            let interim = "";
            const start = typeof ev.resultIndex === "number" ? ev.resultIndex : 0;
            for (let i = start; i < ev.results.length; i++) {
                const res = ev.results[i];
                const seg = res?.[0]?.transcript?.trim();
                if (!seg) continue;
                if (res?.isFinal) {
                    finalText = `${finalText} ${seg}`.trim();
                } else {
                    interim = `${interim} ${seg}`.trim();
                }
            }
            latestText = `${finalText} ${interim}`.trim();
            setDraftText(latestText);
        };
        rec.onerror = (ev) => {
            setListening(false);
            const code = ev?.error || "";
            if (code === "not-allowed" || code === "service-not-allowed") {
                setAttachError("Mic blocked — allow microphone access in browser settings.");
            } else if (code === "audio-capture") {
                setAttachError("No microphone found on this device.");
            } else if (code === "network") {
                setAttachError("Speech service unreachable — check internet.");
            } else if (code === "no-speech") {
                setAttachError("Didn't catch that — tap mic and speak clearly.");
            } else if (code && code !== "aborted") {
                setAttachError("Voice input failed — try again.");
            }
        };
        rec.onend = () => {
            setListening(false);
            recognitionRef.current = null;
            const spoken = latestText.trim();
            if (!didSend && spoken && !busyRef.current) {
                didSend = true;
                stopSpeaking();
                onSendRef.current(spoken, attachedImgRef.current);
                setDraftText("");
                setAttachedImage(null);
                setAttachError(null);
                if (inputRef.current) inputRef.current.style.height = "30px";
            }
        };
        recognitionRef.current = rec;
        try {
            rec.start();
            setListening(true);
        } catch {
            setListening(false);
            setAttachError("Could not start microphone — try again.");
        }
    };

    const submit = () => {
        const cleaned = draftText.trim();
        if ((!cleaned && !attachedImage) || busy) return;
        stopSpeaking();
        onSend(cleaned, attachedImage);
        setDraftText("");
        setAttachedImage(null);
        setAttachError(null);
        if (inputRef.current) inputRef.current.style.height = "30px";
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
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border-color)]/80 bg-[var(--bg-card-solid)]/95 px-4 py-3 backdrop-blur-md">
                <div className="group flex min-w-0 items-center gap-3">
                    <GeminiAvatar
                        mood={listening ? "listening" : busy ? "thinking" : "idle"}
                        size={36}
                        jelly={!busy && !listening}
                    />
                    <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                            <h3 className="truncate font-heading text-[15px] font-bold leading-tight text-[var(--text-primary)]">
                                Nimo
                            </h3>
                            <span className="shrink-0 rounded-md bg-[var(--accent-soft)] px-1.5 py-[1px] font-mono-code text-[8.5px] font-bold uppercase tracking-[0.08em] text-accent">
                                AI
                            </span>
                        </div>
                        <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] leading-none text-[var(--text-muted)]">
                            <span
                                aria-hidden="true"
                                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                    listening
                                        ? "animate-pulse bg-rose-400"
                                        : busy
                                          ? "animate-pulse bg-amber-300"
                                          : "bg-emerald-400"
                                }`}
                            />
                            <span className="truncate">
                                {listening
                                    ? "Listening..."
                                    : busy
                                      ? "Thinking..."
                                      : "Online · BN & EN"}
                            </span>
                        </p>
                    </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                    <button
                        type="button"
                        onClick={() => {
                            if (autoSpeak) stopSpeaking();
                            setAutoSpeak((v) => !v);
                        }}
                        title={autoSpeak ? "Voice reply ON (click to mute)" : "Enable Nimo voice replies"}
                        aria-label={autoSpeak ? "Mute Nimo voice replies" : "Enable Nimo voice replies"}
                        className="flex h-7 items-center gap-1 rounded-full border px-2 font-mono-code text-[9.5px] font-bold uppercase tracking-[0.06em] transition-colors hover:bg-[var(--surface-recessed)]"
                        style={{
                            borderColor: autoSpeak
                                ? "color-mix(in srgb, var(--accent) 45%, transparent)"
                                : "var(--border-color)",
                            color: autoSpeak ? "var(--accent)" : "var(--text-muted)",
                        }}
                    >
                        <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                            {autoSpeak ? (
                                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                            ) : (
                                <line x1="23" y1="9" x2="17" y2="15" />
                            )}
                        </svg>
                        <span>{autoSpeak ? "ON" : "OFF"}</span>
                    </button>
                    <span
                        aria-hidden="true"
                        className="mx-1 h-4 w-px shrink-0 bg-[var(--border-color)]"
                    />
                    <button
                        type="button"
                        onClick={onClear}
                        title="New conversation"
                        aria-label="Clear chat history"
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-recessed)] hover:text-[var(--text-primary)]"
                    >
                        <svg width={14.5} height={14.5} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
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
                            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-recessed)] hover:text-[var(--text-primary)]"
                        >
                            {mode === "full" ? (
                                <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="4 14 10 14 10 20" />
                                    <polyline points="20 10 14 10 14 4" />
                                    <line x1="14" y1="10" x2="21" y2="3" />
                                    <line x1="3" y1="21" x2="10" y2="14" />
                                </svg>
                            ) : (
                                <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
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
                            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-rose-500/15 hover:text-rose-300"
                        >
                            <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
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
                className="studio-scroll flex min-h-0 flex-1 flex-col overflow-y-auto px-3.5 py-4 sm:px-5"
            >
              <div className={`mx-auto flex w-full flex-col gap-3.5 ${mode === "full" ? "max-w-[780px]" : ""}`}>
                {messages.map((m) => {
                    const isUser = m.role === "user";
                    return (
                        <div
                            key={m.id}
                            className={`tab-switch-in group flex items-end gap-2 ${
                                isUser ? "flex-row-reverse" : "flex-row"
                            }`}
                        >
                            {isUser ? <UserAvatar /> : <GeminiAvatar size={30} />}

                            <div
                                className={`flex min-w-0 flex-col ${
                                    mode === "full" ? "max-w-[72%]" : "max-w-[82%]"
                                } ${isUser ? "items-end" : "items-start"}`}
                            >
                                <div
                                    className={`w-full rounded-[20px] px-3.5 py-2.5 text-[14px] leading-[1.52] ${
                                        isUser
                                            ? "rounded-br-[6px]"
                                            : "rounded-bl-[6px] border border-[var(--border-color)]/80 bg-[var(--surface-recessed)] text-[var(--text-primary)]"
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
                                    {m.imageDataUrl && (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img
                                            src={m.imageDataUrl}
                                            alt={m.imageName || "Attached image"}
                                            className="mb-2 max-h-48 w-full rounded-xl object-cover"
                                        />
                                    )}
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
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => speakText(m.id, m.text)}
                                                className="transition-colors hover:text-accent"
                                                title={speakingId === m.id ? "Stop voice" : "Listen to Nimo"}
                                            >
                                                {speakingId === m.id ? "Stop" : "Speak"}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => copyMsg(m.id, m.text)}
                                                className="opacity-0 transition-opacity hover:text-accent group-hover:opacity-100"
                                            >
                                                {copiedId === m.id ? "Copied" : "Copy"}
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })}

                {busy && (
                    <div className="flex items-end gap-2">
                        <GeminiAvatar mood="thinking" size={30} jelly={false} />
                        <div className="flex items-center gap-1.5 rounded-[20px] rounded-bl-[6px] border border-[var(--border-color)]/80 bg-[var(--surface-recessed)] px-4 py-3">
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
            </div>

            {/* Starter Prompt Chips */}
            <div className="shrink-0 border-t border-[var(--border-color)]/50 px-3.5 py-2 sm:px-5">
                <div
                    className={`studio-scroll mx-auto flex w-full gap-1.5 overflow-x-auto pb-0.5 ${
                        mode === "full" ? "max-w-[780px]" : ""
                    }`}
                >
                    {STARTER_PROMPTS.map((chip) => (
                        <button
                            key={chip.label}
                            type="button"
                            disabled={busy}
                            onClick={() => onSend(chip.text)}
                            className="shrink-0 rounded-full border border-[var(--border-color)] bg-[var(--bg-primary)] px-3 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)]/60 hover:text-accent disabled:opacity-45"
                        >
                            {chip.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Premium Messenger Composer — Detached Attach + Capsule Input + Circular Send */}
            <div className="shrink-0 bg-[var(--bg-card-solid)] px-3 pb-3 pt-2 sm:px-4 sm:pb-3.5">
                <div className={`mx-auto w-full ${mode === "full" ? "max-w-[780px]" : ""}`}>
                    {attachError && (
                        <p className="mb-2 rounded-2xl border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-[11px] text-rose-300">
                            {attachError}
                        </p>
                    )}
                    {attachedImage && (
                        <div className="mb-2 flex items-center gap-2.5 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-recessed)] p-2">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={attachedImage.dataUrl}
                                alt={attachedImage.name}
                                className="h-10 w-10 shrink-0 rounded-xl object-cover"
                            />
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                                    {attachedImage.name}
                                </p>
                                <p className="font-mono-code text-[10px] text-accent">
                                    Ready for Nimo Vision
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setAttachedImage(null)}
                                aria-label="Remove attached image"
                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--bg-card-solid)] text-sm text-[var(--text-secondary)] hover:text-rose-300"
                            >
                                ×
                            </button>
                        </div>
                    )}

                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => {
                            readImageFile(e.target.files?.[0]);
                            e.target.value = "";
                        }}
                    />

                    <div className="flex w-full min-w-0 items-end gap-2">
                        {/* Detached circular attach button (Messenger left action) */}
                        <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            title="Attach image for Nimo Vision"
                            aria-label="Attach image"
                            className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-all hover:bg-[var(--accent-soft)] hover:text-accent active:scale-90"
                        >
                            <svg width={19} height={19} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <rect width="18" height="18" x="3" y="3" rx="3" ry="3" />
                                <circle cx="9" cy="9" r="1.8" />
                                <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
                            </svg>
                        </button>

                        {/* Sleek single-border Messenger capsule */}
                        <div className="flex min-h-[38px] min-w-0 flex-1 items-end gap-0.5 rounded-[22px] border border-[var(--border-color)] bg-[var(--bg-primary)] py-[3px] pl-3.5 pr-[3px] transition-colors duration-150 focus-within:border-[var(--accent)]/60">
                            <textarea
                                ref={inputRef}
                                rows={1}
                                value={draftText}
                                onChange={(e) => setDraftText(e.target.value)}
                                onPaste={(e) => {
                                    const items = e.clipboardData?.items;
                                    if (!items) return;
                                    for (let i = 0; i < items.length; i++) {
                                        if (items[i]?.type.startsWith("image/")) {
                                            readImageFile(items[i].getAsFile());
                                            break;
                                        }
                                    }
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" && !e.shiftKey) {
                                        e.preventDefault();
                                        submit();
                                    }
                                }}
                                placeholder={listening ? "Listening..." : "Message Nimo..."}
                                className="composer-input studio-scroll max-h-[120px] min-h-[30px] min-w-0 flex-1 resize-none border-0 bg-transparent py-[4px] text-[16px] leading-[22px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/85 sm:text-[13.5px]"
                            />

                            {/* Compact EN/BN chip inside capsule */}
                            <button
                                type="button"
                                onClick={() => setVoiceLang((l) => (l === "en-US" ? "bn-BD" : "en-US"))}
                                title="Switch mic language (EN / BN)"
                                className="flex h-[30px] shrink-0 items-center justify-center rounded-full px-2 font-mono-code text-[9.5px] font-bold tracking-wide text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-recessed)] hover:text-accent"
                            >
                                {voiceLang === "en-US" ? "EN" : "BN"}
                            </button>

                            {/* Circular Mic trigger inside capsule */}
                            <button
                                type="button"
                                onClick={toggleMic}
                                title={listening ? "Stop voice input" : "Speak to Nimo"}
                                aria-label={listening ? "Stop listening" : "Start voice input"}
                                className={`flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full transition-all active:scale-90 ${
                                    listening
                                        ? "animate-pulse bg-rose-500 text-white"
                                        : "text-[var(--text-secondary)] hover:bg-[var(--surface-recessed)] hover:text-accent"
                                }`}
                            >
                                <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                                    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                                    <line x1="12" x2="12" y1="19" y2="22" />
                                </svg>
                            </button>
                        </div>

                        {/* Detached circular Messenger Send button */}
                        <button
                            type="button"
                            disabled={busy || (!draftText.trim() && !attachedImage)}
                            onClick={submit}
                            aria-label="Send message to Nimo"
                            className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full transition-all duration-150 hover:brightness-110 active:scale-90 disabled:cursor-default disabled:bg-[var(--surface-recessed)] disabled:text-[var(--text-muted)]/55 disabled:shadow-none disabled:hover:brightness-100"
                            style={
                                !busy && (draftText.trim() || attachedImage)
                                    ? {
                                          backgroundColor: "var(--accent)",
                                          color: "var(--accent-fg)",
                                          boxShadow: "0 4px 14px -3px var(--accent-glow)",
                                      }
                                    : undefined
                            }
                        >
                            <svg width={16} height={16} viewBox="0 0 24 24" fill="currentColor" className="translate-x-[-0.5px] translate-y-[0.5px]">
                                <path d="M2.6 3.3a1 1 0 0 1 1.1-.2l17.4 8a1 1 0 0 1 0 1.8l-17.4 8a1 1 0 0 1-1.36-1.22l2.22-6.66H12a1 1 0 1 0 0-2H4.56L2.34 4.36a1 1 0 0 1 .26-1.06Z" />
                            </svg>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
