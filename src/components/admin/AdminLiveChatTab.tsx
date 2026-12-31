"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    ChatMessageDTO,
    formatChatTime,
    PublicChatThread,
} from "@/lib/chat-types";
import AdminPager from "./AdminPager";

const THREADS_PAGE_SIZE = 6;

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
    const [threadPage, setThreadPage] = useState(1);
    const [reply, setReply] = useState("");
    const [sending, setSending] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);

    const lastCursorRef = useRef("");
    const endRef = useRef<HTMLDivElement>(null);
    const activeThread = useMemo(
        () => threads.find((t) => t.threadId === selectedId) ?? null,
        [threads, selectedId]
    );

    const filteredThreads = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return threads;
        return threads.filter(
            (t) =>
                t.name.toLowerCase().includes(q) ||
                t.email.toLowerCase().includes(q) ||
                t.lastMessageText.toLowerCase().includes(q)
        );
    }, [threads, search]);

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

    const loadThreads = useCallback(async () => {
        try {
            const res = await fetch("/api/admin/chat/threads", { cache: "no-store" });
            if (!res.ok) return;
            const data = (await res.json()) as {
                threads?: PublicChatThread[];
                totalUnread?: number;
            };
            const list = Array.isArray(data.threads) ? data.threads : [];
            setThreads(list);
            if (typeof data.totalUnread === "number") {
                onUnreadChange?.(data.totalUnread);
            }
        } catch {
            // ignore transient network blip
        } finally {
            setLoadingThreads(false);
        }
    }, [onUnreadChange]);

    const scrollToBottom = useCallback(() => {
        requestAnimationFrame(() => {
            endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
        });
    }, []);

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
                const data = (await res.json()) as {
                    thread?: PublicChatThread;
                    messages?: ChatMessageDTO[];
                };
                if (data.thread) {
                    setThreads((prev) => {
                        const updated = prev.map((t) =>
                            t.threadId === threadId ? data.thread! : t
                        );
                        onUnreadChange?.(
                            updated.reduce((s, t) => s + t.unreadByAdmin, 0)
                        );
                        return updated;
                    });
                }
                const incoming = Array.isArray(data.messages) ? data.messages : [];
                if (fullReload) {
                    setMessages(incoming);
                    lastCursorRef.current = incoming[incoming.length - 1]?.createdAt || "";
                    if (incoming.length > 0) scrollToBottom();
                } else if (incoming.length > 0) {
                    setMessages((prev) => {
                        const seen = new Set(prev.map((m) => m.id));
                        const next = [...prev];
                        for (const m of incoming) {
                            if (!seen.has(m.id)) {
                                seen.add(m.id);
                                next.push(m);
                            }
                        }
                        lastCursorRef.current = next[next.length - 1]?.createdAt || "";
                        return next;
                    });
                    scrollToBottom();
                }
            } catch {
                // ignore
            } finally {
                if (fullReload) setLoadingMsgs(false);
            }
        },
        [onUnreadChange, scrollToBottom]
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

    const selectThread = useCallback((id: string | null) => {
        lastCursorRef.current = "";
        setMessages([]);
        setConfirmDelete(false);
        setSelectedId(id);
    }, []);

    const handleSendReply = async (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!selectedId) return;
        const text = reply.trim();
        if (!text || sending) return;
        setSending(true);
        try {
            const res = await fetch(
                `/api/admin/chat/threads/${encodeURIComponent(selectedId)}`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ text }),
                }
            );
            const data = (await res.json()) as {
                ok?: boolean;
                error?: string;
                message?: ChatMessageDTO;
            };
            if (!res.ok || !data.message) {
                notify(data.error || "Failed to send reply.", "err");
                return;
            }
            setMessages((prev) => {
                if (prev.some((m) => m.id === data.message!.id)) return prev;
                const next = [...prev, data.message!];
                lastCursorRef.current = data.message!.createdAt;
                return next;
            });
            setThreads((prev) =>
                prev.map((t) =>
                    t.threadId === selectedId
                        ? {
                              ...t,
                              status: "open",
                              lastMessageText: text.slice(0, 180),
                              lastSender: "admin",
                              unreadByAdmin: 0,
                              updatedAt: data.message!.createdAt,
                          }
                        : t
                )
            );
            setReply("");
            scrollToBottom();
        } catch {
            notify("Network error sending reply.", "err");
        } finally {
            setSending(false);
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

    return (
        <div
            key="tab-livechat"
            className="studio-view-enter grid h-full min-h-[520px] gap-4 lg:min-h-0 lg:grid-cols-12"
        >
            {/* LEFT: Thread Inbox */}
            <div
                className={`flex min-h-0 flex-col overflow-hidden rounded-[22px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)] lg:col-span-4 ${
                    selectedId ? "hidden lg:flex" : "flex"
                }`}
            >
                <div className="flex flex-col gap-2.5 border-b border-[var(--border-color)] p-4">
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
                </div>

                <div className="flex flex-1 flex-col gap-1 overflow-y-auto p-2">
                    {loadingThreads ? (
                        <p className="p-4 text-center font-mono-code text-xs text-[var(--text-muted)]">
                            Loading conversations...
                        </p>
                    ) : filteredThreads.length === 0 ? (
                        <div className="m-auto max-w-[240px] p-4 text-center">
                            <p className="font-heading text-sm font-bold text-[var(--text-primary)]">
                                No messages yet
                            </p>
                            <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                                When visitors click Contact on your portfolio, their live chats show
                                up here in real time.
                            </p>
                        </div>
                    ) : (
                        pagedThreads.map((t) => {
                            const active = t.threadId === selectedId;
                            const stamp = formatChatTime(t.updatedAt);
                            return (
                                <button
                                    key={t.threadId}
                                    type="button"
                                    onClick={() => selectThread(t.threadId)}
                                    className={`flex w-full flex-col gap-1 rounded-2xl border p-3 text-left transition-colors ${
                                        active
                                            ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                                            : "border-transparent hover:border-[var(--border-color)] hover:bg-[var(--surface-recessed)]"
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="truncate font-heading text-[13.5px] font-bold text-[var(--text-primary)]">
                                            {t.name}
                                        </span>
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
                                    <span className="truncate font-mono-code text-[10px] text-[var(--text-muted)]">
                                        {t.email}
                                    </span>
                                    <div className="flex items-center justify-between gap-2">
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
                                </button>
                            );
                        })
                    )}
                </div>
                {filteredThreads.length > THREADS_PAGE_SIZE && (
                    <div className="px-3 pb-3">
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
                className={`flex min-h-0 flex-col overflow-hidden rounded-[22px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)] lg:col-span-8 ${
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
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-color)] px-4 py-3.5">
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
                        <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-4">
                            {loadingMsgs ? (
                                <p className="my-auto text-center font-mono-code text-xs text-[var(--text-muted)]">
                                    Loading messages...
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
                                                className={`max-w-[78%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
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
                                                {m.text}
                                            </div>
                                            <span className="mt-1 px-1 font-mono-code text-[9px] text-[var(--text-muted)]">
                                                {stamp.shortDate} · {stamp.time} BST
                                            </span>
                                        </div>
                                    );
                                })
                            )}
                            <div ref={endRef} />
                        </div>

                        {/* Reply Composer — Messenger Capsule */}
                        <form
                            onSubmit={handleSendReply}
                            className="flex items-end gap-2 border-t border-[var(--border-color)]/80 bg-[var(--bg-card-solid)] px-3.5 py-3"
                        >
                            <div className="flex min-h-[40px] flex-1 items-center rounded-[22px] border border-[var(--border-color)] bg-[var(--bg-primary)] px-4 py-1.5 transition-colors duration-150 focus-within:border-[var(--accent)]/60">
                                <textarea
                                    rows={1}
                                    maxLength={1500}
                                    value={reply}
                                    onChange={(e) => setReply(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" && !e.shiftKey) {
                                            e.preventDefault();
                                            void handleSendReply();
                                        }
                                    }}
                                    placeholder={`Reply to ${activeThread.name}...`}
                                    className="composer-input max-h-28 w-full resize-none border-0 bg-transparent text-[16px] leading-[22px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/85 sm:text-[13px]"
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={sending || !reply.trim()}
                                aria-label="Send reply"
                                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-all duration-150 active:scale-90 disabled:cursor-default disabled:bg-[var(--surface-recessed)] disabled:text-[var(--text-muted)]/55 disabled:shadow-none"
                                style={
                                    !sending && reply.trim()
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
                    </>
                )}
            </div>
        </div>
    );
}
