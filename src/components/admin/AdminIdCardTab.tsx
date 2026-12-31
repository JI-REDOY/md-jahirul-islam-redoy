"use client";

import React, { useState } from "react";
import { SiteConfig } from "@/data/siteConfig";
import { AboutData } from "@/types/about.types";
import DeveloperIDCard from "@/components/home/DeveloperIDCard";

type SubTab = "front" | "back" | "sign";

const DEFAULT_STACK = ["Next.js 16", "React 19", "TypeScript", "Node.js", "MongoDB", "Tailwind"];

function CloseIcon({ size = 14 }: { size?: number }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
    );
}

interface AdminIdCardTabProps {
    siteConfig: SiteConfig;
    aboutData: AboutData;
    dirty: boolean;
    onChangeSiteConfig: (next: SiteConfig) => void;
    onSave: () => Promise<boolean>;
    onUploadPhoto: (file: File | undefined, folder: string, slot: string, onDone: (url: string) => void) => void;
    onNotify: (msg: string, tone?: "ok" | "err") => void;
}

export default function AdminIdCardTab({
    siteConfig,
    aboutData,
    dirty,
    onChangeSiteConfig,
    onSave,
    onUploadPhoto,
    onNotify,
}: AdminIdCardTabProps) {
    const [subTab, setSubTab] = useState<SubTab>("back");
    const [previewBack, setPreviewBack] = useState(true);
    const [stackInput, setStackInput] = useState("");
    const [sigSensitivity, setSigSensitivity] = useState(24);
    const [sigBusy, setSigBusy] = useState(false);
    const [qrBusy, setQrBusy] = useState(false);
    const [saving, setSaving] = useState(false);

    const card = siteConfig.idCard ?? {};
    const autoEduCgpa =
        aboutData.education?.[0]?.grade?.replace(/^(?:cgpa|gpa)\s*[:\-]?\s*/i, "").trim() ||
        "3.21 / 4.00";

    const updateCard = (patch: Partial<NonNullable<SiteConfig["idCard"]>>) => {
        onChangeSiteConfig({
            ...siteConfig,
            idCard: {
                ...card,
                ...patch,
            },
        });
    };

    const stackList = Array.isArray(card.stack) && card.stack.length > 0 ? card.stack : DEFAULT_STACK;

    const handleSignatureUpload = async (file: File | undefined) => {
        if (!file) return;
        setSigBusy(true);
        try {
            const fd = new FormData();
            fd.append("file", file);
            fd.append("sensitivity", String(sigSensitivity));
            const res = await fetch("/api/admin/id-card/signature", {
                method: "POST",
                body: fd,
            });
            const data = (await res.json()) as {
                ok?: boolean;
                url?: string;
                mode?: string;
                error?: string;
            };
            if (!res.ok || !data.url) {
                onNotify(data.error || "Signature upload failed.", "err");
                return;
            }
            updateCard({ signatureUrl: data.url });
            onNotify(
                data.mode === "already-transparent"
                    ? "Signature uploaded & inked crisp white! Click Save ID Card."
                    : "Background removed automatically! Review preview & click Save ID Card."
            );
        } catch {
            onNotify("Signature upload error.", "err");
        } finally {
            setSigBusy(false);
        }
    };

    const handleQrUpload = async (file: File | undefined) => {
        if (!file) return;
        setQrBusy(true);
        try {
            const fd = new FormData();
            fd.append("file", file);
            fd.append("folder", "id-card-qr");
            fd.append("slot", "qr");
            fd.append("removeBg", "false");
            const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
            const data = (await res.json()) as { asset?: { url: string }; error?: string };
            if (!res.ok || !data.asset?.url) {
                onNotify(data.error || "QR upload failed.", "err");
                return;
            }
            updateCard({ qrImageUrl: data.asset.url });
            onNotify("QR code uploaded! Click Save ID Card.");
        } catch {
            onNotify("QR upload error.", "err");
        } finally {
            setQrBusy(false);
        }
    };

    const handlePersist = async () => {
        setSaving(true);
        try {
            const ok = await onSave();
            if (ok) onNotify("ID Card saved — live portfolio updated!");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="flex h-full min-h-0 flex-col gap-4 lg:flex-row">
            {/* LEFT: Exact Real DeveloperIDCard Live Preview (1:1 Match with Main Site!) */}
            <aside className="flex shrink-0 flex-col items-center justify-between gap-3 overflow-y-auto overflow-x-clip rounded-[22px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)] p-4 lg:w-[356px] xl:w-[374px]">
                <div className="flex w-full items-center justify-between">
                    <div>
                        <span className="font-heading text-sm font-bold text-[var(--text-primary)]">
                            Live Preview
                        </span>
                        <p className="text-[11px] text-[var(--text-muted)]">
                            Exact main card · drag or click to flip
                        </p>
                    </div>
                    <div className="inline-flex rounded-full border border-[var(--border-hover)] bg-[var(--surface-recessed)] p-1">
                        <button
                            type="button"
                            onClick={() => setPreviewBack(false)}
                            className="rounded-full px-3 py-1 font-mono-code text-[10px] font-bold uppercase transition-colors"
                            style={{
                                backgroundColor: !previewBack ? "var(--accent)" : "transparent",
                                color: !previewBack ? "var(--accent-fg)" : "var(--text-muted)",
                            }}
                        >
                            Front
                        </button>
                        <button
                            type="button"
                            onClick={() => setPreviewBack(true)}
                            className="rounded-full px-3 py-1 font-mono-code text-[10px] font-bold uppercase transition-colors"
                            style={{
                                backgroundColor: previewBack ? "var(--accent)" : "transparent",
                                color: previewBack ? "var(--accent-fg)" : "var(--text-muted)",
                            }}
                        >
                            Back
                        </button>
                    </div>
                </div>

                {/* Exact live DeveloperIDCard component — zero mock drift */}
                <div className="flex w-full flex-1 items-center justify-center overflow-visible py-1">
                    <DeveloperIDCard
                        dhakaTime="11:42 AM BST"
                        overrideSiteConfig={siteConfig}
                        overrideAboutData={aboutData}
                        flippedOverride={previewBack}
                        onFlippedChange={setPreviewBack}
                    />
                </div>

                <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handlePersist()}
                    className="flex h-11 w-full shrink-0 items-center justify-center rounded-full font-heading text-sm font-bold transition-transform hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-50"
                    style={{ backgroundColor: "var(--accent)", color: "var(--accent-fg)" }}
                >
                    {saving ? "Saving..." : dirty ? "Save ID Card *" : "Save ID Card"}
                </button>
            </aside>

            {/* RIGHT: Tabbed Controls */}
            <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[22px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)]">
                <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[var(--border-color)] px-5 py-3.5">
                    {(
                        [
                            ["back", "Back & CGPA"],
                            ["sign", "Signature & QR"],
                            ["front", "Front & Photo"],
                        ] as const
                    ).map(([id, label]) => (
                        <button
                            key={id}
                            type="button"
                            onClick={() => {
                                setSubTab(id);
                                setPreviewBack(id !== "front");
                            }}
                            className="rounded-full px-4 py-1.5 font-heading text-sm font-semibold transition-colors"
                            style={{
                                backgroundColor:
                                    subTab === id ? "var(--accent)" : "var(--surface-recessed)",
                                color:
                                    subTab === id ? "var(--accent-fg)" : "var(--text-secondary)",
                            }}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                <div className="studio-scroll flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
                    {subTab === "front" && (
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] p-4 sm:col-span-2">
                                <div className="flex h-20 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--border-color)] bg-black/50 p-1">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                        src={siteConfig.profile.idCardPortrait || "/about-redoy-dualtone-v4.png"}
                                        alt="Current ID photo"
                                        className="h-full w-full object-contain"
                                    />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="font-heading text-sm font-bold">ID Card Portrait</p>
                                    <p className="text-xs text-[var(--text-muted)]">
                                        Jekono photo upload korlei AI auto background remove kore transparent PNG baniye dibe!
                                    </p>
                                </div>
                                <label className="cursor-pointer rounded-full border border-[var(--accent)]/60 bg-[var(--accent-soft)] px-4 py-2 text-xs font-bold text-accent hover:bg-[var(--accent)] hover:text-[var(--accent-fg)]">
                                    Replace (AI Cutout)
                                    <input
                                        type="file"
                                        accept="image/png,image/jpeg,image/webp"
                                        className="hidden"
                                        onChange={(e) =>
                                            onUploadPhoto(e.target.files?.[0], "idCard", "portrait", (u) =>
                                                onChangeSiteConfig({
                                                    ...siteConfig,
                                                    profile: { ...siteConfig.profile, idCardPortrait: u },
                                                })
                                            )
                                        }
                                    />
                                </label>
                            </div>

                            <label className="flex flex-col gap-1.5">
                                <span className="text-xs font-semibold text-[var(--text-secondary)]">Front header text</span>
                                <input value={card.frontHeader ?? ""} onChange={(e) => updateCard({ frontHeader: e.target.value })} placeholder="Engineer Pass · 026" className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 text-sm outline-none focus:border-[var(--accent)]" />
                            </label>
                            <label className="flex flex-col gap-1.5">
                                <span className="text-xs font-semibold text-[var(--text-secondary)]">Status pill</span>
                                <input value={card.statusBadge ?? ""} onChange={(e) => updateCard({ statusBadge: e.target.value })} placeholder="Open" className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 text-sm outline-none focus:border-[var(--accent)]" />
                            </label>
                            <label className="flex flex-col gap-1.5">
                                <span className="text-xs font-semibold text-[var(--text-secondary)]">Role subtitle</span>
                                <input value={card.roleLabel ?? ""} onChange={(e) => updateCard({ roleLabel: e.target.value })} placeholder="Full Stack Developer" className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 text-sm outline-none focus:border-[var(--accent)]" />
                            </label>
                            <label className="flex flex-col gap-1.5">
                                <span className="text-xs font-semibold text-[var(--text-secondary)]">Front serial code</span>
                                <input value={card.frontSerial ?? ""} onChange={(e) => updateCard({ frontSerial: e.target.value })} placeholder="JIR-2026-CSE" className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 font-mono-code text-sm outline-none focus:border-[var(--accent)]" />
                            </label>
                            <label className="flex flex-col gap-1.5 sm:col-span-2">
                                <span className="text-xs font-semibold text-[var(--text-secondary)]">Location line</span>
                                <input value={card.frontLocation ?? ""} onChange={(e) => updateCard({ frontLocation: e.target.value })} placeholder="DHAKA · BD" className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 font-mono-code text-sm outline-none focus:border-[var(--accent)]" />
                            </label>
                        </div>
                    )}

                    {subTab === "back" && (
                        <div className="grid gap-4 sm:grid-cols-2">
                            <label className="flex flex-col gap-1.5 sm:col-span-2">
                                <span className="text-xs font-semibold text-[var(--text-secondary)]">Magnetic stripe engraved text</span>
                                <input value={card.backStripeText ?? ""} onChange={(e) => updateCard({ backStripeText: e.target.value })} placeholder="Bangladesh University · BSc CSE · Official Pass" className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 text-sm outline-none focus:border-[var(--accent)]" />
                            </label>
                            <label className="flex flex-col gap-1.5">
                                <span className="text-xs font-semibold text-[var(--text-secondary)]">Cardholder label</span>
                                <input value={card.cardholderLabel ?? ""} onChange={(e) => updateCard({ cardholderLabel: e.target.value })} placeholder="Verified Cardholder" className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 text-sm outline-none focus:border-[var(--accent)]" />
                            </label>
                            <label className="flex flex-col gap-1.5">
                                <span className="text-xs font-semibold text-[var(--text-secondary)]">Back subtitle</span>
                                <input value={card.backSubtitle ?? ""} onChange={(e) => updateCard({ backSubtitle: e.target.value })} placeholder="Full Stack Developer · Dhaka, BD" className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 text-sm outline-none focus:border-[var(--accent)]" />
                            </label>
                            <label className="flex flex-col gap-1.5">
                                <span className="text-xs font-semibold text-[var(--text-secondary)]">Degree</span>
                                <input value={card.degree ?? ""} onChange={(e) => updateCard({ degree: e.target.value })} placeholder="BSc CSE" className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 text-sm outline-none focus:border-[var(--accent)]" />
                            </label>
                            <label className="flex flex-col gap-1.5">
                                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                                    CGPA{" "}
                                    <span className="font-normal text-emerald-400">
                                        (blank = auto-sync: {autoEduCgpa})
                                    </span>
                                </span>
                                <input value={card.cgpa ?? ""} onChange={(e) => updateCard({ cgpa: e.target.value })} placeholder={autoEduCgpa} className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 font-mono-code text-sm outline-none focus:border-[var(--accent)]" />
                            </label>
                            <label className="flex flex-col gap-1.5">
                                <span className="text-xs font-semibold text-[var(--text-secondary)]">Security code (SEC)</span>
                                <input value={card.secCode ?? ""} onChange={(e) => updateCard({ secCode: e.target.value })} placeholder="026" className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 font-mono-code text-sm outline-none focus:border-[var(--accent)]" />
                            </label>
                            <label className="flex flex-col gap-1.5">
                                <span className="text-xs font-semibold text-[var(--text-secondary)]">Timezone</span>
                                <input value={card.timezoneLabel ?? ""} onChange={(e) => updateCard({ timezoneLabel: e.target.value })} placeholder="GMT+6" className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 font-mono-code text-sm outline-none focus:border-[var(--accent)]" />
                            </label>
                            <label className="flex flex-col gap-1.5">
                                <span className="text-xs font-semibold text-[var(--text-secondary)]">Back serial number</span>
                                <input value={card.backSerial ?? ""} onChange={(e) => updateCard({ backSerial: e.target.value })} placeholder="JIR-2026-0192" className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 font-mono-code text-sm outline-none focus:border-[var(--accent)]" />
                            </label>
                            <label className="flex flex-col gap-1.5">
                                <span className="text-xs font-semibold text-[var(--text-secondary)]">Bottom motto</span>
                                <input value={card.footerMotto ?? ""} onChange={(e) => updateCard({ footerMotto: e.target.value })} placeholder="Think Before You Make" className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 text-sm outline-none focus:border-[var(--accent)]" />
                            </label>

                            <div className="flex flex-col gap-2 sm:col-span-2">
                                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                                    Authorized Stack chips (up to 9)
                                </span>
                                <div className="flex flex-wrap gap-2 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-recessed)] p-3">
                                    {stackList.map((item) => (
                                        <span
                                            key={item}
                                            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hover)] bg-[var(--bg-card-solid)] px-3 py-1 text-xs font-semibold"
                                        >
                                            {item}
                                            <button
                                                type="button"
                                                aria-label={`Remove ${item}`}
                                                onClick={() => updateCard({ stack: stackList.filter((x) => x !== item) })}
                                                className="flex h-5 w-5 items-center justify-center rounded-full bg-white/10 hover:bg-rose-500/25 hover:text-rose-200"
                                            >
                                                <CloseIcon size={11} />
                                            </button>
                                        </span>
                                    ))}
                                    <input
                                        value={stackInput}
                                        onChange={(e) => setStackInput(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                                e.preventDefault();
                                                const v = stackInput.trim();
                                                if (v && stackList.length < 9 && !stackList.includes(v)) {
                                                    updateCard({ stack: [...stackList, v] });
                                                }
                                                setStackInput("");
                                            }
                                        }}
                                        placeholder="Type & press Enter..."
                                        className="h-7 min-w-[140px] flex-1 bg-transparent px-2 text-sm outline-none"
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    {subTab === "sign" && (
                        <div className="grid gap-5 xl:grid-cols-2">
                            {/* Handwritten Signature + Auto BG Removal */}
                            <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] p-4">
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <h3 className="font-heading text-base font-bold">
                                            Signature (Auto BG Remove)
                                        </h3>
                                        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                                            Sada kagajer sign photo upload korlei background auto remove hoye crisp white transparent ink hoye jabe!
                                        </p>
                                    </div>
                                    {card.signatureUrl && (
                                        <button
                                            type="button"
                                            onClick={() => updateCard({ signatureUrl: null })}
                                            title="Reset signature"
                                            aria-label="Remove custom signature"
                                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-rose-500/35 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20"
                                        >
                                            <CloseIcon size={15} />
                                        </button>
                                    )}
                                </div>

                                <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#0c0a0e] p-3">
                                    {card.signatureUrl ? (
                                        /* eslint-disable-next-line @next/next/no-img-element */
                                        <img
                                            src={card.signatureUrl}
                                            alt="Transparent signature preview"
                                            className="max-h-full max-w-full object-contain"
                                        />
                                    ) : (
                                        <span className="text-xs text-[var(--text-muted)]">
                                            No custom signature yet (using built-in vector)
                                        </span>
                                    )}
                                </div>

                                <label className="flex items-center gap-3 text-xs">
                                    <span className="shrink-0 text-[var(--text-secondary)]">
                                        BG Cleanup: <strong className="text-accent">{sigSensitivity}</strong>
                                    </span>
                                    <input
                                        type="range"
                                        min={8}
                                        max={65}
                                        value={sigSensitivity}
                                        onChange={(e) => setSigSensitivity(Number(e.target.value))}
                                        style={{ accentColor: "var(--accent)" }}
                                        className="flex-1"
                                    />
                                </label>
                                <p className="text-[11px] text-[var(--text-muted)]">
                                    Halka shadow thakle slider ektu barao (30-45); sign chikn hoye gele komao (14-20), tarpor abar upload koro.
                                </p>

                                <label
                                    className="flex h-11 cursor-pointer items-center justify-center rounded-full font-heading text-xs font-bold transition-opacity hover:opacity-90"
                                    style={{ backgroundColor: "var(--accent)", color: "var(--accent-fg)" }}
                                >
                                    {sigBusy ? "Removing background..." : "Upload Signature (Auto Clean)"}
                                    <input
                                        type="file"
                                        accept="image/png,image/jpeg,image/webp"
                                        className="hidden"
                                        onChange={(e) => {
                                            void handleSignatureUpload(e.target.files?.[0]);
                                            e.target.value = "";
                                        }}
                                    />
                                </label>
                            </div>

                            {/* Custom QR Code Upload + Optional Link */}
                            <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] p-4">
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <h3 className="font-heading text-base font-bold">
                                            QR Code &amp; Link
                                        </h3>
                                        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                                            Nijer real WhatsApp, LinkedIn, vCard ba portfolio QR PNG/JPG upload koro.
                                        </p>
                                    </div>
                                    {card.qrImageUrl && (
                                        <button
                                            type="button"
                                            onClick={() => updateCard({ qrImageUrl: null })}
                                            title="Reset QR code"
                                            aria-label="Remove custom QR code"
                                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-rose-500/35 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20"
                                        >
                                            <CloseIcon size={15} />
                                        </button>
                                    )}
                                </div>

                                <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-white/15 bg-white p-2">
                                    {card.qrImageUrl ? (
                                        /* eslint-disable-next-line @next/next/no-img-element */
                                        <img
                                            src={card.qrImageUrl}
                                            alt="Uploaded QR code"
                                            className="h-full w-auto object-contain"
                                        />
                                    ) : (
                                        <span className="text-xs font-medium text-zinc-500">
                                            Using default decorative QR pattern
                                        </span>
                                    )}
                                </div>

                                <label className="flex flex-col gap-1">
                                    <span className="text-xs font-semibold text-[var(--text-secondary)]">
                                        Optional click link on QR
                                    </span>
                                    <input
                                        type="url"
                                        value={card.qrLinkUrl ?? ""}
                                        onChange={(e) => updateCard({ qrLinkUrl: e.target.value || null })}
                                        placeholder="https://md-jahirul-islam-redoy.vercel.app"
                                        className="h-10 rounded-xl border border-[var(--border-hover)] bg-[var(--bg-card-solid)] px-3.5 font-mono-code text-xs outline-none focus:border-[var(--accent)]"
                                    />
                                </label>

                                <label className="flex h-11 cursor-pointer items-center justify-center rounded-full border border-[var(--accent)]/60 bg-[var(--accent-soft)] font-heading text-xs font-bold text-accent transition-colors hover:bg-[var(--accent)] hover:text-[var(--accent-fg)]">
                                    {qrBusy ? "Uploading QR..." : "Upload QR Image (PNG / JPG)"}
                                    <input
                                        type="file"
                                        accept="image/png,image/jpeg,image/webp"
                                        className="hidden"
                                        onChange={(e) => {
                                            void handleQrUpload(e.target.files?.[0]);
                                            e.target.value = "";
                                        }}
                                    />
                                </label>
                            </div>
                        </div>
                    )}
                </div>
            </section>
        </div>
    );
}
