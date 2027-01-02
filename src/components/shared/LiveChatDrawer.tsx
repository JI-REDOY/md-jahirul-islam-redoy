"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useTheme } from "@/context/ThemeContext";
import { usePortfolio } from "./PortfolioProvider";
import {
    ChatMessageDTO,
    formatChatTime,
    LiveChatOpenDetail,
    OPEN_LIVE_CHAT_EVENT,
} from "@/lib/chat-types";
import { useVoiceTyping } from "@/lib/useVoiceTyping";
import ChatLightbox from "./ChatLightbox";

const STORAGE_KEY = "jiredoy-live-chat-session-v1";
const EMAIL_TOKENS_KEY = "jiredoy-live-chat-email-tokens-v1";

interface SavedSession {
    threadId: string;
    token: string;
    name: string;
    email: string;
}

type EmailTokenVault = Record<string, { threadId: string; token: string }>;

function loadEmailVault(): EmailTokenVault {
    try {
        const raw = localStorage.getItem(EMAIL_TOKENS_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw) as unknown;
        if (!parsed || typeof parsed !== "object") return {};
        return parsed as EmailTokenVault;
    } catch {
        return {};
    }
}

function saveEmailToken(email: string, threadId: string, token: string) {
    try {
        const key = email.trim().toLowerCase();
        if (!key || !threadId || !token) return;
        const vault = loadEmailVault();
        vault[key] = { threadId, token };
        localStorage.setItem(EMAIL_TOKENS_KEY, JSON.stringify(vault));
    } catch {
        // ignore storage quota errors
    }
}

function removeEmailToken(email: string) {
    try {
        const key = email.trim().toLowerCase();
        if (!key) return;
        const vault = loadEmailVault();
        if (!(key in vault)) return;
        delete vault[key];
        localStorage.setItem(EMAIL_TOKENS_KEY, JSON.stringify(vault));
    } catch {
        // ignore storage quota errors
    }
}

interface PendingImage {
    file: File;
    previewUrl: string;
    name: string;
}

function loadSavedSession(): SavedSession | null {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as Partial<SavedSession>;
        if (
            typeof parsed.threadId === "string" &&
            typeof parsed.token === "string" &&
            typeof parsed.name === "string" &&
            typeof parsed.email === "string"
        ) {
            return {
                threadId: parsed.threadId,
                token: parsed.token,
                name: parsed.name,
                email: parsed.email,
            };
        }
        return null;
    } catch {
        return null;
    }
}

function persistSession(s: SavedSession | null) {
    try {
        if (!s) localStorage.removeItem(STORAGE_KEY);
        else localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
    } catch {
        // ignore storage quota errors
    }
}

export default function LiveChatDrawer() {
    const { aboutData, siteConfig } = usePortfolio();
    const liveChatEnabled = siteConfig.sections?.liveChat !== false;
    const { mode } = useTheme();
    const isLight = mode === "light";
    const emerald = isLight ? "#047857" : "#34D399";

    const [open, setOpen] = useState(false);
    const [session, setSession] = useState<SavedSession | null>(null);
    const [messages, setMessages] = useState<ChatMessageDTO[]>([]);
    const [threadStatus, setThreadStatus] = useState<"open" | "closed">("open");
    const [hydrated, setHydrated] = useState(false);

    // Start form fields
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [firstMsg, setFirstMsg] = useState("");

    // Active reply field
    const [draft, setDraft] = useState("");
    const [sending, setSending] = useState(false);
    const [uploadingImg, setUploadingImg] = useState(false);
    const [pendingImg, setPendingImg] = useState<PendingImage | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
    const [showJumpLatest, setShowJumpLatest] = useState(false);

    const lastCursorRef = useRef<string>("");
    const activeThreadIdRef = useRef<string | null>(null);
    const hasMessagesRef = useRef(false);
    const scrollRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const draftRef = useRef("");
    const pollBusyRef = useRef(false);
    const nearBottomRef = useRef(true);
    const pendingScrollRef = useRef<"instant" | "smooth" | "ifNear" | null>(null);
    const [originOffset, setOriginOffset] = useState<{ x: number; y: number }>({
        x: 0,
        y: -28,
    });

    useEffect(() => {
        hasMessagesRef.current = messages.length > 0;
    }, [messages.length]);

    useEffect(() => {
        activeThreadIdRef.current = session?.threadId ?? null;
    }, [session?.threadId]);

    useEffect(() => {
        draftRef.current = draft;
    }, [draft]);

    useEffect(() => {
        const url = pendingImg?.previewUrl;
        return () => {
            if (url) URL.revokeObjectURL(url);
        };
    }, [pendingImg?.previewUrl]);

    const voice = useVoiceTyping({
        getBaseText: () => draftRef.current,
        onTranscript: (nextText) => setDraft(nextText),
        onError: (msg) => setError(msg),
    });

    const jumpToBottom = useCallback((mode: "instant" | "smooth" = "smooth") => {
        const el = scrollRef.current;
        if (!el) return;
        nearBottomRef.current = true;
        setShowJumpLatest(false);
        if (mode === "instant") {
            el.scrollTop = el.scrollHeight;
        } else {
            el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
        }
    }, []);

    // Commit-safe auto-scroll after messages mount or drawer opens
    useEffect(() => {
        if (!open || !session) return;
        const mode = pendingScrollRef.current;
        if (!mode) return;
        const el = scrollRef.current;
        if (!el) return;
        pendingScrollRef.current = null;

        if (mode === "instant") {
            jumpToBottom("instant");
            const raf = requestAnimationFrame(() => jumpToBottom("instant"));
            return () => cancelAnimationFrame(raf);
        }
        if (mode === "smooth") {
            const raf = requestAnimationFrame(() => jumpToBottom("smooth"));
            return () => cancelAnimationFrame(raf);
        }
        if (mode === "ifNear") {
            if (nearBottomRef.current) {
                const raf = requestAnimationFrame(() => jumpToBottom("smooth"));
                return () => cancelAnimationFrame(raf);
            }
            setShowJumpLatest(true);
        }
    }, [open, session, messages.length, jumpToBottom]);

    // Auto-grow reply textarea
    useEffect(() => {
        const ta = inputRef.current;
        if (!ta) return;
        ta.style.height = "auto";
        ta.style.height = `${Math.min(112, Math.max(24, ta.scrollHeight))}px`;
    }, [draft]);

    const handleStreamScroll = useCallback(() => {
        const el = scrollRef.current;
        if (!el) return;
        const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
        const near = dist < 140;
        nearBottomRef.current = near;
        setShowJumpLatest(!near);
    }, []);

    useEffect(() => {
        const raf = requestAnimationFrame(() => {
            const saved = loadSavedSession();
            if (saved) {
                setSession(saved);
                // Mirror existing active session into the email vault so clicking "New" later can still restore it
                saveEmailToken(saved.email, saved.threadId, saved.token);
            }
            setHydrated(true);
        });
        return () => cancelAnimationFrame(raf);
    }, []);

    useEffect(() => {
        const onOpen = (ev: Event) => {
            const custom = ev as CustomEvent<LiveChatOpenDetail>;
            const o = custom.detail?.origin;
            if (o && typeof window !== "undefined" && window.innerWidth >= 640) {
                const targetRight = window.innerWidth - 20;
                const targetTop = 64;
                setOriginOffset({
                    x: Math.round(o.x - targetRight),
                    y: Math.round(o.y - targetTop),
                });
            } else {
                setOriginOffset({ x: 0, y: 28 });
            }
            nearBottomRef.current = true;
            pendingScrollRef.current = "instant";
            setOpen(true);
            setError(null);
        };
        window.addEventListener(OPEN_LIVE_CHAT_EVENT, onOpen);
        return () => window.removeEventListener(OPEN_LIVE_CHAT_EVENT, onOpen);
    }, []);

    // Lock background scroll cleanly on mobile sheets while chat is open
    useEffect(() => {
        if (!open || typeof window === "undefined") return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape" && !lightboxUrl) setOpen(false);
        };
        window.addEventListener("keydown", onKey);
        const isMobile = window.innerWidth < 640;
        const prevOverflow = document.body.style.overflow;
        if (isMobile) document.body.style.overflow = "hidden";
        return () => {
            window.removeEventListener("keydown", onKey);
            if (isMobile) document.body.style.overflow = prevOverflow;
        };
    }, [open, lightboxUrl]);

    const mergeMessages = useCallback((incoming: ChatMessageDTO[], scrollMode: "smooth" | "ifNear") => {
        if (incoming.length === 0) return;
        setMessages((prev) => {
            const seen = new Set(prev.map((m) => m.id));
            let added = false;
            const next = [...prev];
            for (const m of incoming) {
                if (!seen.has(m.id)) {
                    seen.add(m.id);
                    next.push(m);
                    added = true;
                }
            }
            if (!added) return prev;
            const last = next[next.length - 1];
            if (last?.createdAt) lastCursorRef.current = last.createdAt;
            pendingScrollRef.current =
                scrollMode === "smooth" || nearBottomRef.current ? "smooth" : "ifNear";
            return next;
        });
    }, []);

    const fetchUpdates = useCallback(
        async (fullReload = false) => {
            if (!session || pollBusyRef.current) return;
            const requestedThreadId = session.threadId;
            pollBusyRef.current = true;
            try {
                const after = fullReload ? "" : lastCursorRef.current;
                const params = new URLSearchParams({
                    threadId: requestedThreadId,
                    read: "1",
                });
                if (after) params.set("after", after);

                const res = await fetch(`/api/chat/messages?${params.toString()}`, {
                    headers: { "x-chat-token": session.token },
                    cache: "no-store",
                });

                if (activeThreadIdRef.current !== requestedThreadId) return;

                if (res.status === 401 || res.status === 404) {
                    removeEmailToken(session.email);
                    persistSession(null);
                    setSession(null);
                    setMessages([]);
                    lastCursorRef.current = "";
                    setError("Previous chat session ended. Start a new chat anytime.");
                    return;
                }
                if (!res.ok) return;

                const data = (await res.json()) as {
                    thread?: { threadId?: string; status?: "open" | "closed" };
                    messages?: ChatMessageDTO[];
                };
                if (data.thread?.status) setThreadStatus(data.thread.status);
                // Sync canonical threadId if duplicate email threads were merged server-side
                if (data.thread?.threadId && data.thread.threadId !== session.threadId) {
                    const updated: SavedSession = {
                        ...session,
                        threadId: data.thread.threadId,
                    };
                    persistSession(updated);
                    saveEmailToken(updated.email, updated.threadId, updated.token);
                    setSession(updated);
                }
                if (Array.isArray(data.messages) && data.messages.length > 0) {
                    if (fullReload) {
                        pendingScrollRef.current = "instant";
                        setMessages(data.messages);
                        const last = data.messages[data.messages.length - 1];
                        lastCursorRef.current = last?.createdAt || "";
                    } else {
                        mergeMessages(data.messages, "ifNear");
                    }
                }
            } catch {
                // ignore transient network blip
            } finally {
                pollBusyRef.current = false;
            }
        },
        [session, mergeMessages]
    );

    // Load immediately when drawer opens with an existing session, and poll every 2.5s while visible
    useEffect(() => {
        if (!open || !session) return;
        const raf = requestAnimationFrame(() => {
            if (hasMessagesRef.current) {
                jumpToBottom("instant");
            }
            void fetchUpdates(!hasMessagesRef.current);
        });

        const interval = window.setInterval(() => {
            if (document.visibilityState === "visible") {
                void fetchUpdates(false);
            }
        }, 2500);

        const onVis = () => {
            if (document.visibilityState === "visible") {
                void fetchUpdates(false);
            }
        };
        document.addEventListener("visibilitychange", onVis);

        return () => {
            cancelAnimationFrame(raf);
            window.clearInterval(interval);
            document.removeEventListener("visibilitychange", onVis);
        };
    }, [open, session, fetchUpdates, jumpToBottom]);

    const handleStartChat = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setNotice(null);
        setSending(true);
        try {
            const normalizedEmail = email.trim().toLowerCase();
            const headers: Record<string, string> = { "Content-Type": "application/json" };
            const vaultToken = loadEmailVault()[normalizedEmail]?.token;
            const saved = loadSavedSession();
            const tokenToTry =
                vaultToken ||
                (saved && saved.email.trim().toLowerCase() === normalizedEmail
                    ? saved.token
                    : "");
            if (tokenToTry) headers["x-chat-token"] = tokenToTry;

            const res = await fetch("/api/chat/session", {
                method: "POST",
                headers,
                body: JSON.stringify({
                    name: name.trim(),
                    email: normalizedEmail,
                    message: firstMsg.trim(),
                }),
            });
            const data = (await res.json()) as {
                ok?: boolean;
                error?: string;
                threadId?: string;
                token?: string;
                messages?: ChatMessageDTO[];
            };
            if (!res.ok || !data.threadId || !data.token) {
                setError(data.error || "Could not start chat. Please try again.");
                return;
            }

            const nextSession: SavedSession = {
                threadId: data.threadId,
                token: data.token,
                name: name.trim(),
                email: normalizedEmail,
            };
            persistSession(nextSession);
            saveEmailToken(nextSession.email, nextSession.threadId, nextSession.token);
            pendingScrollRef.current = "instant";
            nearBottomRef.current = true;
            setSession(nextSession);
            setThreadStatus("open");
            const initial = Array.isArray(data.messages) ? data.messages : [];
            setMessages(initial);
            lastCursorRef.current = initial[initial.length - 1]?.createdAt || "";
            setFirstMsg("");
        } catch {
            setError("Network error. Please check your connection or email directly.");
        } finally {
            setSending(false);
        }
    };

    const pickImage = (file: File | undefined | null) => {
        if (!file) return;
        setError(null);
        const allowed = ["image/png", "image/jpeg", "image/webp"];
        if (!allowed.includes(file.type)) {
            setError("Only PNG, JPEG, or WebP images are supported.");
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            setError("Image max size is 5MB.");
            return;
        }
        const previewUrl = URL.createObjectURL(file);
        setPendingImg({ file, previewUrl, name: file.name || "pasted-image.png" });
    };

    const handleSend = async (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!session) return;
        const text = draft.trim();
        const imgToSend = pendingImg;
        if ((!text && !imgToSend) || sending || uploadingImg) return;

        voice.stop();
        setError(null);
        setNotice(null);
        setSending(true);
        try {
            let uploadedImage: { url: string; width?: number; height?: number } | null = null;
            if (imgToSend) {
                setUploadingImg(true);
                const form = new FormData();
                form.append("file", imgToSend.file);
                form.append("threadId", session.threadId);
                const upRes = await fetch("/api/chat/upload", {
                    method: "POST",
                    headers: { "x-chat-token": session.token },
                    body: form,
                });
                const upData = (await upRes.json()) as {
                    ok?: boolean;
                    error?: string;
                    image?: { url?: string; width?: number; height?: number };
                };
                setUploadingImg(false);
                if (!upRes.ok || !upData.image?.url) {
                    setError(upData.error || "Image upload failed.");
                    setSending(false);
                    return;
                }
                uploadedImage = {
                    url: upData.image.url,
                    width: upData.image.width,
                    height: upData.image.height,
                };
            }

            const res = await fetch("/api/chat/messages", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "x-chat-token": session.token,
                },
                body: JSON.stringify({
                    threadId: session.threadId,
                    text,
                    ...(uploadedImage
                        ? {
                              imageUrl: uploadedImage.url,
                              imageWidth: uploadedImage.width,
                              imageHeight: uploadedImage.height,
                          }
                        : {}),
                }),
            });
            const data = (await res.json()) as {
                ok?: boolean;
                error?: string;
                threadId?: string;
                status?: "open" | "closed";
                message?: ChatMessageDTO;
            };
            if (!res.ok || !data.message) {
                setError(data.error || "Message failed to send.");
                return;
            }
            if (data.status) setThreadStatus(data.status);
            if (data.threadId && data.threadId !== session.threadId) {
                const updated: SavedSession = { ...session, threadId: data.threadId };
                persistSession(updated);
                saveEmailToken(updated.email, updated.threadId, updated.token);
                setSession(updated);
            }
            mergeMessages([data.message], "smooth");
            setDraft("");
            setPendingImg(null);
            if (inputRef.current) inputRef.current.style.height = "24px";
        } catch {
            setError("Network error — message not sent.");
        } finally {
            setUploadingImg(false);
            setSending(false);
        }
    };

    const handleResetChat = () => {
        voice.stop();
        persistSession(null);
        setSession(null);
        setMessages([]);
        lastCursorRef.current = "";
        setDraft("");
        setPendingImg(null);
        setConfirmDelete(false);
        setShowJumpLatest(false);
        setError(null);
        setNotice(null);
    };

    const handleDeleteChat = async () => {
        if (!session || deleting) return;
        voice.stop();
        setDeleting(true);
        setError(null);
        try {
            const res = await fetch(
                `/api/chat/messages?threadId=${encodeURIComponent(session.threadId)}`,
                {
                    method: "DELETE",
                    headers: { "x-chat-token": session.token },
                }
            );
            if (!res.ok && res.status !== 404) {
                const data = (await res.json().catch(() => ({}))) as { error?: string };
                setError(data.error || "Could not delete chat. Please try again.");
                return;
            }
            removeEmailToken(session.email);
            persistSession(null);
            setSession(null);
            setMessages([]);
            lastCursorRef.current = "";
            setDraft("");
            setPendingImg(null);
            setConfirmDelete(false);
            setShowJumpLatest(false);
            setNotice("Chat permanently deleted.");
        } catch {
            setError("Network error — could not delete chat.");
        } finally {
            setDeleting(false);
        }
    };

    const canSend = !sending && !uploadingImg && (Boolean(draft.trim()) || Boolean(pendingImg));

    if (!hydrated) return null;

    return (
        <>
            <div
                className={`fixed inset-0 z-[120] transition-opacity duration-200 ${
                    open ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
                }`}
                aria-hidden={!open}
            >
                {/* Lightweight dimmed scrim (zero heavy blur lag) */}
                <button
                    type="button"
                    aria-label="Close live chat"
                    onClick={() => setOpen(false)}
                    className="absolute inset-0 h-full w-full cursor-default"
                    style={{
                        backgroundColor: isLight ? "rgba(15,23,42,0.28)" : "rgba(0,0,0,0.55)",
                    }}
                />

                {/* Floating Rounded Studio Chat Panel — morphs smoothly out of the Live Chat button! */}
                <aside
                    role="dialog"
                    aria-modal="true"
                    aria-label="Live chat with MD Jahirul Islam Redoy"
                    className="origin-bottom sm:origin-top-right absolute inset-x-2.5 bottom-[max(10px,env(safe-area-inset-bottom))] top-[max(12px,env(safe-area-inset-top))] flex flex-col overflow-hidden rounded-[24px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)] shadow-[0_28px_72px_-18px_rgba(0,0,0,0.65)] sm:inset-x-auto sm:bottom-auto sm:right-5 sm:top-[64px] sm:h-[min(620px,calc(100svh-76px))] sm:w-[408px]"
                    style={{
                        transform: open
                            ? "translate3d(0, 0, 0) scale(1, 1)"
                            : `translate3d(${originOffset.x}px, ${originOffset.y}px, 0) scale(0.18, 0.08)`,
                        opacity: open ? 1 : 0,
                        transition: open
                            ? "transform 360ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease"
                            : "transform 240ms cubic-bezier(0.4, 0, 1, 1), opacity 180ms ease",
                    }}
                >
                    {/* Header */}
                    <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border-color)] px-5 py-3.5">
                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <h2 className="font-heading text-[15px] font-bold uppercase tracking-[0.08em] text-[var(--text-primary)]">
                                    Live Chat &middot; Redoy
                                </h2>
                                <span
                                    className={`rounded-full px-2 py-0.5 font-mono-code text-[8.5px] font-bold uppercase tracking-[0.1em] ${
                                        liveChatEnabled
                                            ? "bg-emerald-500/15"
                                            : "bg-amber-500/15 text-amber-400"
                                    }`}
                                    style={liveChatEnabled ? { color: emerald } : undefined}
                                >
                                    {liveChatEnabled ? "Open" : "Closed"}
                                </span>
                            </div>
                            <p className="mt-0.5 truncate font-mono-code text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                                {session
                                    ? `${session.name} · ${session.email}`
                                    : liveChatEnabled
                                      ? "Real-time · straight to my admin & Telegram"
                                      : "Offline now · leave a message, I'll reply soon"}
                            </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                            {session && !confirmDelete && (
                                <>
                                    <button
                                        type="button"
                                        onClick={() => setConfirmDelete(true)}
                                        aria-label="Delete this chat permanently"
                                        className="rounded-full border border-rose-500/35 px-2.5 py-1 font-mono-code text-[9.5px] font-semibold uppercase tracking-[0.1em] text-rose-400 transition-colors hover:bg-rose-500/10"
                                    >
                                        Delete
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleResetChat}
                                        className="rounded-full border border-[var(--border-hover)] px-2.5 py-1 font-mono-code text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-accent"
                                    >
                                        New
                                    </button>
                                </>
                            )}
                            {session && confirmDelete && (
                                <>
                                    <button
                                        type="button"
                                        disabled={deleting}
                                        onClick={() => void handleDeleteChat()}
                                        className="rounded-full bg-rose-500 px-2.5 py-1 font-mono-code text-[9.5px] font-bold uppercase tracking-[0.1em] text-white disabled:opacity-55"
                                    >
                                        {deleting ? "..." : "Confirm"}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setConfirmDelete(false)}
                                        className="rounded-full border border-[var(--border-hover)] px-2 py-1 font-mono-code text-[9.5px] text-[var(--text-secondary)]"
                                    >
                                        Cancel
                                    </button>
                                </>
                            )}
                            <button
                                type="button"
                                onClick={() => setOpen(false)}
                                aria-label="Close chat panel"
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-hover)] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
                            >
                                <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    className="h-4 w-4"
                                >
                                    <path d="M18 6 6 18" />
                                    <path d="m6 6 12 12" />
                                </svg>
                            </button>
                        </div>
                    </div>

                    {/* Body */}
                    {!session ? (
                        <form
                            onSubmit={handleStartChat}
                            className="flex flex-1 flex-col justify-between overflow-y-auto px-5 py-4"
                        >
                            <div className="flex flex-col gap-3">
                                <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-recessed)] px-3.5 py-3">
                                    <p className="font-heading text-[13.5px] font-bold leading-snug text-[var(--text-primary)]">
                                        Hey! Got a role, project, or quick question?
                                    </p>
                                    <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
                                        {liveChatEnabled
                                            ? "Drop your email and start chatting — messages appear live in my studio inbox and ping my Telegram instantly."
                                            : "I'm currently closed for live chat, but you can still leave your email & message — I'll get it on Telegram and reply soon."}
                                    </p>
                                </div>

                                <label className="flex flex-col gap-1">
                                    <span className="font-mono-code text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--text-muted)]">
                                        Your Name
                                    </span>
                                    <input
                                        type="text"
                                        required
                                        minLength={2}
                                        maxLength={60}
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        placeholder="e.g. Sarah Rahman"
                                        className="h-10 rounded-xl border border-[var(--border-hover)] bg-[var(--bg-primary)] px-3.5 text-[16px] text-[var(--text-primary)] outline-none transition-colors focus:border-[var(--accent)] sm:text-[13px]"
                                    />
                                </label>

                                <label className="flex flex-col gap-1">
                                    <span className="font-mono-code text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--text-muted)]">
                                        Your Email
                                    </span>
                                    <input
                                        type="email"
                                        required
                                        maxLength={120}
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="you@company.com"
                                        className="h-10 rounded-xl border border-[var(--border-hover)] bg-[var(--bg-primary)] px-3.5 text-[16px] text-[var(--text-primary)] outline-none transition-colors focus:border-[var(--accent)] sm:text-[13px]"
                                    />
                                </label>

                                <label className="flex flex-col gap-1">
                                    <span className="font-mono-code text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--text-muted)]">
                                        Message
                                    </span>
                                    <textarea
                                        required
                                        rows={3}
                                        maxLength={1500}
                                        value={firstMsg}
                                        onChange={(e) => setFirstMsg(e.target.value)}
                                        placeholder="Hi Redoy, we'd love to talk about..."
                                        className="resize-none rounded-xl border border-[var(--border-hover)] bg-[var(--bg-primary)] px-3.5 py-2.5 text-[16px] leading-relaxed text-[var(--text-primary)] outline-none transition-colors focus:border-[var(--accent)] sm:text-[13px]"
                                    />
                                </label>

                                {notice && (
                                    <p className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-[12px] text-emerald-400">
                                        {notice}
                                    </p>
                                )}

                                {error && (
                                    <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-[12px] text-rose-400">
                                        {error}
                                    </p>
                                )}
                            </div>

                            <div className="mt-4 flex flex-col gap-2 pb-0.5">
                                <button
                                    type="submit"
                                    disabled={sending}
                                    className="flex h-11 w-full items-center justify-center gap-2 rounded-full font-heading text-xs font-bold uppercase tracking-[0.14em] transition-opacity hover:opacity-90 disabled:opacity-55"
                                    style={{
                                        backgroundColor: "var(--accent)",
                                        color: "var(--accent-fg)",
                                    }}
                                >
                                    <span>{sending ? "Starting..." : "Start Live Chat"}</span>
                                    <span aria-hidden="true">↗</span>
                                </button>
                                <a
                                    href={`mailto:${aboutData.email}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-center font-mono-code text-[10px] text-[var(--text-muted)] transition-colors hover:text-accent"
                                >
                                    Prefer email? {aboutData.email} ↗
                                </a>
                            </div>
                        </form>
                    ) : (
                        <>
                            {/* Live Thread Status Strip */}
                            <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-color)] bg-[var(--surface-recessed)] px-5 py-2 font-mono-code text-[9.5px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                <span className="flex items-center gap-1.5">
                                    <span
                                        className="h-1.5 w-1.5 rounded-full"
                                        style={{
                                            backgroundColor:
                                                threadStatus === "open" ? emerald : "var(--text-muted)",
                                        }}
                                    />
                                    {threadStatus === "open"
                                        ? "Live synced · replies appear automatically"
                                        : "Closed by Redoy — send a message to reopen"}
                                </span>
                            </div>

                            {/* Messages Stream */}
                            <div className="relative min-h-0 flex-1 overflow-hidden">
                                <div
                                    ref={scrollRef}
                                    onScroll={handleStreamScroll}
                                    className="studio-scroll flex h-full flex-col gap-3 overflow-y-auto overscroll-contain px-4 py-4"
                                >
                                    {messages.length === 0 ? (
                                        <p className="my-auto text-center font-mono-code text-[11px] text-[var(--text-muted)]">
                                            Loading conversation...
                                        </p>
                                    ) : (
                                        messages.map((m) => {
                                            const isVisitor = m.sender === "visitor";
                                            const stamp = formatChatTime(m.createdAt);
                                            return (
                                                <div
                                                    key={m.id}
                                                    className={`flex flex-col ${
                                                        isVisitor ? "items-end" : "items-start"
                                                    }`}
                                                >
                                                    {!isVisitor && (
                                                        <span className="mb-1 ml-1 font-mono-code text-[9px] font-bold uppercase tracking-[0.14em] text-accent">
                                                            Redoy
                                                        </span>
                                                    )}
                                                    <div
                                                        className={`max-w-[82%] overflow-hidden rounded-2xl ${
                                                            m.imageUrl && !m.text
                                                                ? "p-1.5"
                                                                : "px-3.5 py-2.5"
                                                        } ${
                                                            isVisitor
                                                                ? "rounded-br-sm"
                                                                : "rounded-bl-sm border border-[var(--border-hover)] bg-[var(--surface-recessed)] text-[var(--text-primary)]"
                                                        }`}
                                                        style={
                                                            isVisitor
                                                                ? {
                                                                      backgroundColor: "var(--accent)",
                                                                      color: "var(--accent-fg)",
                                                                  }
                                                                : undefined
                                                        }
                                                    >
                                                        {m.imageUrl && (
                                                            <button
                                                                type="button"
                                                                onClick={() => setLightboxUrl(m.imageUrl!)}
                                                                className={`block w-full overflow-hidden rounded-xl focus:outline-none ${
                                                                    m.text ? "mb-2" : ""
                                                                }`}
                                                                aria-label="Open attached image"
                                                            >
                                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                                <img
                                                                    src={m.imageUrl}
                                                                    alt="Chat attachment"
                                                                    onLoad={() => {
                                                                        if (nearBottomRef.current) {
                                                                            jumpToBottom("instant");
                                                                        }
                                                                    }}
                                                                    className="max-h-56 w-full max-w-[240px] rounded-xl object-cover transition-transform duration-150 hover:scale-[1.02]"
                                                                />
                                                            </button>
                                                        )}
                                                        {m.text && (
                                                            <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed">
                                                                {m.text}
                                                            </p>
                                                        )}
                                                    </div>
                                                    <span className="mt-1 px-1 font-mono-code text-[9px] text-[var(--text-muted)]">
                                                        {stamp.time}
                                                    </span>
                                                </div>
                                            );
                                        })
                                    )}
                                </div>

                                {showJumpLatest && (
                                    <button
                                        type="button"
                                        onClick={() => jumpToBottom("smooth")}
                                        className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full border border-[var(--border-hover)] bg-[var(--bg-card-solid)]/95 px-3 py-1.5 font-mono-code text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--text-primary)] shadow-lg backdrop-blur-sm transition-colors hover:border-[var(--accent)] hover:text-accent"
                                    >
                                        <span>↓ Latest</span>
                                    </button>
                                )}
                            </div>

                            {/* Composer — Image Attach + Voice Typing (EN/BN) + Capsule Input */}
                            <form
                                onSubmit={handleSend}
                                className="flex shrink-0 flex-col gap-2 border-t border-[var(--border-color)] bg-[var(--bg-card-solid)] px-3 pb-3 pt-2.5 sm:px-3.5"
                            >
                                {error && (
                                    <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-400">
                                        {error}
                                    </p>
                                )}

                                {pendingImg && (
                                    <div className="flex items-center gap-2.5 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-recessed)] p-2">
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                            src={pendingImg.previewUrl}
                                            alt={pendingImg.name}
                                            className="h-10 w-10 shrink-0 rounded-xl object-cover"
                                        />
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                                                {pendingImg.name}
                                            </p>
                                            <p className="font-mono-code text-[10px] text-accent">
                                                {uploadingImg ? "Uploading photo..." : "Ready to send"}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            disabled={uploadingImg || sending}
                                            onClick={() => setPendingImg(null)}
                                            aria-label="Remove selected image"
                                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--bg-card-solid)] text-sm text-[var(--text-secondary)] hover:text-rose-400 disabled:opacity-40"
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
                                        pickImage(e.target.files?.[0]);
                                        e.target.value = "";
                                    }}
                                />

                                <div className="flex w-full min-w-0 items-end gap-1.5">
                                    <button
                                        type="button"
                                        disabled={sending || uploadingImg}
                                        onClick={() => fileInputRef.current?.click()}
                                        title="Attach image"
                                        aria-label="Attach image"
                                        className="flex h-10 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-all hover:bg-[var(--accent-soft)] hover:text-accent active:scale-90 disabled:opacity-40"
                                    >
                                        <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <rect width="18" height="18" x="3" y="3" rx="3" ry="3" />
                                            <circle cx="9" cy="9" r="1.8" />
                                            <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
                                        </svg>
                                    </button>

                                    <div className="flex min-h-[40px] min-w-0 flex-1 items-end gap-0.5 rounded-[22px] border border-[var(--border-color)] bg-[var(--bg-primary)] py-[4px] pl-3.5 pr-[4px] transition-colors duration-150 focus-within:border-[var(--accent)]/60">
                                        <textarea
                                            ref={inputRef}
                                            rows={1}
                                            maxLength={1500}
                                            value={draft}
                                            onChange={(e) => setDraft(e.target.value)}
                                            onPaste={(e) => {
                                                const items = e.clipboardData?.items;
                                                if (!items) return;
                                                for (let i = 0; i < items.length; i++) {
                                                    if (items[i]?.type.startsWith("image/")) {
                                                        pickImage(items[i].getAsFile());
                                                        break;
                                                    }
                                                }
                                            }}
                                            onKeyDown={(e) => {
                                                if (e.key === "Enter" && !e.shiftKey) {
                                                    e.preventDefault();
                                                    void handleSend();
                                                }
                                            }}
                                            placeholder={voice.listening ? "Listening..." : "Message Redoy..."}
                                            className="composer-input studio-scroll max-h-28 min-h-[24px] min-w-0 flex-1 resize-none border-0 bg-transparent py-[4px] text-[16px] leading-[22px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/85 sm:text-[13px]"
                                        />

                                        <button
                                            type="button"
                                            onClick={voice.toggleLang}
                                            title="Switch voice typing language (EN / BN)"
                                            className="flex h-[30px] shrink-0 items-center justify-center rounded-full px-1.5 font-mono-code text-[9.5px] font-bold tracking-wide text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-recessed)] hover:text-accent"
                                        >
                                            {voice.lang === "en-US" ? "EN" : "BN"}
                                        </button>

                                        <button
                                            type="button"
                                            onClick={voice.toggle}
                                            title={voice.listening ? "Stop voice typing" : "Voice type message"}
                                            aria-label={voice.listening ? "Stop voice typing" : "Start voice typing"}
                                            className={`flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full transition-all active:scale-90 ${
                                                voice.listening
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
                                        disabled={!canSend}
                                        aria-label="Send message"
                                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-all duration-150 active:scale-90 disabled:cursor-default disabled:bg-[var(--surface-recessed)] disabled:text-[var(--text-muted)]/55 disabled:shadow-none"
                                        style={
                                            canSend
                                                ? {
                                                      backgroundColor: "var(--accent)",
                                                      color: "var(--accent-fg)",
                                                      boxShadow: "0 4px 14px -3px var(--accent-glow)",
                                                  }
                                                : undefined
                                        }
                                    >
                                        {sending || uploadingImg ? (
                                            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                                        ) : (
                                            <svg width={16} height={16} viewBox="0 0 24 24" fill="currentColor" className="translate-x-[-0.5px] translate-y-[0.5px]">
                                                <path d="M2.6 3.3a1 1 0 0 1 1.1-.2l17.4 8a1 1 0 0 1 0 1.8l-17.4 8a1 1 0 0 1-1.36-1.22l2.22-6.66H12a1 1 0 1 0 0-2H4.56L2.34 4.36a1 1 0 0 1 .26-1.06Z" />
                                            </svg>
                                        )}
                                    </button>
                                </div>
                            </form>
                        </>
                    )}
                </aside>
            </div>

            <ChatLightbox url={lightboxUrl} onClose={() => setLightboxUrl(null)} />
        </>
    );
}
