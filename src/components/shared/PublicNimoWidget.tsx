"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import NimoRobot, { NimoMood } from "./NimoRobot";
import { usePortfolio } from "./PortfolioProvider";
import { useTheme } from "@/context/ThemeContext";
import { dispatchOpenLiveChat } from "@/lib/chat-types";
import { speakAsNimo, stopNimoVoice } from "@/lib/nimo-voice";

function escapeRegExp(s: string): string {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

interface NimoAction {
    label: string;
    target:
        | "home"
        | "projects"
        | "skills"
        | "certificates"
        | "about"
        | "contact"
        | "live_chat"
        | "resume"
        | "cv";
}

interface PublicNimoMsg {
    id: string;
    role: "user" | "assistant";
    text: string;
    actions?: NimoAction[];
}

const WELCOME_MSG: PublicNimoMsg = {
    id: "nimo-welcome",
    role: "assistant",
    text: "Good evening. I'm Nimo — Redoy's AI wingman. I speak English by default, or just ask for Bangla or any language you prefer. What would you like to explore?",
    actions: [
        { label: "See Live Apps ↗", target: "projects" },
        { label: "Explore Skills ↗", target: "skills" },
        { label: "Open Live Chat ↗", target: "live_chat" },
    ],
};

const QUICK_CHIPS = [
    "Show me his best projects",
    "What is his tech stack?",
    "Education & CGPA?",
    "How do I hire him?",
];

interface BrowserSpeechResultItem {
    transcript: string;
}
interface BrowserSpeechResult extends ArrayLike<BrowserSpeechResultItem> {
    isFinal?: boolean;
}
interface BrowserSpeechRec extends EventTarget {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    onresult: ((ev: { resultIndex?: number; results: ArrayLike<BrowserSpeechResult> }) => void) | null;
    onerror: ((ev: { error?: string }) => void) | null;
    onend: (() => void) | null;
    start: () => void;
    stop: () => void;
    abort: () => void;
}

const IDLE_TUCK_PX = 12;
const PULL_OPEN_THRESHOLD = 36;
const MAX_PULL_PX = 68;
const CLICK_MOVE_TOLERANCE = 8;

/**
 * Public right-edge Nimo AI guide:
 * Tiny peeking phone-sidebar robot head rotated -90deg on the right edge.
 * Idle: warm smile + periodic wink. Pull left or click to straighten to 0deg
 * (showing a playful "pulled" expression mid-drag) and open the chat panel.
 * Voice & text only (NO image upload), always replies in JARVIS-style English,
 * and strictly blocks any admin/internal probing.
 */
export default function PublicNimoWidget() {
    const { projects, skills } = usePortfolio();
    const { mode } = useTheme();
    const isLight = mode === "light";

    const [open, setOpen] = useState(false);
    const [hovered, setHovered] = useState(false);
    const [winkFlash, setWinkFlash] = useState(false);
    const [dragging, setDragging] = useState(false);
    const [pullPx, setPullPx] = useState(0);
    const [messages, setMessages] = useState<PublicNimoMsg[]>([WELCOME_MSG]);
    const [input, setInput] = useState("");
    const [busy, setBusy] = useState(false);
    const [listening, setListening] = useState(false);
    const [micError, setMicError] = useState<string | null>(null);
    const [micLang, setMicLang] = useState<"en-US" | "bn-BD">("en-US");
    const [voiceOn, setVoiceOn] = useState(false);
    const [speakingId, setSpeakingId] = useState<string | null>(null);
    const [showHint, setShowHint] = useState(false);

    const endRef = useRef<HTMLDivElement>(null);
    const recRef = useRef<BrowserSpeechRec | null>(null);
    const greetedVoiceRef = useRef(false);
    const messagesRef = useRef(messages);
    const sendQuestionRef = useRef<(raw: string) => Promise<void>>(async () => {});
    const dragRef = useRef<{
        pointerId: number;
        startX: number;
        startY: number;
        maxMove: number;
        latestPull: number;
    } | null>(null);

    useEffect(() => {
        messagesRef.current = messages;
    }, [messages]);

    useEffect(() => {
        const showT = setTimeout(() => setShowHint(true), 2400);
        const hideT = setTimeout(() => setShowHint(false), 7800);
        return () => {
            clearTimeout(showT);
            clearTimeout(hideT);
        };
    }, []);

    // Cute periodic wink while peeking on the right edge (idle state)
    useEffect(() => {
        if (open || dragging) return;
        let resetT: ReturnType<typeof setTimeout> | null = null;
        const interval = setInterval(() => {
            setWinkFlash(true);
            resetT = setTimeout(() => setWinkFlash(false), 950);
        }, 4200);
        return () => {
            clearInterval(interval);
            if (resetT) clearTimeout(resetT);
        };
    }, [open, dragging]);

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") setOpen(false);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [open]);

    useEffect(() => {
        if (!open) return;
        endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }, [messages.length, busy, open]);

    useEffect(() => {
        return () => {
            try {
                recRef.current?.stop();
                stopNimoVoice();
            } catch {
                // ignore
            }
        };
    }, []);

    const isPulled = dragging && pullPx > 5;

    const mood: NimoMood = listening
        ? "listening"
        : busy
          ? "thinking"
          : isPulled
            ? "pulled"
            : winkFlash
              ? "wink"
              : hovered || open
                ? "happy"
                : "idle";

    const playReplyVoice = useCallback((id: string, text: string) => {
        setSpeakingId(id);
        const started = speakAsNimo(text, {
            onEnd: () => setSpeakingId(null),
            onError: () => setSpeakingId(null),
        });
        if (!started) setSpeakingId(null);
    }, []);

    const toggleSpeak = (id: string, text: string) => {
        if (speakingId === id) {
            stopNimoVoice();
            setSpeakingId(null);
            return;
        }
        playReplyVoice(id, text);
    };

    const openNimoPanel = useCallback(() => {
        setOpen(true);
        setShowHint(false);
        setWinkFlash(true);
        setTimeout(() => setWinkFlash(false), 1200);
        if (voiceOn && !greetedVoiceRef.current) {
            greetedVoiceRef.current = true;
            playReplyVoice(
                "nimo-welcome",
                "Hi, I'm Nimo — Redoy's AI wingman. I speak English by default, or just ask for any language you like."
            );
        }
    }, [voiceOn, playReplyVoice]);

    const closeNimoPanel = useCallback(() => {
        setOpen(false);
        stopNimoVoice();
        setSpeakingId(null);
        try {
            recRef.current?.stop();
        } catch {
            // ignore
        }
        setListening(false);
    }, []);

    const handleEdgePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        dragRef.current = {
            pointerId: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            maxMove: 0,
            latestPull: 0,
        };
        setDragging(true);
        setShowHint(false);
        try {
            e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
            // ignore
        }
    };

    const handleEdgePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
        const d = dragRef.current;
        if (!d || d.pointerId !== e.pointerId) return;
        const dxLeft = Math.max(0, d.startX - e.clientX);
        const totalMove = Math.hypot(e.clientX - d.startX, e.clientY - d.startY);
        d.maxMove = Math.max(d.maxMove, totalMove);
        // Gentle elastic resistance after crossing open threshold
        const resisted =
            dxLeft <= PULL_OPEN_THRESHOLD
                ? dxLeft
                : PULL_OPEN_THRESHOLD + (dxLeft - PULL_OPEN_THRESHOLD) * 0.45;
        const clamped = Math.min(MAX_PULL_PX, resisted);
        d.latestPull = clamped;
        setPullPx(clamped);
    };

    const finishEdgePointer = (e: React.PointerEvent<HTMLButtonElement>) => {
        const d = dragRef.current;
        if (!d || d.pointerId !== e.pointerId) return;
        dragRef.current = null;
        try {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
            }
        } catch {
            // ignore
        }
        const shouldOpen =
            d.maxMove < CLICK_MOVE_TOLERANCE || d.latestPull >= PULL_OPEN_THRESHOLD;
        setDragging(false);
        setPullPx(0);
        if (shouldOpen) {
            openNimoPanel();
        }
    };

    const handleEdgeKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openNimoPanel();
        }
    };

    const pullProgress = Math.min(1, pullPx / PULL_OPEN_THRESHOLD);
    const edgeTranslateX = open
        ? 64
        : hovered && !dragging
          ? IDLE_TUCK_PX - 5 - pullPx
          : IDLE_TUCK_PX - pullPx;
    const edgeRotateDeg = open ? 0 : -90 * (1 - pullProgress);
    const edgeScaleX = dragging && pullPx > 4 ? 1 + pullProgress * 0.14 : 1;
    const edgeScaleY = dragging && pullPx > 4 ? 1 - pullProgress * 0.08 : 1;

    const runAction = (target: NimoAction["target"]) => {
        if (target === "live_chat") {
            setOpen(false);
            dispatchOpenLiveChat();
            return;
        }
        if (target === "resume") {
            window.open("/api/document/resume", "_blank", "noopener,noreferrer");
            return;
        }
        if (target === "cv") {
            window.open("/api/document/cv", "_blank", "noopener,noreferrer");
            return;
        }
        const el = document.getElementById(target);
        if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "start" });
            if (window.innerWidth < 640) setOpen(false);
        }
    };

    // Build live XSS-safe entity matcher for clickable Project highlights & distinct Skill highlights
    const highlightData = useMemo(() => {
        const projectMap = new Map<string, string | null>();
        for (const p of projects) {
            const url = p.liveUrl || null;
            const shortName = (p.shortTitle || "").trim();
            const fullHead = (p.title.split("—")[0] || "").trim();
            if (shortName.length >= 3) projectMap.set(shortName.toLowerCase(), url);
            if (fullHead.length >= 3) projectMap.set(fullHead.toLowerCase(), url);
        }
        const skillSet = new Set<string>();
        for (const s of skills) {
            const nm = s.name.trim();
            if (nm.length >= 2) skillSet.add(nm.toLowerCase());
            if (nm === "Tailwind CSS") skillSet.add("tailwind");
        }
        const allTerms = Array.from(
            new Set([
                ...Array.from(projectMap.keys()),
                ...Array.from(skillSet),
            ])
        ).sort((a, b) => b.length - a.length);

        const metricPattern = "(?:CGPA\\s*\\d+(?:\\.\\d+)?|GPA\\s*\\d+(?:\\.\\d+)?|\\b\\d{1,3}\\+)";
        const combined = allTerms.length
            ? `(${allTerms.map((t) => (t.length <= 3 && !t.includes(".") ? `\\b${escapeRegExp(t)}\\b` : escapeRegExp(t))).join("|")}|${metricPattern})`
            : `(${metricPattern})`;

        return {
            projectMap,
            skillSet,
            regex: new RegExp(combined, "gi"),
        };
    }, [projects, skills]);

    const renderRichText = (text: string): React.ReactNode => {
        const { projectMap, skillSet, regex } = highlightData;
        const parts = text.split(regex);
        if (parts.length <= 1) return text;
        const techColor = isLight ? "#0369a1" : "#7dd3fc";
        return parts.map((part, idx) => {
            if (!part) return null;
            const key = part.toLowerCase();
            if (projectMap.has(key)) {
                const liveUrl = projectMap.get(key);
                return (
                    <button
                        key={`${idx}-${part}`}
                        type="button"
                        onClick={() => {
                            if (liveUrl) {
                                window.open(liveUrl, "_blank", "noopener,noreferrer");
                            } else {
                                runAction("projects");
                            }
                        }}
                        title={liveUrl ? `Open ${part} live` : `Jump to ${part} in Works`}
                        className="inline cursor-pointer font-bold text-accent underline decoration-[var(--accent)]/40 decoration-[1.5px] underline-offset-2 transition-colors hover:decoration-[var(--accent)]"
                    >
                        {part}
                    </button>
                );
            }
            if (skillSet.has(key)) {
                return (
                    <span
                        key={`${idx}-${part}`}
                        className="font-semibold"
                        style={{ color: techColor }}
                    >
                        {part}
                    </span>
                );
            }
            if (/^(?:CGPA|GPA|\d{1,3}\+)/i.test(part)) {
                return (
                    <span
                        key={`${idx}-${part}`}
                        className="font-bold tabular-nums text-amber-300"
                        style={{ color: isLight ? "#b45309" : "#fcd34d" }}
                    >
                        {part}
                    </span>
                );
            }
            return <React.Fragment key={idx}>{part}</React.Fragment>;
        });
    };

    const sendQuestion = useCallback(
        async (raw: string) => {
            const text = raw.trim();
            if (!text || busy) return;
            stopNimoVoice();
            setSpeakingId(null);
            setMessages((prev) => [
                ...prev,
                { id: `u-${Date.now()}`, role: "user", text },
            ]);
            setInput("");
            setBusy(true);
            try {
                const history = messagesRef.current
                    .slice(-4)
                    .map((m) => ({ role: m.role, text: m.text }));
                const res = await fetch("/api/nimo", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ message: text, history }),
                });
                const data = (await res.json()) as {
                    reply?: string;
                    actions?: NimoAction[];
                    error?: string;
                };
                const replyText =
                    data.reply ||
                    data.error ||
                    "My circuits blinked for a second. Mind asking that again?";
                const msgId = `a-${Date.now()}`;
                setMessages((prev) => [
                    ...prev,
                    {
                        id: msgId,
                        role: "assistant",
                        text: replyText,
                        actions: Array.isArray(data.actions) ? data.actions : undefined,
                    },
                ]);
                if (voiceOn) {
                    playReplyVoice(msgId, replyText);
                }
            } catch {
                const errText =
                    "Brief network turbulence. Try again, or open Live Chat directly.";
                const msgId = `e-${Date.now()}`;
                setMessages((prev) => [
                    ...prev,
                    {
                        id: msgId,
                        role: "assistant",
                        text: errText,
                        actions: [{ label: "Open Live Chat ↗", target: "live_chat" }],
                    },
                ]);
                if (voiceOn) playReplyVoice(msgId, errText);
            } finally {
                setBusy(false);
            }
        },
        [busy, voiceOn, playReplyVoice]
    );

    useEffect(() => {
        sendQuestionRef.current = sendQuestion;
    }, [sendQuestion]);

    const toggleMic = () => {
        if (listening && recRef.current) {
            try {
                recRef.current.stop();
            } catch {
                // ignore
            }
            setListening(false);
            return;
        }
        setMicError(null);
        if (typeof window !== "undefined" && !window.isSecureContext) {
            setMicError("Mic requires HTTPS (or localhost). Open the live site.");
            return;
        }
        const w = window as unknown as {
            SpeechRecognition?: new () => BrowserSpeechRec;
            webkitSpeechRecognition?: new () => BrowserSpeechRec;
        };
        const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
        if (!Rec) {
            setMicError("Voice input requires Chrome, Edge, or Safari.");
            return;
        }

        // Safely clear any lingering recognition instance (prevents InvalidStateError on rapid tap)
        try {
            recRef.current?.abort();
        } catch {
            // ignore
        }
        stopNimoVoice();
        setSpeakingId(null);

        let finalTranscript = "";
        let latestTranscript = "";
        let didSend = false;
        const rec = new Rec();
        rec.lang = micLang;
        rec.continuous = false;
        rec.interimResults = true;
        rec.onresult = (ev) => {
            let interim = "";
            const start = typeof ev.resultIndex === "number" ? ev.resultIndex : 0;
            for (let i = start; i < ev.results.length; i++) {
                const res = ev.results[i];
                const seg = res?.[0]?.transcript?.trim();
                if (!seg) continue;
                if (res?.isFinal) {
                    finalTranscript = `${finalTranscript} ${seg}`.trim();
                } else {
                    interim = `${interim} ${seg}`.trim();
                }
            }
            latestTranscript = `${finalTranscript} ${interim}`.trim();
            setInput(latestTranscript);
        };
        rec.onerror = (ev) => {
            setListening(false);
            const code = ev?.error || "";
            if (code === "not-allowed" || code === "service-not-allowed") {
                setMicError("Mic blocked — allow microphone access in browser settings.");
            } else if (code === "audio-capture") {
                setMicError("No microphone found on this device.");
            } else if (code === "network") {
                setMicError("Speech service unreachable — check internet.");
            } else if (code === "no-speech") {
                setMicError("Didn't catch that — tap mic and speak clearly.");
            } else if (code && code !== "aborted") {
                setMicError("Voice input failed — try typing or tap mic again.");
            }
        };
        rec.onend = () => {
            setListening(false);
            recRef.current = null;
            const spoken = latestTranscript.trim();
            if (!didSend && spoken) {
                didSend = true;
                setInput("");
                void sendQuestionRef.current(spoken);
            }
        };
        recRef.current = rec;
        try {
            rec.start();
            setListening(true);
        } catch {
            setListening(false);
            setMicError("Could not start microphone — try again.");
        }
    };

    return (
        <>
            {/* Public Nimo Chat Panel (Voice & Text ONLY — NO image upload!) */}
            <aside
                role="dialog"
                aria-label="Nimo AI portfolio guide"
                aria-hidden={!open}
                className={`fixed inset-x-2.5 bottom-4 z-[95] flex h-[min(520px,calc(100svh-86px))] flex-col overflow-hidden rounded-[24px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)] shadow-[0_24px_64px_-16px_rgba(0,0,0,0.65)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] sm:inset-x-auto sm:bottom-[8%] sm:right-4 sm:w-[376px] ${
                    open
                        ? "pointer-events-auto translate-x-0 scale-100 opacity-100"
                        : "pointer-events-none translate-x-8 scale-90 opacity-0"
                }`}
                style={{ transformOrigin: "right 74%" }}
            >
                {/* Header */}
                <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-color)]/80 px-4 py-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                        <NimoRobot size={38} mood={mood} jelly={false} />
                        <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                                <p className="truncate font-heading text-[14.5px] font-bold leading-tight text-[var(--text-primary)]">
                                    Nimo
                                </p>
                                <span className="shrink-0 rounded-md bg-[var(--accent-soft)] px-1.5 py-[1px] font-mono-code text-[8.5px] font-bold uppercase tracking-[0.08em] text-accent">
                                    AI
                                </span>
                            </div>
                            <p className="mt-0.5 flex items-center gap-1.5 truncate text-[10.5px] text-[var(--text-muted)]">
                                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                                <span className="truncate">
                                    {listening
                                        ? "Listening..."
                                        : busy
                                          ? "Thinking..."
                                          : "AI Assistant · English default"}
                                </span>
                            </p>
                        </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                        <button
                            type="button"
                            onClick={() => {
                                if (voiceOn) {
                                    stopNimoVoice();
                                    setSpeakingId(null);
                                }
                                setVoiceOn((v) => !v);
                            }}
                            title={voiceOn ? "Voice ON (click to mute)" : "Turn voice ON"}
                            aria-label={voiceOn ? "Mute Nimo voice" : "Unmute Nimo voice"}
                            className="flex h-8 items-center gap-1 rounded-full border px-2.5 font-mono-code text-[9.5px] font-bold uppercase transition-colors"
                            style={{
                                borderColor: voiceOn ? "var(--accent)" : "var(--border-hover)",
                                backgroundColor: voiceOn ? "var(--accent-soft)" : "transparent",
                                color: voiceOn ? "var(--accent)" : "var(--text-muted)",
                            }}
                        >
                            {voiceOn ? "Voice ON" : "Voice OFF"}
                        </button>
                        <button
                            type="button"
                            onClick={closeNimoPanel}
                            aria-label="Close Nimo"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border-hover)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
                        >
                            ×
                        </button>
                    </div>
                </div>

                {/* Message Stream */}
                <div className="studio-scroll flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3.5 py-3.5">
                    {messages.map((m) => {
                        const isUser = m.role === "user";
                        return (
                            <div
                                key={m.id}
                                className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                            >
                                <div
                                    className={`max-w-[85%] rounded-[20px] px-3.5 py-2.5 text-[13px] leading-[1.52] ${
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
                                    <p className="whitespace-pre-wrap break-words">
                                        {isUser ? m.text : renderRichText(m.text)}
                                    </p>
                                    {m.actions && m.actions.length > 0 && (
                                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                                            {m.actions.map((act) => (
                                                <button
                                                    key={`${m.id}-${act.target}-${act.label}`}
                                                    type="button"
                                                    onClick={() => runAction(act.target)}
                                                    className="rounded-full border border-[var(--accent)]/45 bg-[var(--accent-soft)] px-2.5 py-1 font-mono-code text-[10px] font-bold text-accent transition-colors hover:bg-[var(--accent)] hover:text-[var(--accent-fg)]"
                                                >
                                                    {act.label}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                {!isUser && (
                                    <button
                                        type="button"
                                        onClick={() => toggleSpeak(m.id, m.text)}
                                        className="mt-1 px-1 font-mono-code text-[9.5px] text-[var(--text-muted)] hover:text-accent"
                                    >
                                        {speakingId === m.id ? "Stop voice" : "Replay voice"}
                                    </button>
                                )}
                            </div>
                        );
                    })}
                    {busy && (
                        <div className="flex w-fit items-center gap-1.5 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-recessed)] px-3.5 py-3">
                            <span className="studio-typing-dot h-1.5 w-1.5 rounded-full bg-accent" style={{ animationDelay: "0ms" }} />
                            <span className="studio-typing-dot h-1.5 w-1.5 rounded-full bg-accent" style={{ animationDelay: "140ms" }} />
                            <span className="studio-typing-dot h-1.5 w-1.5 rounded-full bg-accent" style={{ animationDelay: "280ms" }} />
                        </div>
                    )}
                    <div ref={endRef} />
                </div>

                {/* Quick Chips */}
                <div className="shrink-0 border-t border-[var(--border-color)]/50 px-3 py-2">
                    <div className="studio-scroll scroll-edge-fade flex gap-1.5 overflow-x-auto">
                        {QUICK_CHIPS.map((q) => (
                            <button
                                key={q}
                                type="button"
                                disabled={busy}
                                onClick={() => void sendQuestion(q)}
                                className="shrink-0 rounded-full border border-[var(--border-color)] bg-[var(--surface-recessed)] px-2.5 py-1 text-[10.5px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)]/60 hover:text-accent disabled:opacity-45"
                            >
                                {q}
                            </button>
                        ))}
                    </div>
                </div>

                {micError && (
                    <p className="mx-3 mb-1 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-[10.5px] leading-snug text-rose-300">
                        {micError}
                    </p>
                )}

                {/* Messenger Composer — Voice & Text ONLY (zero image upload!) */}
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        void sendQuestion(input);
                    }}
                    className="flex shrink-0 items-center gap-2 bg-[var(--bg-card-solid)] px-3 pb-3 pt-1.5"
                >
                    <div className="flex h-10 min-w-0 flex-1 items-center gap-1 rounded-full border border-[var(--border-color)] bg-[var(--bg-primary)] pl-4 pr-1 transition-colors duration-150 focus-within:border-[var(--accent)]/60">
                        <input
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            placeholder={listening ? "Listening..." : "Message Nimo..."}
                            className="composer-input min-w-0 flex-1 border-0 bg-transparent text-[16px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/85 sm:text-[13px]"
                        />
                        <button
                            type="button"
                            onClick={() => setMicLang((l) => (l === "en-US" ? "bn-BD" : "en-US"))}
                            title="Mic input language (EN / BN)"
                            className="flex h-7 shrink-0 items-center justify-center rounded-full px-2 font-mono-code text-[9.5px] font-bold tracking-wide text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-recessed)] hover:text-accent"
                        >
                            {micLang === "en-US" ? "EN" : "BN"}
                        </button>
                        <button
                            type="button"
                            onClick={toggleMic}
                            aria-label={listening ? "Stop voice input" : "Speak to Nimo"}
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-all active:scale-90 ${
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
                    <button
                        type="submit"
                        disabled={busy || !input.trim()}
                        aria-label="Send question to Nimo"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-all duration-150 active:scale-90 disabled:cursor-default disabled:bg-[var(--surface-recessed)] disabled:text-[var(--text-muted)]/55 disabled:shadow-none"
                        style={
                            !busy && input.trim()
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
                </form>
            </aside>

            {/* Right-Edge Peeking Sidebar AI Companion (rotate -90deg -> pull/tap straightens to 0deg) */}
            <div className="fixed right-0 top-[75%] z-[96] -translate-y-1/2 select-none">
                {!open && !dragging && (showHint || hovered) && (
                    <span className="pointer-events-none absolute right-[52px] top-1/2 hidden -translate-y-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--accent)]/45 bg-[var(--bg-card-solid)]/95 px-3 py-1 font-heading text-[11px] font-bold text-[var(--text-primary)] shadow-lg backdrop-blur-sm sm:inline-flex">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                        Ask <span className="text-accent">Nimo AI</span>
                    </span>
                )}
                {/* Always-visible crisp upright AI badge so visitors instantly recognize the assistant */}
                {!open && (
                    <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-1.5 right-2.5 z-10 inline-flex items-center gap-1 rounded-full border border-[var(--bg-primary)] px-1.5 py-[1.5px] font-mono-code text-[8px] font-extrabold uppercase leading-none tracking-[0.06em] shadow-sm"
                        style={{
                            backgroundColor: "var(--accent)",
                            color: "var(--accent-fg)",
                            opacity: dragging ? 0 : 1,
                            transition: "opacity 180ms ease",
                        }}
                    >
                        <span
                            className="h-1 w-1 rounded-full opacity-80"
                            style={{ backgroundColor: "currentColor" }}
                        />
                        AI
                    </span>
                )}
                <button
                    type="button"
                    onPointerDown={handleEdgePointerDown}
                    onPointerMove={handleEdgePointerMove}
                    onPointerUp={finishEdgePointer}
                    onPointerCancel={finishEdgePointer}
                    onKeyDown={handleEdgeKeyDown}
                    onMouseEnter={() => setHovered(true)}
                    onMouseLeave={() => setHovered(false)}
                    data-cursor-tag="AI"
                    aria-label="Pull or click Nimo AI assistant"
                    aria-expanded={open}
                    style={{
                        touchAction: "none",
                        transform: `translate3d(${edgeTranslateX}px, 0, 0) rotate(${edgeRotateDeg}deg) scale(${edgeScaleX}, ${edgeScaleY})`,
                        transition: dragging
                            ? "none"
                            : "transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 220ms ease",
                        opacity: open ? 0 : 1,
                        pointerEvents: open ? "none" : "auto",
                        filter: "drop-shadow(0 6px 14px rgba(0, 0, 0, 0.5))",
                    }}
                    className="flex h-12 w-12 cursor-grab items-center justify-center rounded-full bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-[var(--accent)] active:cursor-grabbing"
                >
                    <span
                        className={`inline-flex items-center justify-center ${
                            !open && !dragging && !hovered ? "nimo-peek-breathe" : ""
                        }`}
                    >
                        <NimoRobot size={48} mood={mood} jelly={false} />
                    </span>
                </button>
            </div>
        </>
    );
}
