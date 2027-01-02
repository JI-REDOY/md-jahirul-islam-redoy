"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    ChatMessageDTO,
    formatChatTime,
    PublicChatThread,
} from "@/lib/chat-types";
import { useVoiceTyping } from "@/lib/useVoiceTyping";
import ChatLightbox from "@/components/shared/ChatLightbox";
import AdminPager from "./AdminPager";

const THREADS_PAGE_SIZE = 6;

interface PendingImage {
    file: File;
    previewUrl: string;
    name: string;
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

    const lastCursorRef = useRef("");
    const activeThreadIdRef = useRef<string | null>(null);
    const scrollRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const replyRef = useRef("");
    const nearBottomRef = useRef(true);
    const pendingScrollRef = useRef<"instant" | "smooth" | "ifNear" | null>(null);

    useEffect(() => {
        activeThreadIdRef.current = selectedId;
    }, [selectedId]);

    useEffect(() => {
        replyRef.current = reply;
    }, [reply]);

    // Revoke object URL on change/unmount
    useEffect(() => {
        const url = pendingImg?.previewUrl;
        return () => {
            if (url) URL.revokeObjectURL(url);
        };
    }, [pendingImg?.previewUrl]);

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

    // Commit-safe auto-scroll: executes AFTER React mounts the message bubbles in the DOM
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

    // Auto-grow reply textarea cleanly
    useEffect(() => {
        const ta = inputRef.current;
        if (!ta) return;
        ta.style.height = "auto";
        ta.style.height = `${Math.min(112, Math.max(24, ta.scrollHeight))}px`;
    }, [reply]);

    const handleStreamScroll = useCallback(() => {
        const el = scrollRef.current;
        if (!el) return;
        const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
        const near = dist < 140;
        nearBottomRef.current = near;
        setShowJumpLatest(!near);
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
            // If currently selected thread was merged into another, follow gracefully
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
                // Ignore stale responses if admin switched threads mid-request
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
                    pendingScrollRef.current = "instant";
                    setMessages(incoming);
                    lastCursorRef.current = incoming[incoming.length - 1]?.createdAt || "";
                } else if (incoming.length > 0) {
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

    // Poll thread list every 3.5s while visible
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

    // Poll active conversation every 2.5s while visible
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
        // Optimistic update so pinning feels instant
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
            // Rollback on failure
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

    return (
        <>
            <div
                key="tab-livechat"
                className="studio-view-enter grid h-[calc(100svh-168px)] min-h-[460px] gap-4 lg:h-full lg:min-h-0 lg:grid-cols-12"
            >
                {/* LEFT: Thread Inbox */}
                <div
                    className={`flex h-full min-h-0 flex-col overflow-hidden rounded-[22px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)] lg:col-span-4 ${
                        selectedId ? "hidden lg:flex" : "flex"
                    }`}
                >
                    <div className="flex shrink-0 flex-col gap-2.5 border-b border-[var(--border-color)] p-4">
                        <div className="flex items-center justify-between gap-2">
                            <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
                                Visitor Inbox
                            </h2>
                            <span className="rounded-full bg-[var(--surface-recessed)] px-2.5 py-0.5 font-mono-code text-[10px] font-semibold tabular-nums text-[var(--text-secondary)]">
                                {threads.length} chats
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
                            className="h-9 w-full rounded-xl border border-[var(--border-hover)] bg-[var(--bg-primary)] px-3 text-[16px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)] sm:text-xs"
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
                                        : "When visitors click Contact on your portfolio, their live chats show up here in real time."}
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
                                        className={`flex w-full shrink-0 cursor-pointer flex-col gap-1 rounded-2xl border p-3 text-left transition-colors ${
                                            isVip && active
                                                ? "border-amber-400 bg-amber-400/[0.14] shadow-[0_0_0_1px_rgba(251,191,36,0.28)]"
                                                : isVip
                                                  ? "border-amber-400/50 bg-amber-400/[0.08] hover:border-amber-400/80 hover:bg-amber-400/[0.12]"
                                                  : active
                                                    ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                                                    : "border-transparent hover:border-[var(--border-color)] hover:bg-[var(--surface-recessed)]"
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex min-w-0 items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        void handleToggleStar(t);
                                                    }}
                                                    aria-label={isVip ? `Unstar ${t.name}` : `Star ${t.name} as VIP`}
                                                    title={isVip ? "Remove VIP star" : "Star / pin as VIP"}
                                                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition-transform active:scale-90 ${
                                                        isVip
                                                            ? "text-amber-400"
                                                            : "text-[var(--text-muted)]/60 hover:text-amber-400"
                                                    }`}
                                                >
                                                    <svg
                                                        width={13.5}
                                                        height={13.5}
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
                                                <span className="truncate font-heading text-[13.5px] font-bold text-[var(--text-primary)]">
                                                    {t.name}
                                                </span>
                                                {isVip && (
                                                    <span className="shrink-0 rounded bg-amber-400/20 px-1.5 py-[1px] font-mono-code text-[8.5px] font-bold uppercase tracking-[0.08em] text-amber-400">
                                                        VIP
                                                    </span>
                                                )}
                                            </div>
                                            <div className="flex shrink-0 items-center gap-1.5">
                                                {t.unreadByAdmin > 0 && (
                                                    <span
                                                        className="flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 font-mono-code text-[10px] font-bold tabular-nums"
                                                        style={{
                                                            backgroundColor: "var(--accent)",
                                                            color: "var(--accent-fg)",
                                                        }}
                                                    >
                                                        {t.unreadByAdmin}
                                                    </span>
                                                )}
                                                <span className="font-mono-code text-[9.5px] tabular-nums text-[var(--text-muted)]">
                                                    {stamp.rel}
                                                </span>
                                            </div>
                                        </div>
                                        <span className="truncate pl-[26px] font-mono-code text-[10px] text-[var(--text-muted)]">
                                            {t.email}
                                        </span>
                                        <div className="flex items-center justify-between gap-2 pl-[26px]">
                                            <span className="truncate text-xs text-[var(--text-secondary)]">
                                                {t.lastSender === "admin" ? "You: " : ""}
                                                {t.lastMessageText}
                                            </span>
                                            {t.status === "closed" && (
                                                <span className="shrink-0 rounded bg-[var(--text-primary)]/10 px-1.5 py-0.5 font-mono-code text-[8.5px] font-semibold uppercase text-[var(--text-muted)]">
                                                    Closed
                                                </span>
                                            )}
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

                {/* RIGHT: Active Thread Conversation */}
                <div
                    className={`relative flex h-full min-h-0 flex-col overflow-hidden rounded-[22px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)] lg:col-span-8 ${
                        !selectedId ? "hidden lg:flex" : "flex"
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
                            {/* Thread Header */}
                            <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--border-color)] px-4 py-3.5">
                                <div className="flex min-w-0 items-center gap-2.5">
                                    <button
                                        type="button"
                                        onClick={() => selectThread(null)}
                                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border-hover)] text-xs lg:hidden"
                                        aria-label="Back to inbox"
                                    >
                                        ←
                                    </button>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                        <h3 className="truncate font-heading text-[15px] font-bold text-[var(--text-primary)]">
                                            {activeThread.name}
                                        </h3>
                                        {activeThread.starred && (
                                            <span className="shrink-0 rounded-full bg-amber-400/20 px-2 py-0.5 font-mono-code text-[9px] font-bold uppercase tracking-[0.1em] text-amber-400">
                                                ★ VIP
                                            </span>
                                        )}
                                        <span
                                            className={`shrink-0 rounded-full px-2 py-0.5 font-mono-code text-[9px] font-bold uppercase tracking-[0.1em] ${
                                                activeThread.status === "open"
                                                    ? "bg-emerald-500/15 text-emerald-400"
                                                    : "bg-[var(--text-primary)]/10 text-[var(--text-muted)]"
                                            }`}
                                        >
                                            {activeThread.status}
                                        </span>
                                    </div>
                                        <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono-code text-[10.5px] text-[var(--text-muted)]">
                                            <a
                                                href={`mailto:${activeThread.email}`}
                                                className="truncate text-accent hover:underline"
                                            >
                                                {activeThread.email}
                                            </a>
                                            {activeThread.ip && <span>· {activeThread.ip}</span>}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex shrink-0 items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => void handleToggleStar(activeThread)}
                                        aria-label={activeThread.starred ? "Remove VIP star" : "Star as VIP"}
                                        title={activeThread.starred ? "Remove VIP star" : "Star / pin as VIP"}
                                        className={`flex items-center gap-1 rounded-full border px-3 py-1 font-mono-code text-[10px] font-semibold uppercase tracking-[0.1em] transition-colors ${
                                            activeThread.starred
                                                ? "border-amber-400/70 bg-amber-400/15 text-amber-400 hover:bg-amber-400/20"
                                                : "border-[var(--border-hover)] text-[var(--text-secondary)] hover:border-amber-400/60 hover:text-amber-400"
                                        }`}
                                    >
                                        <span aria-hidden="true">{activeThread.starred ? "★" : "☆"}</span>
                                        <span>{activeThread.starred ? "VIP" : "Star"}</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => void handleToggleStatus()}
                                        className="rounded-full border border-[var(--border-hover)] px-3 py-1 font-mono-code text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-accent"
                                    >
                                        {activeThread.status === "open" ? "Close" : "Reopen"}
                                    </button>
                                    {!confirmDelete ? (
                                        <button
                                            type="button"
                                            onClick={() => setConfirmDelete(true)}
                                            className="rounded-full border border-rose-500/35 px-3 py-1 font-mono-code text-[10px] font-semibold uppercase tracking-[0.1em] text-rose-400 transition-colors hover:bg-rose-500/10"
                                        >
                                            Delete
                                        </button>
                                    ) : (
                                        <div className="flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => void handleDeleteThread()}
                                                className="rounded-full bg-rose-500 px-3 py-1 font-mono-code text-[10px] font-bold uppercase tracking-[0.1em] text-white"
                                            >
                                                Confirm
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setConfirmDelete(false)}
                                                className="rounded-full border border-[var(--border-hover)] px-2.5 py-1 font-mono-code text-[10px]"
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Message Stream */}
                            <div className="relative min-h-0 flex-1 overflow-hidden">
                                <div
                                    ref={scrollRef}
                                    onScroll={handleStreamScroll}
                                    className="studio-scroll flex h-full flex-col gap-3 overflow-y-auto overscroll-contain px-4 py-4"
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
                                        messages.map((m) => {
                                            const isAdmin = m.sender === "admin";
                                            const stamp = formatChatTime(m.createdAt);
                                            return (
                                                <div
                                                    key={m.id}
                                                    className={`flex flex-col ${
                                                        isAdmin ? "items-end" : "items-start"
                                                    }`}
                                                >
                                                    <span className="mb-1 px-1 font-mono-code text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                                                        {isAdmin ? "You" : activeThread.name}
                                                    </span>
                                                    <div
                                                        className={`max-w-[78%] overflow-hidden rounded-2xl ${
                                                            m.imageUrl && !m.text
                                                                ? "p-1.5"
                                                                : "px-3.5 py-2.5"
                                                        } ${
                                                            isAdmin
                                                                ? "rounded-br-sm"
                                                                : "rounded-bl-sm border border-[var(--border-hover)] bg-[var(--surface-recessed)] text-[var(--text-primary)]"
                                                        }`}
                                                        style={
                                                            isAdmin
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
                                                                    className="max-h-64 w-full max-w-[280px] rounded-xl object-cover transition-transform duration-150 hover:scale-[1.02]"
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
                                                        {stamp.shortDate} · {stamp.time} BST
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

                            {/* Reply Composer — Image Attach + Voice Typing (EN/BN) + Capsule Input */}
                            <form
                                onSubmit={handleSendReply}
                                className="flex shrink-0 flex-col gap-2 border-t border-[var(--border-color)]/80 bg-[var(--bg-card-solid)] px-3 pb-3 pt-2.5 sm:px-3.5"
                            >
                                {composerErr && (
                                    <p className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-[11px] text-rose-400">
                                        {composerErr}
                                    </p>
                                )}

                                {pendingImg && (
                                    <div className="flex items-center gap-2.5 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-recessed)] p-2">
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                            src={pendingImg.previewUrl}
                                            alt={pendingImg.name}
                                            className="h-11 w-11 shrink-0 rounded-xl object-cover"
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

                                <div className="flex w-full min-w-0 items-end gap-2">
                                    <button
                                        type="button"
                                        disabled={sending || uploadingImg}
                                        onClick={() => fileInputRef.current?.click()}
                                        title="Attach image"
                                        aria-label="Attach image"
                                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-all hover:bg-[var(--accent-soft)] hover:text-accent active:scale-90 disabled:opacity-40"
                                    >
                                        <svg width={19} height={19} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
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
                                            value={reply}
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
                                                    : `Reply to ${activeThread.name}...`
                                            }
                                            className="composer-input studio-scroll max-h-28 min-h-[24px] min-w-0 flex-1 resize-none border-0 bg-transparent py-[4px] text-[16px] leading-[22px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/85 sm:text-[13px]"
                                        />

                                        <button
                                            type="button"
                                            onClick={voice.toggleLang}
                                            title="Switch voice typing language (EN / BN)"
                                            className="flex h-[30px] shrink-0 items-center justify-center rounded-full px-2 font-mono-code text-[9.5px] font-bold tracking-wide text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-recessed)] hover:text-accent"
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
                </div>
            </div>

            <ChatLightbox url={lightboxUrl} onClose={() => setLightboxUrl(null)} />
        </>
    );
}
