"use client";

import React, { useEffect, useState } from "react";

interface AdminLoginGateProps {
    slug: string;
    onAuthenticated: (warning?: string) => void;
}

export default function AdminLoginGate({
    slug,
    onAuthenticated,
}: AdminLoginGateProps) {
    const [step, setStep] = useState<"password" | "otp">("password");
    const [password, setPassword] = useState("");
    const [challengeId, setChallengeId] = useState("");
    const [code, setCode] = useState("");
    const [delivery, setDelivery] = useState<"telegram" | "dev-console">("telegram");
    const [countdown, setCountdown] = useState(60);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        if (step !== "otp" || countdown <= 0) return;
        const id = setInterval(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
        return () => clearInterval(id);
    }, [step, countdown]);

    const handlePasswordSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setLoading(true);
        try {
            const res = await fetch("/api/admin/auth/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ slug, password }),
            });
            const data = (await res.json()) as {
                step?: string;
                challengeId?: string;
                expiresInSec?: number;
                delivery?: "telegram" | "dev-console";
                warning?: string;
                error?: string;
            };
            if (!res.ok) {
                setError(data.error || "Access denied.");
                return;
            }
            if (data.step === "authenticated") {
                onAuthenticated(data.warning);
                return;
            }
            if (data.step === "otp" && data.challengeId) {
                setChallengeId(data.challengeId);
                setCountdown(data.expiresInSec || 60);
                setDelivery(data.delivery || "telegram");
                setStep("otp");
            }
        } catch {
            setError("Network error. Please retry.");
        } finally {
            setLoading(false);
        }
    };

    const handleOtpSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setLoading(true);
        try {
            const res = await fetch("/api/admin/auth/verify-otp", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ slug, challengeId, code }),
            });
            const data = (await res.json()) as { step?: string; error?: string };
            if (!res.ok) {
                setError(data.error || "Invalid OTP code.");
                return;
            }
            if (data.step === "authenticated") {
                onAuthenticated();
            }
        } catch {
            setError("Verification failed.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="skills-bp-grid flex min-h-screen w-full items-center justify-center bg-[var(--bg-primary)] px-4 py-12 text-[var(--text-primary)]">
            <div
                className="relative w-full max-w-[440px] overflow-hidden rounded-[28px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)] p-8 shadow-[0_36px_96px_-30px_rgba(0,0,0,0.88)]"
            >
                {/* Top accent beam */}
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px]"
                    style={{
                        background:
                            "linear-gradient(90deg, transparent, var(--accent), transparent)",
                    }}
                />

                <div className="mb-6 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <img
                            src="/whiteLogo.png"
                            alt="JI"
                            className="h-9 w-9 shrink-0 object-contain drop-shadow-[0_0_12px_var(--accent-glow)]"
                        />
                        <div>
                            <h1 className="font-heading text-base font-extrabold uppercase tracking-[0.08em]">
                                Studio Vault
                            </h1>
                            <p className="font-mono-code text-[9.5px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
                                Private Portfolio Console
                            </p>
                        </div>
                    </div>
                    <span className="shrink-0 whitespace-nowrap rounded-full border border-[var(--border-color)] px-3 py-1 font-mono-code text-[10.5px] font-semibold uppercase tracking-[0.12em] text-accent">
                        {step === "password" ? "Step 1/2" : "Step 2/2"}
                    </span>
                </div>

                {step === "password" ? (
                    <form onSubmit={handlePasswordSubmit} className="flex flex-col gap-4">
                        <label className="flex flex-col gap-1.5">
                            <span className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
                                Master Password
                            </span>
                            <input
                                type="password"
                                autoFocus
                                autoComplete="current-password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Enter master password"
                                required
                                suppressHydrationWarning
                                className="h-12 w-full rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 text-sm text-[var(--text-primary)] outline-none transition-colors placeholder:text-[var(--text-muted)]/70 focus:border-[var(--accent)]"
                            />
                        </label>

                        {error && (
                            <p className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300">
                                {error}
                            </p>
                        )}

                        <button
                            type="submit"
                            disabled={loading || !password}
                            className="flex h-11 items-center justify-center rounded-full font-heading text-xs font-bold uppercase tracking-[0.16em] transition-opacity hover:opacity-90 disabled:opacity-50"
                            style={{
                                backgroundColor: "var(--accent)",
                                color: "var(--accent-fg)",
                            }}
                        >
                            {loading ? "Verifying..." : "Unlock & Send OTP"}
                        </button>
                    </form>
                ) : (
                    <form onSubmit={handleOtpSubmit} className="flex flex-col gap-4">
                        <div className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-recessed)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                            {delivery === "telegram"
                                ? "A 6-digit single-use OTP has been sent to your linked Telegram bot."
                                : "Telegram chat not linked yet — check local dev server console for the OTP."}
                        </div>

                        <label className="flex flex-col gap-1.5">
                            <div className="flex items-center justify-between font-mono-code text-[10px] uppercase tracking-[0.16em]">
                                <span className="font-semibold text-[var(--text-muted)]">
                                    6-Digit OTP
                                </span>
                                <span className="font-bold tabular-nums text-accent">
                                    {countdown > 0 ? `${countdown}s` : "Expired"}
                                </span>
                            </div>
                            <input
                                type="text"
                                inputMode="numeric"
                                autoFocus
                                maxLength={6}
                                value={code}
                                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                                placeholder="000000"
                                required
                                className="h-12 w-full rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 text-center font-mono-code text-xl font-bold tracking-[0.45em] text-[var(--text-primary)] outline-none transition-colors focus:border-[var(--accent)]"
                            />
                        </label>

                        {error && (
                            <p className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300">
                                {error}
                            </p>
                        )}

                        <button
                            type="submit"
                            disabled={loading || code.length !== 6 || countdown <= 0}
                            className="flex h-11 items-center justify-center rounded-full font-heading text-xs font-bold uppercase tracking-[0.16em] transition-opacity hover:opacity-90 disabled:opacity-50"
                            style={{
                                backgroundColor: "var(--accent)",
                                color: "var(--accent-fg)",
                            }}
                        >
                            {loading ? "Checking..." : "Verify & Enter Studio"}
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                setStep("password");
                                setCode("");
                                setError("");
                            }}
                            className="text-center font-mono-code text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        >
                            ← Back to Password
                        </button>
                    </form>
                )}

                <p className="mt-5 text-center font-mono-code text-[9px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                    Protected by scrypt &middot; 2FA &middot; IP Lockout &middot; Alerts
                </p>
            </div>
        </div>
    );
}
