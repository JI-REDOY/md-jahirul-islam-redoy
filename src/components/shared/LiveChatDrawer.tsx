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
import { useVisualViewport } from "@/lib/useVisualViewport";
import ChatLightbox from "./ChatLightbox";

const STORAGE_KEY = "jiredoy-live-chat-session-v1";
const EMAIL_TOKENS_KEY = "jiredoy-live-chat-email-tokens-v1";

interface SavedSession {
    threadId: string;
    token: string;
    name: string;
    email: string;
}

interface PendingImage {
    file: File;
    previewUrl: string;
    name: string;
}

type EmailTokenVault = Record<string, { threadId: string; token: string }>;

function isEmojiOnly(text: string): boolean {
    const trimmed = text.trim();
    if (!trimmed || trimmed.length > 24) return false;
    // Reject ASCII letters/digits/basic punctuation
    if (/[a-zA-Z0-9.,!?;:'"()\-_=+@#$%^&*/\\<>]/.test(trimmed)) return false;
    return /\p{Extended_Pictographic}/u.test(trimmed);
}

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

    const vv = useVisualViewport(640, open);

    const lastCursorRef = useRef<string>("");
    const activeThreadIdRef = useRef<string | null>(null);
    const hasMessagesRef = useRef(false);
    const scrollRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const draftRef = useRef("");
    const pollBusyRef = useRef(false);
    const nearBottomRef = useRef(true);
    const prevVvHeightRef = useRef<number | null>(null);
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

    const jumpToBottom = useCallback((scrollMode: "instant" | "smooth" = "smooth") => {
        const el = scrollRef.current;
        if (!el) return;
        nearBottomRef.current = true;
        setShowJumpLatest(false);
        if (scrollMode === "instant") {
            el.scrollTop = el.scrollHeight;
        } else {
            el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
        }
    }, []);

    // Keep latest message pinned smoothly when mobile keyboard opens/resizes viewport
    useEffect(() => {
        if (!open || !session || !vv.isNarrow || vv.height === null) return;
        const prevH = prevVvHeightRef.current;
        prevVvHeightRef.current = vv.height;
        if (prevH !== null && prevH !== vv.height && nearBottomRef.current) {
            const raf = requestAnimationFrame(() => jumpToBottom("instant"));
            return () => cancelAnimationFrame(raf);
        }
    }, [vv.height, vv.isNarrow, open, session, jumpToBottom]);

    // Commit-safe auto-scroll after messages mount or drawer opens
    useEffect(() => {
        if (!open || !session) return;
        const scrollMode = pendingScrollRef.current;
        if (!scrollMode) return;
        const el = scrollRef.current;
        if (!el) return;
        pendingScrollRef.current = null;

        if (scrollMode === "instant") {
            jumpToBottom("instant");
            const raf = requestAnimationFrame(() => jumpToBottom("instant"));
            return () => cancelAnimationFrame(raf);
        }
        if (scrollMode === "smooth") {
            const raf = requestAnimationFrame(() => jumpToBottom("smooth"));
            return () => cancelAnimationFrame(raf);
        }
        if (scrollMode === "ifNear") {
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
        ta.style.height = `${Math.min(108, Math.max(24, ta.scrollHeight))}px`;
    }, [draft]);

    const handleStreamScroll = useCallback(() => {
        const el = scrollRef.current;
        if (!el) return;
        const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
        // Ignore tiny resize shifts while keyboard animates
        const near = dist < 120;
        if (near) nearBottomRef.current = true;
        else if (dist > 220) nearBottomRef.current = false;
        setShowJumpLatest(dist > 220);
    }, []);

    useEffect(() => {
        const raf = requestAnimationFrame(() => {
            const saved = loadSavedSession();
            if (saved) {
                setSession(saved);
                // Mirror existing active session into email vault so clicking "New" later can restore it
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

    // Lock background scroll cleanly on mobile full-screen Messenger sheet while open
    useEffect(() => {
        if (!open || typeof window === "undefined") return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape" && !lightboxUrl) setOpen(false);
        };
        window.addEventListener("keydown", onKey);
        const isMobile = window.innerWidth < 640;
        const prevOverflow = document.body.style.overflow;
        const prevOverscroll = document.body.style.overscrollBehavior;
        if (isMobile) {
            document.body.style.overflow = "hidden";
            document.body.style.overscrollBehavior = "none";
        }
        return () => {
            window.removeEventListener("keydown", onKey);
            if (isMobile) {
                document.body.style.overflow = prevOverflow;
                document.body.style.overscrollBehavior = prevOverscroll;
            }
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
            setNotice("Chat cleared from your device.");
        } catch {
            setError("Network error — could not delete chat.");
        } finally {
            setDeleting(false);
        }
    };

    const canSend = !sending && !uploadingImg && (Boolean(draft.trim()) || Boolean(pendingImg));

    if (!hydrated) return null;

    // On mobile (<640px), pin strictly to visualViewport so header stays at top & composer sits 0px above keyboard!
    const mobileSheetStyle: React.CSSProperties = vv.isNarrow
        ? {
              top: `${vv.offsetTop}px`,
              height: vv.height ? `${vv.height}px` : "100dvh",
              bottom: "auto",
              transform: open ? "translate3d(0, 0, 0)" : "translate3d(0, 100%, 0)",
              opacity: open ? 1 : 0,
              transition: open
                  ? "transform 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease"
                  : "transform 200ms cubic-bezier(0.4, 0, 1, 1), opacity 160ms ease",
          }
        : {
              transform: open
                  ? "translate3d(0, 0, 0) scale(1, 1)"
                  : `translate3d(${originOffset.x}px, ${originOffset.y}px, 0) scale(0.18, 0.08)`,
              opacity: open ? 1 : 0,
              transition: open
                  ? "transform 360ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease"
                  : "transform 240ms cubic-bezier(0.4, 0, 1, 1), opacity 180ms ease",
          };

    return (
        <>
            <div
                className={`fixed inset-0 z-[140] transition-opacity duration-200 ${
                    open ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
                }`}
                aria-hidden={!open}
            >
                {/* Desktop dimmed scrim */}
                <button
                    type="button"
                    aria-label="Close live chat"
                    onClick={() => setOpen(false)}
                    className="hidden h-full w-full cursor-default sm:block"
                    style={{
                        backgroundColor: isLight ? "rgba(15,23,42,0.28)" : "rgba(0,0,0,0.55)",
                    }}
                />

                {/* Mobile: Full-screen Messenger edge-to-edge locked to visualViewport | Desktop: Floating Studio panel */}
                <aside
                    role="dialog"
                    aria-modal="true"
                    aria-label="Live chat with MD Jahirul Islam Redoy"
                    className="fixed inset-x-0 flex flex-col overflow-hidden bg-[var(--bg-card-solid)] sm:inset-x-auto sm:bottom-auto sm:right-5 sm:top-[64px] sm:h-[min(620px,calc(100svh-76px))] sm:w-[408px] sm:origin-top-right sm:rounded-[24px] sm:border sm:border-[var(--border-hover)] sm:shadow-[0_28px_72px_-18px_rgba(0,0,0,0.65)]"
                    style={mobileSheetStyle}
                >
                    {/* Compact Messenger Header (ALWAYS pinned above keyboard!) */}
                    <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-color)]/85 bg-[var(--bg-card-solid)] px-3.5 py-2.5 sm:px-4 sm:py-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                            <button
                                type="button"
                                onClick={() => setOpen(false)}
                                aria-label="Back to portfolio"
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-recessed)] hover:text-[var(--text-primary)] sm:hidden"
                            >
                                <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="m15 18-6-6 6-6" />
                                </svg>
                            </button>

                            <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-heading text-xs font-extrabold"
                                style={{
                                    backgroundColor: "var(--accent)",
                                    color: "var(--accent-fg)",
                                }}
                            >
                                JR
                                <span
                                    className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[var(--bg-card-solid)]"
                                    style={{ backgroundColor: liveChatEnabled ? emerald : "#F59E0B" }}
                                />
                            </div>

                            <div className="min-w-0">
                                <h2 className="truncate font-heading text-[14.5px] font-bold leading-tight text-[var(--text-primary)]">
                                    Redoy
                                </h2>
                                <p className="truncate text-[11px] leading-tight text-[var(--text-muted)]">
                                    {session
                                        ? threadStatus === "open"
                                            ? "Active now · Live synced"
                                            : "Closed · Send msg to reopen"
                                        : liveChatEnabled
                                          ? "Active now · Replies on Telegram"
                                          : "Away · Leave a message"}
                                </p>
                            </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                            {session && !confirmDelete && (
                                <>
                                    <button
                                        type="button"
                                        onClick={handleResetChat}
                                        title="Switch email / start new chat"
                                        className="rounded-full px-2.5 py-1 font-mono-code text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-recessed)] hover:text-accent"
                                    >
                                        New
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setConfirmDelete(true)}
                                        aria-label="Delete this chat permanently"
                                        title="Delete chat"
                                        className="flex h-8 w-8 items-center justify-center rounded-full text-rose-400/90 transition-colors hover:bg-rose-500/12"
                                    >
                                        <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M3 6h18" />
                                            <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                                            <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                                        </svg>
                                    </button>
                                </>
                            )}
                            {session && confirmDelete && (
                                <>
                                    <button
                                        type="button"
                                        disabled={deleting}
                                        onClick={() => void handleDeleteChat()}
                                        className="rounded-full bg-rose-500 px-2.5 py-1 font-mono-code text-[10px] font-bold uppercase text-white disabled:opacity-55"
                                    >
                                        {deleting ? "..." : "Delete"}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setConfirmDelete(false)}
                                        className="rounded-full border border-[var(--border-hover)] px-2 py-1 font-mono-code text-[10px] text-[var(--text-secondary)]"
                                    >
                                        No
                                    </button>
                                </>
                            )}
                            <button
                                type="button"
                                onClick={() => setOpen(false)}
                                aria-label="Close chat panel"
                                className="hidden h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-recessed)] hover:text-[var(--text-primary)] sm:flex"
                            >
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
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
                            className={`studio-scroll flex min-h-0 flex-1 flex-col justify-between overflow-y-auto overscroll-contain px-4 py-3 sm:px-5 sm:py-4 ${
                                vv.keyboardOpen ? "pb-3" : "pb-[max(16px,env(safe-area-inset-bottom))]"
                            }`}
                        >
                            <div className="flex flex-col gap-2.5">
                                <div className="rounded-2xl bg-[var(--surface-recessed)] px-3.5 py-2.5">
                                    <p className="font-heading text-[13.5px] font-bold leading-snug text-[var(--text-primary)]">
                                        Got a role, project, or quick question?
                                    </p>
                                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
                                        Enter your email to start — returning on this device with the same email reopens your previous chat.
                                    </p>
                                </div>

                                <label className="flex flex-col gap-1">
                                    <span className="font-mono-code text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">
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
                                    <span className="font-mono-code text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">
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
                                    <span className="font-mono-code text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                        Message
                                    </span>
                                    <textarea
                                        required
                                        rows={2}
                                        maxLength={1500}
                                        value={firstMsg}
                                        onChange={(e) => setFirstMsg(e.target.value)}
                                        placeholder="Hi Redoy, we'd love to talk about..."
                                        className="resize-none rounded-xl border border-[var(--border-hover)] bg-[var(--bg-primary)] px-3.5 py-2 text-[16px] leading-relaxed text-[var(--text-primary)] outline-none transition-colors focus:border-[var(--accent)] sm:text-[13px]"
                                    />
                                </label>

                                {notice && (
                                    <p className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-[11.5px] text-emerald-400">
                                        {notice}
                                    </p>
                                )}

                                {error && (
                                    <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-[11.5px] text-rose-400">
                                        {error}
                                    </p>
                                )}
                            </div>

                            <div className="mt-3 flex shrink-0 flex-col gap-1.5 pt-1">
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
                            {/* Messages Stream — fills exact remaining height above keyboard */}
                            <div className="relative min-h-0 flex-1 overflow-hidden">
                                <div
                                    ref={scrollRef}
                                    onScroll={handleStreamScroll}
                                    className="studio-scroll flex h-full flex-col overflow-y-auto overscroll-contain px-3.5 py-3"
                                >
                                    {messages.length === 0 ? (
                                        <p className="my-auto text-center font-mono-code text-[11px] text-[var(--text-muted)]">
                                            Loading conversation...
                                        </p>
                                    ) : (
                                        messages
                                            .filter((m) => m.sender !== "system")
                                            .map((m, idx, arr) => {
                                            const isVisitor = m.sender === "visitor";
                                            const prev = arr[idx - 1];
                                            const next = arr[idx + 1];
                                            const samePrev = prev?.sender === m.sender;
                                            const sameNext = next?.sender === m.sender;
                                            const gapPrevMin = prev
                                                ? (new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime()) / 60000
                                                : 999;
                                            const gapNextMin = next
                                                ? (new Date(next.createdAt).getTime() - new Date(m.createdAt).getTime()) / 60000
                                                : 999;
                                            const showTime = !sameNext || gapNextMin > 5;
                                            const isGroupStart = !samePrev || gapPrevMin > 5;
                                            const isGroupEnd = !sameNext || gapNextMin > 5;
                                            const emojiBig = !m.imageUrl && isEmojiOnly(m.text);
                                            const stamp = formatChatTime(m.createdAt);

                                            return (
                                                <div
                                                    key={m.id}
                                                    className={`flex flex-col ${isVisitor ? "items-end" : "items-start"} ${
                                                        isGroupStart ? "mt-2.5 first:mt-0" : "mt-[3px]"
                                                    }`}
                                                >
                                                    <div className={`flex max-w-[82%] items-end gap-2 ${isVisitor ? "flex-row-reverse" : "flex-row"}`}>
                                                        {!isVisitor && (
                                                            <div className="w-6 shrink-0">
                                                                {isGroupEnd && (
                                                                    <span
                                                                        className="flex h-6 w-6 items-center justify-center rounded-full font-heading text-[8.5px] font-extrabold"
                                                                        style={{
                                                                            backgroundColor: "var(--accent)",
                                                                            color: "var(--accent-fg)",
                                                                        }}
                                                                    >
                                                                        JR
                                                                    </span>
                                                                )}
                                                            </div>
                                                        )}

                                                        <div
                                                            className={`overflow-hidden ${
                                                                emojiBig
                                                                    ? "px-1 py-0.5 text-[28px] leading-tight"
                                                                    : m.imageUrl && !m.text
                                                                      ? "rounded-[18px] p-1"
                                                                      : `rounded-[18px] px-3.5 py-2 text-[14px] leading-[1.42] ${
                                                                            isVisitor
                                                                                ? isGroupEnd
                                                                                    ? "rounded-br-[5px]"
                                                                                    : "rounded-br-[10px]"
                                                                                : isGroupEnd
                                                                                  ? "rounded-bl-[5px]"
                                                                                  : "rounded-bl-[10px]"
                                                                        }`
                                                            } ${
                                                                emojiBig
                                                                    ? ""
                                                                    : isVisitor
                                                                      ? ""
                                                                      : "bg-[var(--surface-recessed)] text-[var(--text-primary)]"
                                                            }`}
                                                            style={
                                                                !emojiBig && isVisitor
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
                                                                    className={`block w-full overflow-hidden rounded-2xl focus:outline-none ${
                                                                        m.text ? "mb-1.5" : ""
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
                                                                        className="max-h-56 w-full max-w-[230px] rounded-2xl object-cover"
                                                                    />
                                                                </button>
                                                            )}
                                                            {m.text && (
                                                                <p className="whitespace-pre-wrap break-words">
                                                                    {m.text}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>

                                                    {showTime && (
                                                        <span
                                                            className={`mt-1 text-[10px] text-[var(--text-muted)] ${
                                                                isVisitor ? "pr-1" : "pl-9"
                                                            }`}
                                                        >
                                                            {stamp.time}
                                                        </span>
                                                    )}
                                                </div>
                                            );
                                        })
                                    )}
                                </div>

                                {showJumpLatest && (
                                    <button
                                        type="button"
                                        onClick={() => jumpToBottom("smooth")}
                                        className="absolute bottom-2.5 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full border border-[var(--border-hover)] bg-[var(--bg-card-solid)] px-3 py-1.5 font-mono-code text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--text-primary)] shadow-lg"
                                    >
                                        <span>↓ Latest</span>
                                    </button>
                                )}
                            </div>

                            {/* Messenger Composer — sits flush right above mobile keyboard */}
                            <form
                                onSubmit={handleSend}
                                className={`flex shrink-0 flex-col gap-1.5 border-t border-[var(--border-color)]/75 bg-[var(--bg-card-solid)] px-2.5 pt-2 sm:px-3 sm:pb-3 ${
                                    vv.keyboardOpen ? "pb-2" : "pb-[max(10px,env(safe-area-inset-bottom))]"
                                }`}
                            >
                                {error && (
                                    <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] text-rose-400">
                                        {error}
                                    </p>
                                )}

                                {pendingImg && (
                                    <div className="flex items-center gap-2 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-recessed)] p-1.5">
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
                                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-all hover:bg-[var(--accent-soft)] hover:text-accent active:scale-90 disabled:opacity-40"
                                    >
                                        <svg width={19} height={19} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <rect width="18" height="18" x="3" y="3" rx="3" ry="3" />
                                            <circle cx="9" cy="9" r="1.8" />
                                            <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
                                        </svg>
                                    </button>

                                    <div className="flex min-h-[38px] min-w-0 flex-1 items-end gap-0.5 rounded-[22px] border border-[var(--border-color)] bg-[var(--bg-primary)] py-[3px] pl-3.5 pr-[3px] transition-colors duration-150 focus-within:border-[var(--accent)]/60">
                                        <textarea
                                            ref={inputRef}
                                            rows={1}
                                            maxLength={1500}
                                            value={draft}
                                            onFocus={() => {
                                                setTimeout(() => jumpToBottom("instant"), 120);
                                            }}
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
                                            placeholder={voice.listening ? "Listening..." : "Message..."}
                                            className="composer-input studio-scroll max-h-[108px] min-h-[24px] min-w-0 flex-1 resize-none border-0 bg-transparent py-[4px] text-[16px] leading-[22px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/85 sm:text-[13.5px]"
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
                                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all duration-150 active:scale-90 disabled:cursor-default disabled:bg-[var(--surface-recessed)] disabled:text-[var(--text-muted)]/55 disabled:shadow-none"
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
