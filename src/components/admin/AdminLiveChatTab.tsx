"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    ChatMessageDTO,
    formatChatTime,
    PublicChatThread,
} from "@/lib/chat-types";
import { useVoiceTyping } from "@/lib/useVoiceTyping";
import { useVisualViewport } from "@/lib/useVisualViewport";
import ChatLightbox from "@/components/shared/ChatLightbox";
import AdminPager from "./AdminPager";

const THREADS_PAGE_SIZE = 8;

interface PendingImage {
    file: File;
    previewUrl: string;
    name: string;
}

function isEmojiOnly(text: string): boolean {
    const trimmed = text.trim();
    if (!trimmed || trimmed.length > 24) return false;
    if (/[a-zA-Z0-9.,!?;:'"()\-_=+@#$%^&*/\\<>]/.test(trimmed)) return false;
    return /\p{Extended_Pictographic}/u.test(trimmed);
}

function initialsOf(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "V";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

function sortThreadsLatest(list: PublicChatThread[]): PublicChatThread[] {
    return [...list].sort((a, b) => {
        const starDiff = Number(Boolean(b.starred)) - Number(Boolean(a.starred));
        if (starDiff !== 0) return starDiff;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
}

export default function AdminLiveChatTab({
    onUnreadChange,
    notify,
}: {
    onUnreadChange?: (count: number) => void;
    notify: (msg: string, tone?: "ok" | "err") => void;
}) {
    const [threads, setThreads] = useState<PublicChatThread[]>([]);
    const [loadingThreads, setLoadingThreads] = useState(true);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [messages, setMessages] = useState<ChatMessageDTO[]>([]);
    const [loadingMsgs, setLoadingMsgs] = useState(false);
    const [search, setSearch] = useState("");
    const [vipOnly, setVipOnly] = useState(false);
    const [threadPage, setThreadPage] = useState(1);
    const [reply, setReply] = useState("");
    const [sending, setSending] = useState(false);
    const [uploadingImg, setUploadingImg] = useState(false);
    const [pendingImg, setPendingImg] = useState<PendingImage | null>(null);
    const [composerErr, setComposerErr] = useState<string | null>(null);
    const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [showJumpLatest, setShowJumpLatest] = useState(false);

    const vv = useVisualViewport(1024, Boolean(selectedId));

    const lastCursorRef = useRef("");
    const seenDeleteEventsRef = useRef<Set<string>>(new Set());
    const activeThreadIdRef = useRef<string | null>(null);
    const scrollRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const replyRef = useRef("");
    const nearBottomRef = useRef(true);
    const prevVvHeightRef = useRef<number | null>(null);
    const pendingScrollRef = useRef<"instant" | "smooth" | "ifNear" | null>(null);

    useEffect(() => {
        activeThreadIdRef.current = selectedId;
    }, [selectedId]);

    useEffect(() => {
        replyRef.current = reply;
    }, [reply]);

    useEffect(() => {
        const url = pendingImg?.previewUrl;
        return () => {
            if (url) URL.revokeObjectURL(url);
        };
    }, [pendingImg?.previewUrl]);

    // Lock outer page scroll on mobile/tablet while full-screen Messenger thread is open
    useEffect(() => {
        if (!selectedId || !vv.isNarrow || typeof document === "undefined") return;
        const prevOverflow = document.body.style.overflow;
        const prevOverscroll = document.body.style.overscrollBehavior;
        document.body.style.overflow = "hidden";
        document.body.style.overscrollBehavior = "none";
        return () => {
            document.body.style.overflow = prevOverflow;
            document.body.style.overscrollBehavior = prevOverscroll;
        };
    }, [selectedId, vv.isNarrow]);

    const voice = useVoiceTyping({
        getBaseText: () => replyRef.current,
        onTranscript: (nextText) => setReply(nextText),
        onError: (msg) => setComposerErr(msg),
    });

    const activeThread = useMemo(
        () => threads.find((t) => t.threadId === selectedId) ?? null,
        [threads, selectedId]
    );

    const vipCount = useMemo(() => threads.filter((t) => Boolean(t.starred)).length, [threads]);

    const filteredThreads = useMemo(() => {
        const q = search.trim().toLowerCase();
        return threads.filter((t) => {
            if (vipOnly && !t.starred) return false;
            if (!q) return true;
            return (
                t.name.toLowerCase().includes(q) ||
                t.email.toLowerCase().includes(q) ||
                t.lastMessageText.toLowerCase().includes(q)
            );
        });
    }, [threads, search, vipOnly]);

    const threadTotalPages = Math.max(1, Math.ceil(filteredThreads.length / THREADS_PAGE_SIZE));
    const safeThreadPage = Math.min(threadPage, threadTotalPages);
    const pagedThreads = useMemo(
        () =>
            filteredThreads.slice(
                (safeThreadPage - 1) * THREADS_PAGE_SIZE,
                safeThreadPage * THREADS_PAGE_SIZE
            ),
        [filteredThreads, safeThreadPage]
    );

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

    // Keep latest message pinned smoothly when mobile keyboard opens/resizes viewport
    useEffect(() => {
        if (!selectedId || !vv.isNarrow || vv.height === null) return;
        const prevH = prevVvHeightRef.current;
        prevVvHeightRef.current = vv.height;
        if (prevH !== null && prevH !== vv.height && nearBottomRef.current) {
            const raf = requestAnimationFrame(() => jumpToBottom("instant"));
            return () => cancelAnimationFrame(raf);
        }
    }, [vv.height, vv.isNarrow, selectedId, jumpToBottom]);

    // Commit-safe auto-scroll AFTER React mounts message bubbles
    useEffect(() => {
        if (!selectedId || loadingMsgs) return;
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
    }, [selectedId, loadingMsgs, messages.length, jumpToBottom]);

    useEffect(() => {
        const ta = inputRef.current;
        if (!ta) return;
        ta.style.height = "auto";
        ta.style.height = `${Math.min(108, Math.max(24, ta.scrollHeight))}px`;
    }, [reply]);

    const handleStreamScroll = useCallback(() => {
        const el = scrollRef.current;
        if (!el) return;
        const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
        if (dist < 120) nearBottomRef.current = true;
        else if (dist > 220) nearBottomRef.current = false;
        setShowJumpLatest(dist > 220);
    }, []);

    const loadThreads = useCallback(async () => {
        try {
            const res = await fetch("/api/admin/chat/threads", { cache: "no-store" });
            if (!res.ok) return;
            const data = (await res.json()) as {
                threads?: PublicChatThread[];
                totalUnread?: number;
            };
            const list = sortThreadsLatest(Array.isArray(data.threads) ? data.threads : []);
            setThreads(list);
            if (typeof data.totalUnread === "number") {
                onUnreadChange?.(data.totalUnread);
            }
            const currentId = activeThreadIdRef.current;
            if (currentId && list.length > 0 && !list.some((t) => t.threadId === currentId)) {
                setSelectedId(null);
            }
        } catch {
            // ignore transient network blip
        } finally {
            setLoadingThreads(false);
        }
    }, [onUnreadChange]);

    const loadMessages = useCallback(
        async (threadId: string, fullReload: boolean) => {
            if (fullReload) setLoadingMsgs(true);
            try {
                const params = new URLSearchParams({ read: "1" });
                if (!fullReload && lastCursorRef.current) {
                    params.set("after", lastCursorRef.current);
                }
                const res = await fetch(
                    `/api/admin/chat/threads/${encodeURIComponent(threadId)}?${params.toString()}`,
                    { cache: "no-store" }
                );
                if (!res.ok) return;
                if (activeThreadIdRef.current !== threadId) return;

                const data = (await res.json()) as {
                    thread?: PublicChatThread;
                    messages?: ChatMessageDTO[];
                };
                if (data.thread) {
                    setThreads((prev) => {
                        const updated = sortThreadsLatest(
                            prev.map((t) => (t.threadId === threadId ? data.thread! : t))
                        );
                        onUnreadChange?.(updated.reduce((s, t) => s + t.unreadByAdmin, 0));
                        return updated;
                    });
                }
                const incoming = Array.isArray(data.messages) ? data.messages : [];
                if (fullReload) {
                    for (const m of incoming) {
                        if (m.sender === "system" && m.kind === "visitor_deleted") {
                            seenDeleteEventsRef.current.add(m.id);
                        }
                    }
                    pendingScrollRef.current = "instant";
                    setMessages(incoming);
                    lastCursorRef.current = incoming[incoming.length - 1]?.createdAt || "";
                } else if (incoming.length > 0) {
                    // Only reload once per brand-new delete event (avoid infinite loop with $gte cursor!)
                    const unseenDelete = incoming.find(
                        (m) =>
                            m.sender === "system" &&
                            m.kind === "visitor_deleted" &&
                            !seenDeleteEventsRef.current.has(m.id)
                    );
                    if (unseenDelete) {
                        seenDeleteEventsRef.current.add(unseenDelete.id);
                        const fullRes = await fetch(
                            `/api/admin/chat/threads/${encodeURIComponent(threadId)}?read=1`,
                            { cache: "no-store" }
                        );
                        if (fullRes.ok && activeThreadIdRef.current === threadId) {
                            const fullData = (await fullRes.json()) as {
                                messages?: ChatMessageDTO[];
                            };
                            const fullList = Array.isArray(fullData.messages)
                                ? fullData.messages
                                : [];
                            for (const m of fullList) {
                                if (m.sender === "system" && m.kind === "visitor_deleted") {
                                    seenDeleteEventsRef.current.add(m.id);
                                }
                            }
                            setMessages(fullList);
                            lastCursorRef.current = fullList[fullList.length - 1]?.createdAt || "";
                        }
                        return;
                    }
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
                        lastCursorRef.current = next[next.length - 1]?.createdAt || "";
                        pendingScrollRef.current = nearBottomRef.current ? "smooth" : "ifNear";
                        return next;
                    });
                }
            } catch {
                // ignore
            } finally {
                if (fullReload && activeThreadIdRef.current === threadId) {
                    setLoadingMsgs(false);
                }
            }
        },
        [onUnreadChange]
    );

    useEffect(() => {
        const raf = requestAnimationFrame(() => {
            void loadThreads();
        });
        const id = window.setInterval(() => {
            if (document.visibilityState === "visible") {
                void loadThreads();
            }
        }, 3500);
        return () => {
            cancelAnimationFrame(raf);
            window.clearInterval(id);
        };
    }, [loadThreads]);

    useEffect(() => {
        if (!selectedId) return;
        const raf = requestAnimationFrame(() => {
            void loadMessages(selectedId, true);
        });
        const id = window.setInterval(() => {
            if (document.visibilityState === "visible") {
                void loadMessages(selectedId, false);
            }
        }, 2500);
        return () => {
            cancelAnimationFrame(raf);
            window.clearInterval(id);
        };
    }, [selectedId, loadMessages]);

    const selectThread = useCallback(
        (id: string | null) => {
            voice.stop();
            lastCursorRef.current = "";
            seenDeleteEventsRef.current.clear();
            nearBottomRef.current = true;
            pendingScrollRef.current = id ? "instant" : null;
            setShowJumpLatest(false);
            setMessages([]);
            setConfirmDelete(false);
            setPendingImg(null);
            setComposerErr(null);
            setSelectedId(id);
        },
        [voice]
    );

    const pickImage = (file: File | undefined | null) => {
        if (!file) return;
        setComposerErr(null);
        const allowed = ["image/png", "image/jpeg", "image/webp"];
        if (!allowed.includes(file.type)) {
            setComposerErr("Only PNG, JPEG, or WebP images are supported.");
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            setComposerErr("Image max size is 5MB.");
            return;
        }
        const previewUrl = URL.createObjectURL(file);
        setPendingImg({ file, previewUrl, name: file.name || "pasted-image.png" });
    };

    const handleSendReply = async (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!selectedId) return;
        const text = reply.trim();
        const imgToSend = pendingImg;
        if ((!text && !imgToSend) || sending || uploadingImg) return;

        voice.stop();
        setComposerErr(null);
        setSending(true);

        try {
            let uploadedImage: { url: string; width?: number; height?: number } | null = null;
            if (imgToSend) {
                setUploadingImg(true);
                const form = new FormData();
                form.append("file", imgToSend.file);
                form.append("folder", "live-chat");
                form.append("slot", "chat");
                form.append("removeBg", "false");
                const upRes = await fetch("/api/admin/upload", {
                    method: "POST",
                    body: form,
                });
                const upData = (await upRes.json()) as {
                    ok?: boolean;
                    error?: string;
                    asset?: { url?: string; width?: number; height?: number };
                };
                setUploadingImg(false);
                if (!upRes.ok || !upData.asset?.url) {
                    setComposerErr(upData.error || "Image upload failed.");
                    setSending(false);
                    return;
                }
                uploadedImage = {
                    url: upData.asset.url,
                    width: upData.asset.width,
                    height: upData.asset.height,
                };
            }

            const res = await fetch(
                `/api/admin/chat/threads/${encodeURIComponent(selectedId)}`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        text,
                        ...(uploadedImage
                            ? {
                                  imageUrl: uploadedImage.url,
                                  imageWidth: uploadedImage.width,
                                  imageHeight: uploadedImage.height,
                              }
                            : {}),
                    }),
                }
            );
            const data = (await res.json()) as {
                ok?: boolean;
                error?: string;
                message?: ChatMessageDTO;
            };
            if (!res.ok || !data.message) {
                notify(data.error || "Failed to send reply.", "err");
                setComposerErr(data.error || "Failed to send reply.");
                return;
            }

            pendingScrollRef.current = "smooth";
            nearBottomRef.current = true;
            setMessages((prev) => {
                if (prev.some((m) => m.id === data.message!.id)) return prev;
                const next = [...prev, data.message!];
                lastCursorRef.current = data.message!.createdAt;
                return next;
            });
            const previewText = text ? text.slice(0, 180) : uploadedImage ? "📷 Photo" : "";
            setThreads((prev) =>
                sortThreadsLatest(
                    prev.map((t) =>
                        t.threadId === selectedId
                            ? {
                                  ...t,
                                  status: "open",
                                  lastMessageText: previewText,
                                  lastSender: "admin",
                                  unreadByAdmin: 0,
                                  updatedAt: data.message!.createdAt,
                              }
                            : t
                    )
                )
            );
            setReply("");
            setPendingImg(null);
            if (inputRef.current) inputRef.current.style.height = "24px";
        } catch {
            notify("Network error sending reply.", "err");
            setComposerErr("Network error sending reply.");
        } finally {
            setUploadingImg(false);
            setSending(false);
        }
    };

    const handleToggleStar = async (thread: PublicChatThread) => {
        const nextStarred = !thread.starred;
        const action = nextStarred ? "star" : "unstar";
        setThreads((prev) =>
            sortThreadsLatest(
                prev.map((t) =>
                    t.threadId === thread.threadId ? { ...t, starred: nextStarred } : t
                )
            )
        );
        try {
            const res = await fetch(
                `/api/admin/chat/threads/${encodeURIComponent(thread.threadId)}`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action }),
                }
            );
            if (!res.ok) throw new Error("Failed");
            notify(nextStarred ? `${thread.name} marked as VIP ★` : `${thread.name} removed from VIP.`);
        } catch {
            setThreads((prev) =>
                sortThreadsLatest(
                    prev.map((t) =>
                        t.threadId === thread.threadId ? { ...t, starred: !nextStarred } : t
                    )
                )
            );
            notify("Could not update VIP status.", "err");
        }
    };

    const handleToggleStatus = async () => {
        if (!activeThread) return;
        const action = activeThread.status === "open" ? "close" : "reopen";
        const res = await fetch(
            `/api/admin/chat/threads/${encodeURIComponent(activeThread.threadId)}`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action }),
            }
        );
        if (!res.ok) {
            notify("Could not update conversation status.", "err");
            return;
        }
        const nextStatus = action === "close" ? "closed" : "open";
        setThreads((prev) =>
            prev.map((t) =>
                t.threadId === activeThread.threadId
                    ? { ...t, status: nextStatus }
                    : t
            )
        );
        notify(nextStatus === "closed" ? "Conversation closed." : "Conversation reopened.");
    };

    const handleDeleteThread = async () => {
        if (!activeThread) return;
        const id = activeThread.threadId;
        const res = await fetch(`/api/admin/chat/threads/${encodeURIComponent(id)}`, {
            method: "DELETE",
        });
        if (!res.ok) {
            notify("Failed to delete conversation.", "err");
            return;
        }
        setThreads((prev) => {
            const next = prev.filter((t) => t.threadId !== id);
            onUnreadChange?.(next.reduce((s, t) => s + t.unreadByAdmin, 0));
            return next;
        });
        selectThread(null);
        notify("Conversation deleted.");
    };

    const canSend = !sending && !uploadingImg && (Boolean(reply.trim()) || Boolean(pendingImg));

    // On mobile/tablet (<1024px) when a chat is open, lock thread card full-screen to visualViewport
    // so header NEVER pans off-screen and composer sits 0px above the keyboard (true Messenger feel!)
    const activeMobileOverlayStyle: React.CSSProperties | undefined =
        selectedId && vv.isNarrow
            ? {
                  top: `${vv.offsetTop}px`,
                  height: vv.height ? `${vv.height}px` : "100dvh",
                  bottom: "auto",
              }
            : undefined;

    return (
        <>
            <div
                key="tab-livechat"
                className="grid h-full min-h-[480px] gap-4 lg:min-h-0 lg:grid-cols-12"
            >
                {/* LEFT: Thread Inbox */}
                <div
                    className={`studio-view-enter flex h-full min-h-0 flex-col overflow-hidden rounded-[22px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)] lg:col-span-4 ${
                        selectedId ? "hidden lg:flex" : "flex"
                    }`}
                >
                    <div className="flex shrink-0 flex-col gap-2.5 border-b border-[var(--border-color)] p-3.5 sm:p-4">
                        <div className="flex items-center justify-between gap-2">
                            <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
                                Chats
                            </h2>
                            <span className="rounded-full bg-[var(--surface-recessed)] px-2.5 py-0.5 font-mono-code text-[10px] font-semibold tabular-nums text-[var(--text-secondary)]">
                                {threads.length} total
                            </span>
                        </div>
                        <input
                            type="search"
                            value={search}
                            onChange={(e) => {
                                setSearch(e.target.value);
                                setThreadPage(1);
                            }}
                            placeholder="Search name, email, message..."
                            className="h-9 w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-primary)] px-3.5 text-[16px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)] sm:text-xs"
                        />
                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                onClick={() => {
                                    setVipOnly(false);
                                    setThreadPage(1);
                                }}
                                className={`rounded-full border px-2.5 py-1 font-mono-code text-[10px] font-semibold uppercase tracking-[0.08em] transition-colors ${
                                    !vipOnly
                                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-accent"
                                        : "border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                }`}
                            >
                                All ({threads.length})
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setVipOnly(true);
                                    setThreadPage(1);
                                }}
                                className={`flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono-code text-[10px] font-semibold uppercase tracking-[0.08em] transition-colors ${
                                    vipOnly
                                        ? "border-amber-400/70 bg-amber-400/15 text-amber-400"
                                        : "border-[var(--border-color)] text-[var(--text-muted)] hover:border-amber-400/40 hover:text-amber-400"
                                }`}
                            >
                                <span aria-hidden="true">★</span>
                                <span>VIP ({vipCount})</span>
                            </button>
                        </div>
                    </div>

                    <div className="studio-scroll flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overscroll-contain p-2">
                        {loadingThreads ? (
                            <p className="p-4 text-center font-mono-code text-xs text-[var(--text-muted)]">
                                Loading conversations...
                            </p>
                        ) : filteredThreads.length === 0 ? (
                            <div className="m-auto max-w-[240px] p-4 text-center">
                                <p className="font-heading text-sm font-bold text-[var(--text-primary)]">
                                    {vipOnly ? "No VIP chats yet" : "No messages yet"}
                                </p>
                                <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                                    {vipOnly
                                        ? "Tap the ★ star on any conversation to pin and highlight it here."
                                        : "When visitors message you from your portfolio, they show up here in real time."}
                                </p>
                            </div>
                        ) : (
                            pagedThreads.map((t) => {
                                const active = t.threadId === selectedId;
                                const isVip = Boolean(t.starred);
                                const stamp = formatChatTime(t.updatedAt);
                                return (
                                    <div
                                        key={t.threadId}
                                        role="button"
                                        tabIndex={0}
                                        onClick={() => selectThread(t.threadId)}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter" || e.key === " ") {
                                                e.preventDefault();
                                                selectThread(t.threadId);
                                            }
                                        }}
                                        className={`flex w-full shrink-0 cursor-pointer items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition-colors ${
                                            isVip && active
                                                ? "border-amber-400 bg-amber-400/[0.14]"
                                                : isVip
                                                  ? "border-amber-400/50 bg-amber-400/[0.08] hover:border-amber-400/80 hover:bg-amber-400/[0.12]"
                                                  : active
                                                    ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                                                    : "border-transparent hover:border-[var(--border-color)] hover:bg-[var(--surface-recessed)]"
                                        }`}
                                    >
                                        <span
                                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-heading text-xs font-extrabold ${
                                                isVip
                                                    ? "bg-amber-400/20 text-amber-400 ring-1 ring-amber-400/50"
                                                    : "bg-[var(--surface-recessed)] text-[var(--text-primary)]"
                                            }`}
                                        >
                                            {initialsOf(t.name)}
                                        </span>

                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="flex min-w-0 items-center gap-1.5">
                                                    <span className={`truncate font-heading text-[14px] ${t.unreadByAdmin > 0 ? "font-extrabold text-[var(--text-primary)]" : "font-bold text-[var(--text-primary)]"}`}>
                                                        {t.name}
                                                    </span>
                                                    {isVip && (
                                                        <span className="shrink-0 rounded bg-amber-400/20 px-1.5 py-[1px] font-mono-code text-[8px] font-bold uppercase text-amber-400">
                                                            VIP
                                                        </span>
                                                    )}
                                                    {(t.ipHistory?.length ?? 0) > 1 && (
                                                        <span className="shrink-0 rounded bg-sky-400/15 px-1.5 py-[1px] font-mono-code text-[8px] font-bold uppercase text-sky-400">
                                                            {t.ipHistory!.length} IPs
                                                        </span>
                                                    )}
                                                </div>
                                                <span className="shrink-0 font-mono-code text-[10px] tabular-nums text-[var(--text-muted)]">
                                                    {stamp.rel}
                                                </span>
                                            </div>
                                            <p className="truncate font-mono-code text-[9.5px] text-[var(--text-muted)]">
                                                {t.email}
                                            </p>
                                            <div className="mt-0.5 flex items-center justify-between gap-2">
                                                <span className={`truncate text-xs ${t.unreadByAdmin > 0 ? "font-semibold text-[var(--text-primary)]" : "text-[var(--text-secondary)]"}`}>
                                                    {t.lastSender === "admin" ? "You: " : ""}
                                                    {t.lastMessageText}
                                                </span>
                                                <div className="flex shrink-0 items-center gap-1.5">
                                                    {t.unreadByAdmin > 0 && (
                                                        <span
                                                            className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 font-mono-code text-[10px] font-bold tabular-nums"
                                                            style={{
                                                                backgroundColor: "var(--accent)",
                                                                color: "var(--accent-fg)",
                                                            }}
                                                        >
                                                            {t.unreadByAdmin}
                                                        </span>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            void handleToggleStar(t);
                                                        }}
                                                        aria-label={isVip ? `Unstar ${t.name}` : `Star ${t.name} as VIP`}
                                                        title={isVip ? "Remove VIP star" : "Star / pin as VIP"}
                                                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-transform active:scale-90 ${
                                                            isVip
                                                                ? "text-amber-400"
                                                                : "text-[var(--text-muted)]/55 hover:text-amber-400"
                                                        }`}
                                                    >
                                                        <svg
                                                            width={14}
                                                            height={14}
                                                            viewBox="0 0 24 24"
                                                            fill={isVip ? "currentColor" : "none"}
                                                            stroke="currentColor"
                                                            strokeWidth="2"
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                        >
                                                            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                                                        </svg>
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                    {filteredThreads.length > THREADS_PAGE_SIZE && (
                        <div className="shrink-0 px-3 pb-3">
                            <AdminPager
                                page={safeThreadPage}
                                totalItems={filteredThreads.length}
                                pageSize={THREADS_PAGE_SIZE}
                                onPageChange={setThreadPage}
                                label="chats"
                            />
                        </div>
                    )}
                </div>

                {/* RIGHT: Active Thread Conversation (Full-screen Messenger overlay on mobile, Studio split pane on desktop!) */}
                <div
                    style={activeMobileOverlayStyle}
                    className={`flex flex-col overflow-hidden bg-[var(--bg-card-solid)] lg:relative lg:inset-auto lg:z-auto lg:col-span-8 lg:h-full lg:min-h-0 lg:rounded-[22px] lg:border lg:border-[var(--border-hover)] ${
                        !selectedId
                            ? "hidden lg:flex"
                            : "fixed inset-x-0 z-[140] rounded-none border-0"
                    }`}
                >
                    {!activeThread ? (
                        <div className="m-auto max-w-[320px] p-6 text-center">
                            <p className="font-heading text-base font-bold text-[var(--text-primary)]">
                                Pick a conversation
                            </p>
                            <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                                Replies sync straight back to the visitor&apos;s live chat drawer within
                                seconds.
                            </p>
                        </div>
                    ) : (
                        <>
                            {/* Compact Single-Row Messenger Header (pinned strictly above keyboard!) */}
                            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-color)]/85 bg-[var(--bg-card-solid)] px-2.5 py-2 sm:px-4 sm:py-3">
                                <div className="flex min-w-0 items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => selectThread(null)}
                                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-recessed)] lg:hidden"
                                        aria-label="Back to inbox"
                                    >
                                        <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="m15 18-6-6 6-6" />
                                        </svg>
                                    </button>
                                    <span
                                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-heading text-xs font-extrabold ${
                                            activeThread.starred
                                                ? "bg-amber-400/20 text-amber-400 ring-1 ring-amber-400/50"
                                                : "bg-[var(--surface-recessed)] text-[var(--text-primary)]"
                                        }`}
                                    >
                                        {initialsOf(activeThread.name)}
                                    </span>
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-1.5">
                                            <h3 className="truncate font-heading text-[14.5px] font-bold leading-tight text-[var(--text-primary)]">
                                                {activeThread.name}
                                            </h3>
                                            {activeThread.starred && (
                                                <span className="shrink-0 rounded bg-amber-400/20 px-1.5 py-[1px] font-mono-code text-[8px] font-bold uppercase text-amber-400">
                                                    VIP
                                                </span>
                                            )}
                                        </div>
                                        <a
                                            href={`mailto:${activeThread.email}`}
                                            className="block truncate text-[11px] leading-tight text-[var(--text-muted)] hover:text-accent hover:underline"
                                        >
                                            {activeThread.email}
                                            {activeThread.status === "closed" ? " · Closed" : ""}
                                        </a>
                                    </div>
                                </div>

                                <div className="flex shrink-0 items-center gap-1">
                                    {!confirmDelete ? (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => void handleToggleStar(activeThread)}
                                                aria-label={activeThread.starred ? "Remove VIP star" : "Star as VIP"}
                                                title={activeThread.starred ? "Remove VIP star" : "Star / pin as VIP"}
                                                className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
                                                    activeThread.starred
                                                        ? "bg-amber-400/15 text-amber-400"
                                                        : "text-[var(--text-secondary)] hover:bg-[var(--surface-recessed)] hover:text-amber-400"
                                                }`}
                                            >
                                                <svg
                                                    width={16}
                                                    height={16}
                                                    viewBox="0 0 24 24"
                                                    fill={activeThread.starred ? "currentColor" : "none"}
                                                    stroke="currentColor"
                                                    strokeWidth="2"
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                >
                                                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                                                </svg>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => void handleToggleStatus()}
                                                title={activeThread.status === "open" ? "Close chat" : "Reopen chat"}
                                                className="rounded-full border border-[var(--border-hover)] px-2.5 py-1 font-mono-code text-[9.5px] font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-accent"
                                            >
                                                {activeThread.status === "open" ? "Close" : "Open"}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setConfirmDelete(true)}
                                                aria-label="Delete conversation"
                                                title="Delete conversation"
                                                className="flex h-9 w-9 items-center justify-center rounded-full text-rose-400/90 transition-colors hover:bg-rose-500/12"
                                            >
                                                <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                    <path d="M3 6h18" />
                                                    <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                                                    <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                                                </svg>
                                            </button>
                                        </>
                                    ) : (
                                        <div className="flex items-center gap-1">
                                            <button
                                                type="button"
                                                onClick={() => void handleDeleteThread()}
                                                className="rounded-full bg-rose-500 px-2.5 py-1 font-mono-code text-[10px] font-bold uppercase text-white"
                                            >
                                                Delete
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setConfirmDelete(false)}
                                                className="rounded-full border border-[var(--border-hover)] px-2 py-1 font-mono-code text-[10px]"
                                            >
                                                No
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Compact Admin-Only IP Tracker Strip (Active highlighted, older IPs dimmed "off light") */}
                            {(() => {
                                const ips =
                                    activeThread.ipHistory && activeThread.ipHistory.length > 0
                                        ? activeThread.ipHistory
                                        : activeThread.ip
                                          ? [{ ip: activeThread.ip, ua: activeThread.ua, lastSeenAt: activeThread.updatedAt }]
                                          : [];
                                if (ips.length === 0) return null;
                                const copyIp = (ipVal: string) => {
                                    void navigator.clipboard
                                        ?.writeText(ipVal)
                                        .then(() => notify(`Copied IP: ${ipVal}`))
                                        .catch(() => {});
                                };
                                return (
                                    <div className="studio-scroll flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-[var(--border-color)]/60 bg-[var(--bg-primary)]/45 px-3 py-1.5 sm:px-4">
                                        <span
                                            className={`shrink-0 rounded-md px-1.5 py-0.5 font-mono-code text-[9px] font-bold uppercase tracking-[0.08em] ${
                                                ips.length > 1
                                                    ? "bg-amber-400/15 text-amber-400"
                                                    : "bg-[var(--surface-recessed)] text-[var(--text-muted)]"
                                            }`}
                                        >
                                            {ips.length > 1 ? `${ips.length} IPs` : "IP"}
                                        </span>
                                        {ips.map((entry, idx) => {
                                            const isActive = idx === 0;
                                            const seen = formatChatTime(entry.lastSeenAt);
                                            const titleText = `${isActive ? "Active IP" : "Previous IP"} · Last seen ${seen.shortDate} ${seen.time}${entry.ua ? ` · ${entry.ua}` : ""} (click to copy)`;
                                            return (
                                                <button
                                                    key={entry.ip}
                                                    type="button"
                                                    title={titleText}
                                                    onClick={() => copyIp(entry.ip)}
                                                    className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2 py-[3px] font-mono-code text-[10px] tabular-nums transition-all ${
                                                        isActive
                                                            ? "border-emerald-400/60 bg-emerald-500/15 font-semibold text-emerald-300 shadow-[0_0_12px_-4px_rgba(52,211,153,0.65)]"
                                                            : "border-[var(--border-color)]/70 bg-[var(--bg-card-solid)]/60 text-[var(--text-muted)]/60 opacity-55 hover:opacity-90"
                                                    }`}
                                                >
                                                    <span
                                                        aria-hidden="true"
                                                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                                            isActive
                                                                ? "bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.95)]"
                                                                : "bg-[var(--text-muted)]/45"
                                                        }`}
                                                    />
                                                    <span>{entry.ip}</span>
                                                    {!isActive && seen.rel && (
                                                        <span className="text-[8.5px] opacity-75">
                                                            · {seen.rel}
                                                        </span>
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                );
                            })()}

                            {/* Grouped Messenger Stream */}
                            <div className="relative min-h-0 flex-1 overflow-hidden">
                                <div
                                    ref={scrollRef}
                                    onScroll={handleStreamScroll}
                                    className="studio-scroll flex h-full flex-col overflow-y-auto overscroll-contain px-3.5 py-3"
                                >
                                    {loadingMsgs ? (
                                        <p className="my-auto text-center font-mono-code text-xs text-[var(--text-muted)]">
                                            Loading messages...
                                        </p>
                                    ) : messages.length === 0 ? (
                                        <p className="my-auto text-center font-mono-code text-xs text-[var(--text-muted)]">
                                            No messages in this conversation yet.
                                        </p>
                                    ) : (
                                        messages.map((m, idx) => {
                                            const stamp = formatChatTime(m.createdAt);
                                            if (m.sender === "system") {
                                                const isDeleteEvent = m.kind === "visitor_deleted";
                                                return (
                                                    <div
                                                        key={m.id}
                                                        className="my-3 flex items-center justify-center gap-2"
                                                    >
                                                        <span className="h-px flex-1 bg-[var(--border-color)]/70" />
                                                        <span
                                                            className={`inline-flex max-w-[92%] shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 font-mono-code text-[10px] font-semibold ${
                                                                isDeleteEvent
                                                                    ? "border-rose-400/40 bg-rose-500/10 text-rose-300"
                                                                    : "border-emerald-400/45 bg-emerald-500/10 text-emerald-300 shadow-[0_0_12px_-6px_rgba(52,211,153,0.75)]"
                                                            }`}
                                                        >
                                                            <span
                                                                aria-hidden="true"
                                                                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                                                    isDeleteEvent ? "bg-rose-400" : "bg-emerald-400"
                                                                }`}
                                                            />
                                                            <span className="truncate">
                                                                {isDeleteEvent ? (
                                                                    <>
                                                                        Deleted by visitor
                                                                        {m.prevIp ? ` · IP: ${m.prevIp}` : ""}
                                                                    </>
                                                                ) : m.newIp ? (
                                                                    <>
                                                                        New IP: <strong>{m.newIp}</strong>
                                                                        {m.prevIp ? ` (from ${m.prevIp})` : ""}
                                                                    </>
                                                                ) : (
                                                                    m.text
                                                                )}
                                                            </span>
                                                            <span className="shrink-0 text-[9px] opacity-70">
                                                                · {stamp.time}
                                                            </span>
                                                        </span>
                                                        <span className="h-px flex-1 bg-[var(--border-color)]/70" />
                                                    </div>
                                                );
                                            }
                                            const isDeleted = Boolean(m.deletedByVisitor);
                                            const isAdmin = m.sender === "admin";
                                            const prev = messages[idx - 1];
                                            const next = messages[idx + 1];
                                            const samePrev = prev?.sender === m.sender;
                                            const sameNext = next?.sender === m.sender;
                                            const gapPrevMin = prev
                                                ? (new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime()) / 60000
                                                : 999;
                                            const gapNextMin = next
                                                ? (new Date(next.createdAt).getTime() - new Date(m.createdAt).getTime()) / 60000
                                                : 999;
                                            const isGroupStart = !samePrev || gapPrevMin > 5;
                                            const isGroupEnd = !sameNext || gapNextMin > 5;
                                            const emojiBig = !m.imageUrl && isEmojiOnly(m.text);

                                            return (
                                                <div
                                                    key={m.id}
                                                    className={`flex flex-col ${isAdmin ? "items-end" : "items-start"} ${
                                                        isGroupStart ? "mt-2.5 first:mt-0" : "mt-[3px]"
                                                    }`}
                                                >
                                                    <div className={`flex max-w-[82%] items-end gap-2 ${isAdmin ? "flex-row-reverse" : "flex-row"}`}>
                                                        {!isAdmin && (
                                                            <div className="w-6 shrink-0">
                                                                {isGroupEnd && (
                                                                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--surface-recessed)] font-heading text-[8.5px] font-extrabold text-[var(--text-secondary)]">
                                                                        {initialsOf(activeThread.name)}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        )}

                                                        <div
                                                            className={`overflow-hidden transition-opacity ${
                                                                isDeleted ? "opacity-45" : ""
                                                            } ${
                                                                emojiBig
                                                                    ? "px-1 py-0.5 text-[28px] leading-tight"
                                                                    : m.imageUrl && !m.text
                                                                      ? `rounded-[18px] p-1 ${isDeleted ? "border border-dashed border-rose-400/45" : ""}`
                                                                      : `rounded-[18px] px-3.5 py-2 text-[14px] leading-[1.42] ${
                                                                            isDeleted
                                                                                ? "border border-dashed border-rose-400/45"
                                                                                : ""
                                                                        } ${
                                                                            isAdmin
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
                                                                    : isAdmin
                                                                      ? ""
                                                                      : "bg-[var(--surface-recessed)] text-[var(--text-primary)]"
                                                            }`}
                                                            style={
                                                                !emojiBig && isAdmin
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
                                                                        className={`max-h-60 w-full max-w-[260px] rounded-2xl object-cover ${
                                                                            isDeleted ? "grayscale-[45%]" : ""
                                                                        }`}
                                                                    />
                                                                </button>
                                                            )}
                                                            {m.text && (
                                                                <p className={`whitespace-pre-wrap break-words ${isDeleted ? "italic line-through decoration-rose-400/50" : ""}`}>
                                                                    {m.text}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>

                                                    {(isGroupEnd || isDeleted) && (
                                                        <span
                                                            className={`mt-1 flex items-center gap-1.5 text-[10px] text-[var(--text-muted)] ${
                                                                isAdmin ? "pr-1" : "pl-9"
                                                            }`}
                                                        >
                                                            {isDeleted && (
                                                                <span className="font-mono-code text-[8.5px] font-semibold uppercase tracking-[0.06em] text-rose-400/85">
                                                                    Deleted by visitor
                                                                </span>
                                                            )}
                                                            {isGroupEnd && (
                                                                <span>
                                                                    {stamp.shortDate} · {stamp.time}
                                                                </span>
                                                            )}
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

                            {/* Reply Composer — sits flush right above keyboard */}
                            <form
                                onSubmit={handleSendReply}
                                className={`flex shrink-0 flex-col gap-1.5 border-t border-[var(--border-color)]/75 bg-[var(--bg-card-solid)] px-2.5 pt-2 sm:px-3.5 lg:pb-3 ${
                                    vv.keyboardOpen ? "pb-2" : "pb-[max(10px,env(safe-area-inset-bottom))]"
                                }`}
                            >
                                {composerErr && (
                                    <p className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-1 text-[11px] text-rose-400">
                                        {composerErr}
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
                                            value={reply}
                                            onFocus={() => {
                                                setTimeout(() => jumpToBottom("instant"), 120);
                                            }}
                                            onChange={(e) => setReply(e.target.value)}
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
                                                    void handleSendReply();
                                                }
                                            }}
                                            placeholder={
                                                voice.listening
                                                    ? "Listening..."
                                                    : "Message..."
                                            }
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
                                            title={voice.listening ? "Stop voice typing" : "Voice type reply"}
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
                                        aria-label="Send reply"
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
                </div>
            </div>

            <ChatLightbox url={lightboxUrl} onClose={() => setLightboxUrl(null)} />
        </>
    );
}
