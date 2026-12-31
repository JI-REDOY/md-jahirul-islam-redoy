"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePortfolio } from "@/components/shared/PortfolioProvider";
import { useTheme } from "@/context/ThemeContext";
import { Certificate, CertificateCategory } from "@/types/certificate.types";

type CatFilter = "All" | CertificateCategory;

const RULER_TICKS = Array.from({ length: 49 }, (_, i) => i);

/**
 * Museum-grade auto-styled diploma plaque rendered when a credential doesn't
 * yet have an uploaded photo. Once uploaded in Studio CMS, the real image replaces this.
 */
function CertificateArtwork({
    cert,
    isLight,
    large = false,
    onNaturalRatio,
}: {
    cert: Certificate;
    isLight: boolean;
    large?: boolean;
    onNaturalRatio?: (url: string, ratio: number) => void;
}) {
    const imgRef = useRef<HTMLImageElement>(null);

    useEffect(() => {
        const img = imgRef.current;
        if (!cert.imageUrl || !img || !onNaturalRatio) return;
        if (img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
            onNaturalRatio(cert.imageUrl, img.naturalWidth / img.naturalHeight);
        }
    }, [cert.imageUrl, onNaturalRatio]);

    if (cert.imageUrl) {
        const imageUrl = cert.imageUrl;
        return (
            <img
                ref={imgRef}
                src={imageUrl}
                alt={`${cert.title} certificate issued by ${cert.issuer}`}
                onLoad={(e) => {
                    const { naturalWidth, naturalHeight } = e.currentTarget;
                    if (naturalWidth > 0 && naturalHeight > 0 && onNaturalRatio) {
                        onNaturalRatio(imageUrl, naturalWidth / naturalHeight);
                    }
                }}
                className="h-full w-full object-contain bg-[#0c0609]"
            />
        );
    }

    return (
        <div
            className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden p-5 text-center sm:p-8"
            style={{
                background: isLight
                    ? "linear-gradient(155deg, #fbf9f4 0%, #f1ebe1 100%)"
                    : "linear-gradient(155deg, #faf7f1 0%, #ede6da 100%)",
                color: "#1b1116",
            }}
        >
            {/* Precision double ornamental border */}
            <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-3 rounded-sm border border-[#cbbba7]/80 sm:inset-4"
            />
            <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-[17px] rounded-sm border border-[#cbbba7]/45 sm:inset-[21px]"
            />

            {/* Top embossed rose-burgundy wax seal */}
            <div
                aria-hidden="true"
                className={`relative mb-3 flex items-center justify-center rounded-full shadow-[0_6px_16px_-6px_rgba(125,30,54,0.65)] ${
                    large ? "h-12 w-12 sm:h-14 sm:w-14" : "h-9 w-9 sm:h-11 sm:w-11"
                }`}
                style={{
                    background:
                        "radial-gradient(circle at 32% 30%, #e06a84 0%, #8f233e 60%, #4d1322 100%)",
                }}
            >
                <span className="h-[68%] w-[68%] rounded-full border border-white/30" />
            </div>

            <p
                className={`font-mono-code uppercase tracking-[0.26em] text-[#7a6860] ${
                    large ? "text-[10.5px] sm:text-xs" : "text-[8.5px] sm:text-[9.5px]"
                }`}
            >
                {cert.category === "Education" ? "Academic Credential" : "Certificate of Completion"}
            </p>

            <p
                className={`mt-2 font-serif-editorial font-extrabold tracking-wide text-[#180d12] ${
                    large ? "text-xl sm:text-3xl" : "text-base sm:text-xl lg:text-[1.45rem]"
                }`}
            >
                MD JAHIRUL ISLAM REDOY
            </p>

            <div className="my-2.5 h-px w-16 bg-[#b4435d]/70" />

            <p
                className={`max-w-[34ch] font-heading font-bold leading-snug text-[#27151c] ${
                    large ? "text-base sm:text-xl" : "text-xs sm:text-base"
                }`}
            >
                {cert.title}
            </p>

            <p
                className={`mt-1.5 font-medium text-[#5e4d46] ${
                    large ? "text-xs sm:text-sm" : "text-[10.5px] sm:text-xs"
                }`}
            >
                {cert.issuer} &middot; {cert.issueDate}
            </p>

            {/* Bottom signature hairlines */}
            <div className="mt-5 flex w-full max-w-[260px] items-center justify-between gap-6 opacity-55">
                <div className="flex-1 border-t border-[#9a8679] pt-1 font-mono-code text-[7.5px] uppercase tracking-[0.16em] text-[#6d5c53]">
                    {cert.year}
                </div>
                <div className="flex-1 border-t border-[#9a8679] pt-1 font-mono-code text-[7.5px] uppercase tracking-[0.16em] text-[#6d5c53]">
                    {cert.verified ? "Verified" : "Archive"}
                </div>
            </div>

            {/* Subtle diagonal holographic foil sheen */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -left-1/4 -top-1/2 h-[180%] w-[52%] rotate-[22deg] bg-gradient-to-r from-transparent via-white/30 to-transparent"
            />
        </div>
    );
}

const AUTO_SLIDE_MS = 3800;
const DEFAULT_CERT_RATIO = 1.414;
const MIN_CERT_RATIO = 0.56;
const MAX_CERT_RATIO = 1.95;

function clampCertRatio(raw?: number): number {
    if (!raw || !Number.isFinite(raw) || raw <= 0) return DEFAULT_CERT_RATIO;
    return Math.min(MAX_CERT_RATIO, Math.max(MIN_CERT_RATIO, raw));
}

function circularDelta(idx: number, anchor: number, len: number): number {
    if (len <= 1) return 0;
    let d = idx - anchor;
    if (d > Math.floor(len / 2)) d -= len;
    if (d < -Math.floor((len - 1) / 2)) d += len;
    return d;
}

const Certificates = () => {
    const { certificates: rawCertificates } = usePortfolio();
    const certificates = useMemo(
        () => (Array.isArray(rawCertificates) ? rawCertificates : []),
        [rawCertificates]
    );
    const { mode } = useTheme();
    const isLight = mode === "light";

    const [catFilter, setCatFilter] = useState<CatFilter>("All");
    const [slide, setSlide] = useState({ idx: 0, prevIdx: 0 });
    const [lightboxOpen, setLightboxOpen] = useState(false);
    const [zoomed, setZoomed] = useState(false);
    const [autoPlay, setAutoPlay] = useState(true);
    const [isPausedByHover, setIsPausedByHover] = useState(false);
    const [imageRatios, setImageRatios] = useState<Record<string, number>>({});
    const [stageBox, setStageBox] = useState({ w: 0, h: 354, isDesktop: true });

    const frameRef = useRef<HTMLDivElement>(null);
    const stageRef = useRef<HTMLDivElement>(null);
    const dragStartX = useRef<number | null>(null);

    const handleNaturalRatio = useCallback((url: string, ratio: number) => {
        const clamped = clampCertRatio(ratio);
        setImageRatios((prev) => {
            if (prev[url] !== undefined && Math.abs(prev[url] - clamped) < 0.005) {
                return prev;
            }
            return { ...prev, [url]: clamped };
        });
    }, []);

    // Smooth GPU sliding pill for All | Engineering | Education (locked position!)
    const catRowRef = useRef<HTMLDivElement>(null);
    const catBtnRefs = useRef<(HTMLButtonElement | null)[]>([]);
    const catAnimRef = useRef(false);
    const [catPill, setCatPill] = useState({
        x: 0,
        w: 0,
        ready: false,
        animated: false,
    });

    const availableCats = useMemo<CatFilter[]>(() => {
        const uniq = Array.from(new Set(certificates.map((c) => c.category)));
        return uniq.length > 1 ? ["All", ...uniq] : ["All"];
    }, [certificates]);

    const measureCatPill = useCallback(() => {
        const idx = availableCats.findIndex((c) => c === catFilter);
        const btn = catBtnRefs.current[idx];
        const row = catRowRef.current;
        if (!btn || !row) return;
        const rr = row.getBoundingClientRect();
        const br = btn.getBoundingClientRect();
        setCatPill({
            x: br.left - rr.left,
            w: br.width,
            ready: true,
            animated: catAnimRef.current,
        });
    }, [availableCats, catFilter]);

    useLayoutEffect(() => {
        measureCatPill();
    }, [measureCatPill]);

    useEffect(() => {
        const raf = requestAnimationFrame(() => {
            catAnimRef.current = true;
            measureCatPill();
        });
        window.addEventListener("resize", measureCatPill);
        document.fonts?.ready?.then(measureCatPill);
        return () => {
            cancelAnimationFrame(raf);
            window.removeEventListener("resize", measureCatPill);
        };
    }, [measureCatPill]);

    const visibleCerts = useMemo(
        () =>
            catFilter === "All"
                ? certificates
                : certificates.filter((c) => c.category === catFilter),
        [catFilter, certificates]
    );

    const safeIdx = Math.min(slide.idx, Math.max(0, visibleCerts.length - 1));
    const safePrevIdx = Math.min(slide.prevIdx, Math.max(0, visibleCerts.length - 1));
    const active = visibleCerts[safeIdx] ?? visibleCerts[0];

    // Measure live stage dimensions so every plaque keeps FIXED height and AUTO width!
    useLayoutEffect(() => {
        const el = stageRef.current;
        if (!el) return;
        const sync = () => {
            const rect = el.getBoundingClientRect();
            const isDesktop = window.innerWidth >= 1024;
            setStageBox((prev) =>
                Math.abs(prev.w - rect.width) < 1 &&
                Math.abs(prev.h - rect.height) < 1 &&
                prev.isDesktop === isDesktop
                    ? prev
                    : { w: rect.width, h: rect.height, isDesktop }
            );
        };
        sync();
        if (typeof ResizeObserver === "undefined") {
            window.addEventListener("resize", sync);
            return () => window.removeEventListener("resize", sync);
        }
        const ro = new ResizeObserver(sync);
        ro.observe(el);
        window.addEventListener("resize", sync);
        return () => {
            ro.disconnect();
            window.removeEventListener("resize", sync);
        };
    }, [visibleCerts.length]);

    const getCertRatio = useCallback(
        (cert: Certificate | undefined) => {
            if (!cert?.imageUrl) return DEFAULT_CERT_RATIO;
            return clampCertRatio(imageRatios[cert.imageUrl]);
        },
        [imageRatios]
    );

    const cardGap = stageBox.h >= 400 ? 20 : 18;
    const frameInset = stageBox.h < 300 ? 22 : 26; // p-2.5/p-3 + 1px borders
    const maxPlaqueW = stageBox.w > 0 ? stageBox.w : 500;
    const cardWidths = useMemo(
        () =>
            visibleCerts.map((c) => {
                const innerH = Math.max(120, stageBox.h - frameInset);
                const ideal = Math.round(innerH * getCertRatio(c) + frameInset);
                return Math.min(Math.max(176, ideal), Math.max(176, Math.floor(maxPlaqueW)));
            }),
        [visibleCerts, stageBox.h, frameInset, getCertRatio, maxPlaqueW]
    );
    const activeRatio = getCertRatio(active);

    const yearRange = useMemo(() => {
        const years = visibleCerts
            .map((c) => Number(c.year))
            .filter((n) => Number.isFinite(n) && n > 1990);
        if (!years.length) return "ARCHIVE";
        const min = Math.min(...years);
        const max = Math.max(...years);
        return min === max ? `${max}` : `${min} — ${max}`;
    }, [visibleCerts]);

    const goTo = useCallback(
        (targetIdx: number) => {
            if (visibleCerts.length <= 1) return;
            if (frameRef.current) frameRef.current.style.transform = "";
            const next = (targetIdx + visibleCerts.length) % visibleCerts.length;
            setSlide((prev) =>
                prev.idx === next ? prev : { prevIdx: prev.idx, idx: next }
            );
            setZoomed(false);
        },
        [visibleCerts.length]
    );

    const step = useCallback(
        (delta: -1 | 1) => {
            if (visibleCerts.length <= 1) return;
            if (frameRef.current) frameRef.current.style.transform = "";
            setSlide((prev) => ({
                prevIdx: prev.idx,
                idx: (prev.idx + delta + visibleCerts.length) % visibleCerts.length,
            }));
            setZoomed(false);
        },
        [visibleCerts.length]
    );

    // Subtle 3D perspective mouse tilt on active certificate plaque
    const handleTiltMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (e.pointerType !== "mouse") return;
        if (
            typeof window !== "undefined" &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
            return;
        }
        const el = frameRef.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(1200px) rotateX(${(-py * 7).toFixed(2)}deg) rotateY(${(px * 9).toFixed(2)}deg) translateZ(0)`;
    };

    const handleTiltLeave = () => {
        if (frameRef.current) {
            frameRef.current.style.transform =
                "perspective(1200px) rotateX(0deg) rotateY(0deg) translateZ(0)";
        }
    };

    // Keyboard navigation when lightbox is open
    useEffect(() => {
        if (!lightboxOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setLightboxOpen(false);
                setZoomed(false);
            } else if (e.key === "ArrowRight") step(1);
            else if (e.key === "ArrowLeft") step(-1);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [lightboxOpen, step]);

    // Smooth 3.8s auto-slide (pauses on hover, lightbox, hidden tab, or reduced motion; resets after manual change)
    const isAutoSliding =
        autoPlay && !isPausedByHover && !lightboxOpen && visibleCerts.length > 1;

    useEffect(() => {
        if (!isAutoSliding) return;
        if (
            typeof window !== "undefined" &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
            return;
        }
        const timer = window.setInterval(() => {
            if (document.visibilityState !== "visible") return;
            setSlide((prev) => ({
                prevIdx: prev.idx,
                idx: (prev.idx + 1) % visibleCerts.length,
            }));
            setZoomed(false);
        }, AUTO_SLIDE_MS);
        return () => window.clearInterval(timer);
    }, [isAutoSliding, visibleCerts.length, safeIdx]);

    if (!active) return null;

    // Exact center % matching flex justify-around node centers
    const progressPct =
        visibleCerts.length > 0
            ? ((safeIdx + 0.5) / visibleCerts.length) * 100
            : 100;

    return (
        <section
            id="certificates"
            aria-labelledby="certificates-heading"
            onKeyDown={(e) => {
                if (e.key === "ArrowRight") step(1);
                else if (e.key === "ArrowLeft") step(-1);
            }}
            onPointerEnter={(e) => {
                if (e.pointerType === "mouse") setIsPausedByHover(true);
            }}
            onPointerLeave={(e) => {
                if (e.pointerType === "mouse") setIsPausedByHover(false);
            }}
            className="relative flex scroll-mt-[106px] flex-col justify-center overflow-x-clip pb-8 pt-6 sm:scroll-mt-[116px] sm:pb-10 sm:pt-7 lg:min-h-[calc(100svh-142px)] lg:scroll-mt-[140px] lg:pb-4 lg:pt-3"
        >
            {/* Whisper-soft diagonal spotlight wash (pure gradient — zero GPU blur cost) */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-[34%] z-0 h-[520px] w-[920px] -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{
                    background:
                        "radial-gradient(ellipse at center, color-mix(in srgb, var(--accent) 16%, transparent) 0%, transparent 70%)",
                }}
            />

            <div className="container-studio relative z-10 flex w-full flex-col gap-4 sm:gap-5">
                {/* 1. Architectural Masthead + Category Filter */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                    <div>
                        <p className="font-mono-code text-[10.5px] font-semibold uppercase tracking-[0.26em] text-accent">
                            03 / Credentials
                        </p>
                        <h2
                            id="certificates-heading"
                            className="font-heading mt-1 text-3xl font-extrabold leading-[1.06] tracking-tight text-[var(--text-primary)] sm:text-4xl lg:text-[2.65rem]"
                        >
                            Verified Archive.
                        </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 lg:shrink-0 lg:flex-nowrap">
                        {availableCats.length > 1 && (
                            <div
                                ref={catRowRef}
                                role="tablist"
                                aria-label="Filter credentials by category"
                                className="relative inline-flex items-center gap-0.5 rounded-full border border-[var(--border-hover)] bg-[var(--bg-card-solid)]/80 p-1 backdrop-blur-md"
                            >
                                {catPill.ready && catPill.w > 0 && (
                                    <span
                                        aria-hidden="true"
                                        className="pointer-events-none absolute bottom-1 top-1 left-0 rounded-full bg-[var(--accent)] will-change-[transform,width] motion-reduce:transition-none"
                                        style={{
                                            width: `${catPill.w}px`,
                                            transform: `translate3d(${catPill.x}px, 0, 0)`,
                                            transitionProperty: catPill.animated
                                                ? "transform, width"
                                                : "none",
                                            transitionDuration: catPill.animated ? "240ms" : "0ms",
                                            transitionTimingFunction:
                                                "cubic-bezier(0.23, 1, 0.32, 1)",
                                        }}
                                    />
                                )}
                                {availableCats.map((cat, idx) => {
                                    const on = catFilter === cat;
                                    return (
                                        <button
                                            key={cat}
                                            ref={(el) => {
                                                catBtnRefs.current[idx] = el;
                                            }}
                                            type="button"
                                            role="tab"
                                            aria-selected={on}
                                            onClick={() => {
                                                setCatFilter(cat);
                                                setSlide({ idx: 0, prevIdx: 0 });
                                            }}
                                            className="relative z-10 rounded-full px-3 py-1 font-mono-code text-[10px] font-bold uppercase tracking-[0.11em] transition-colors duration-200"
                                            style={{
                                                backgroundColor:
                                                    on && !catPill.ready
                                                        ? "var(--accent)"
                                                        : "transparent",
                                                color: on
                                                    ? "var(--accent-fg)"
                                                    : "var(--text-secondary)",
                                            }}
                                        >
                                            {cat}
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        <span className="hidden w-[224px] shrink-0 items-center justify-end gap-2 font-mono-code text-[10.5px] font-medium uppercase tabular-nums tracking-[0.14em] text-[var(--text-muted)] md:inline-flex">
                            <span className="h-px w-5 shrink-0 bg-[var(--border-hover)]" />
                            <span className="whitespace-nowrap">
                                {yearRange} &middot; {String(visibleCerts.length).padStart(2, "0")}{" "}
                                {visibleCerts.length === 1 ? "Item" : "Items"}
                            </span>
                        </span>
                    </div>
                </div>

                {/* 2. Upgraded Calibrated Vernier Timeline Ruler (locked fixed height!) */}
                <div className="studio-scroll relative h-[76px] shrink-0 overflow-x-auto overflow-y-hidden">
                    <div className="relative min-w-[460px] pt-2 pb-1">
                        {/* Clickable floating node pills */}
                        <div className="relative z-20 flex items-center justify-around">
                            {visibleCerts.map((cert, idx) => {
                                const isActive = idx === safeIdx;
                                return (
                                    <button
                                        key={cert.id}
                                        type="button"
                                        onClick={() => goTo(idx)}
                                        aria-pressed={isActive}
                                        className="group relative flex flex-col items-center"
                                    >
                                        <span
                                            className="mb-2.5 rounded-full border px-3.5 py-1 font-mono-code text-[10.5px] font-bold tabular-nums tracking-[0.1em] transition-[background-color,border-color,color,box-shadow] duration-[500ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                                            style={{
                                                borderColor: isActive
                                                    ? "var(--accent)"
                                                    : "var(--border-hover)",
                                                backgroundColor: isActive
                                                    ? "var(--accent)"
                                                    : "var(--bg-card-solid)",
                                                color: isActive
                                                    ? "var(--accent-fg)"
                                                    : "var(--text-muted)",
                                                boxShadow: isActive
                                                    ? "0 0 20px -4px var(--accent-glow)"
                                                    : "none",
                                            }}
                                        >
                                            {String(idx + 1).padStart(2, "0")} &middot; {cert.year}
                                        </span>

                                        {/* Vertical stem tick dropping to ruler */}
                                        <span
                                            aria-hidden="true"
                                            className="h-3.5 w-px transition-colors duration-300"
                                            style={{
                                                backgroundColor: isActive
                                                    ? "var(--accent)"
                                                    : "var(--border-hover)",
                                            }}
                                        />

                                        {/* Glowing node dot centered directly on ruler baseline (no scale jump!) */}
                                        <span
                                            aria-hidden="true"
                                            className="relative flex h-2.5 w-2.5 items-center justify-center rounded-full transition-[background-color,box-shadow] duration-200"
                                            style={{
                                                backgroundColor: isActive
                                                    ? "var(--accent)"
                                                    : "var(--border-hover)",
                                                boxShadow: isActive
                                                    ? "0 0 0 3px color-mix(in srgb, var(--accent) 22%, transparent), 0 0 12px var(--accent-glow)"
                                                    : "none",
                                            }}
                                        />
                                    </button>
                                );
                            })}
                        </div>

                        {/* Base hairline + animated glowing progress sweep + vernier ticks */}
                        <div
                            aria-hidden="true"
                            className="pointer-events-none relative -mt-[5px] h-px w-full bg-[var(--border-color)]"
                        >
                            <div
                                className="h-full origin-left transition-transform duration-[620ms] ease-[cubic-bezier(0.32,0.72,0,1)]"
                                style={{
                                    backgroundColor: "var(--accent)",
                                    transform: `scaleX(${Math.max(0.06, progressPct / 100)})`,
                                    boxShadow: "0 0 10px var(--accent-glow)",
                                }}
                            />
                            <div className="mt-0 flex w-full items-start justify-between">
                                {RULER_TICKS.map((t) => (
                                    <span
                                        key={t}
                                        className="block w-px bg-[var(--border-hover)]/70"
                                        style={{
                                            height: t % 8 === 0 ? "9px" : t % 4 === 0 ? "6px" : "3.5px",
                                        }}
                                    />
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

                {/* 3. Main Gallery Reel: Tight Editorial Pairing + Full A4 Plaque + >50% Next Peek */}
                <div className="grid items-stretch gap-6 lg:h-[396px] lg:grid-cols-[minmax(310px,360px)_minmax(0,1fr)] lg:gap-8 xl:grid-cols-[415px_minmax(0,1fr)] xl:gap-10 2xl:h-[452px] 2xl:grid-cols-[460px_minmax(0,1fr)] 2xl:gap-12">
                    {/* Left Editorial Column (fixed slots + soft synchronized glide!) */}
                    <div
                        key={`cert-meta-${active.id}`}
                        className="cert-meta-glide flex flex-col justify-between lg:h-[396px] 2xl:h-[452px]"
                    >
                        <div className="flex flex-col items-start">
                            <span
                                aria-hidden="true"
                                className="font-poster text-[3rem] font-black leading-none tabular-nums sm:text-[3.5rem]"
                                style={{
                                    color: "transparent",
                                    WebkitTextStroke: "1.4px color-mix(in srgb, var(--accent) 55%, var(--border-hover))",
                                }}
                            >
                                {String(safeIdx + 1).padStart(2, "0")}
                            </span>

                            <div className="mt-1.5 flex min-h-[70px] items-start">
                                <h3 className="line-clamp-2 font-heading text-2xl font-extrabold leading-[1.12] tracking-tight text-[var(--text-primary)] sm:text-[1.9rem]">
                                    {active.title}
                                </h3>
                            </div>

                            <div className="flex h-7 flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[var(--text-secondary)]">
                                <span className="truncate">{active.issuer}</span>
                                <span className="opacity-40">&middot;</span>
                                <span className="shrink-0">{active.issueDate}</span>
                                {active.verified && (
                                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 font-mono-code text-[10px] font-bold uppercase tracking-[0.12em] text-emerald-400">
                                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                                        Verified
                                    </span>
                                )}
                            </div>

                            {/* Reserved fixed slot for Credential ID so empty ID never shifts layout */}
                            <p className="mt-1.5 h-5 truncate font-mono-code text-[11px] font-semibold tracking-[0.08em] text-accent">
                                {active.credentialId ? `ID: ${active.credentialId}` : "\u00A0"}
                            </p>

                            <p className="mt-2 h-[72px] max-w-[44ch] line-clamp-3 text-[14.5px] leading-[1.55] text-[var(--text-secondary)]">
                                {active.description}
                            </p>

                            <div className="mt-3 flex min-h-[34px] flex-wrap content-start gap-2">
                                {active.skills.slice(0, 5).map((sk) => (
                                    <span
                                        key={sk}
                                        className="rounded-full border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-3 py-1 font-mono-code text-[10.5px] font-medium text-[var(--text-secondary)]"
                                    >
                                        {sk}
                                    </span>
                                ))}
                            </div>
                        </div>

                        {/* CTA buttons pinned cleanly to the exact same bottom baseline */}
                        <div className="mt-4 flex h-11 shrink-0 flex-wrap items-center gap-2.5 lg:mt-0">
                            {active.verifyUrl && (
                                <a
                                    href={active.verifyUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex h-11 items-center gap-2 rounded-full px-5 font-heading text-xs font-bold uppercase tracking-[0.12em] transition-colors active:scale-[0.98]"
                                    style={{
                                        backgroundColor: "var(--accent)",
                                        color: "var(--accent-fg)",
                                    }}
                                >
                                    Verify ↗
                                </a>
                            )}
                            <button
                                type="button"
                                onClick={() => setLightboxOpen(true)}
                                className={`inline-flex h-11 items-center gap-2 rounded-full px-5 font-heading text-xs font-bold uppercase tracking-[0.12em] transition-colors active:scale-[0.98] ${
                                    active.verifyUrl
                                        ? "border border-[var(--border-hover)] bg-[var(--bg-card-solid)] text-[var(--text-primary)] hover:border-[var(--accent)]"
                                        : ""
                                }`}
                                style={
                                    !active.verifyUrl
                                        ? {
                                              backgroundColor: "var(--accent)",
                                              color: "var(--accent-fg)",
                                          }
                                        : undefined
                                }
                            >
                                Inspect Fullscreen
                            </button>
                            {active.pdfUrl && (
                                <a
                                    href={active.pdfUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex h-11 items-center rounded-full border border-[var(--border-hover)] px-4 font-mono-code text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-accent"
                                >
                                    PDF
                                </a>
                            )}
                        </div>
                    </div>

                    {/* Right Continuous GPU-Sliding Plaque Reel (exact ~1.41:1 A4 ratio + silky >50% peek) */}
                    <div
                        className="cert-reel-vars relative flex w-full min-w-0 flex-col justify-between gap-3.5 lg:h-[396px] 2xl:h-[452px] 2xl:max-w-[1010px]"
                        onPointerDown={(e) => {
                            dragStartX.current = e.clientX;
                        }}
                        onPointerUp={(e) => {
                            if (dragStartX.current === null) return;
                            const dx = e.clientX - dragStartX.current;
                            dragStartX.current = null;
                            if (Math.abs(dx) > 55) step(dx < 0 ? 1 : -1);
                        }}
                    >
                        {/* Single unified clipping + right-edge fade stage: FIXED height, AUTO width per certificate! */}
                        <div
                            ref={stageRef}
                            className="cert-stage-mask relative h-[260px] w-full overflow-hidden sm:h-[330px] lg:h-[354px] 2xl:h-[410px]"
                        >
                            {visibleCerts.map((cert, i) => {
                                const len = visibleCerts.length;
                                const delta = circularDelta(i, safeIdx, len);
                                const prevDelta = circularDelta(i, safePrevIdx, len);
                                const isActive = delta === 0;
                                const isPeek = len > 1 && delta === 1;
                                const isOffstage = !isActive && !isPeek;

                                const thisW = cardWidths[i] ?? 500;
                                const activeW = cardWidths[safeIdx] ?? 500;
                                const peekIdx = (safeIdx + 1) % len;
                                const peekW = cardWidths[peekIdx] ?? 500;

                                const isWrapTeleport =
                                    len >= 4 &&
                                    isOffstage &&
                                    Math.abs(delta - prevDelta) > 1 &&
                                    prevDelta !== 0;

                                const peekEnterAnim =
                                    len === 3 && isPeek && prevDelta === -1
                                        ? "cert-peek-enter"
                                        : len === 2 && isPeek && prevDelta === 0
                                          ? "cert-peek-fade"
                                          : "";

                                const desktopActiveX = 0;
                                const mobileCenterX =
                                    stageBox.w > 0
                                        ? Math.max(0, Math.round((stageBox.w - thisW) / 2))
                                        : 0;

                                const offsetX =
                                    delta === 0
                                        ? stageBox.isDesktop
                                            ? desktopActiveX
                                            : mobileCenterX
                                        : delta === 1
                                          ? stageBox.isDesktop
                                              ? activeW + cardGap
                                              : stageBox.w > 0
                                                ? stageBox.w + cardGap
                                                : activeW + cardGap
                                          : delta >= 2
                                            ? activeW + cardGap + peekW + cardGap
                                            : -(thisW + cardGap);

                                const scale =
                                    delta === 0 ? 1 : delta === 1 ? 0.982 : 0.96;

                                return (
                                    <div
                                        key={cert.id}
                                        aria-hidden={isOffstage}
                                        className={`absolute left-0 top-0 h-full ${
                                            isWrapTeleport ? "" : "cert-card-glide"
                                        } ${peekEnterAnim} ${
                                            isPeek ? "hidden xl:block" : ""
                                        } ${isOffstage ? "pointer-events-none" : ""}`}
                                        style={
                                            {
                                                width: `${thisW}px`,
                                                transform: `translate3d(${offsetX}px, 0px, 0px) scale(${scale})`,
                                                opacity: isActive ? 1 : isPeek ? 0.72 : 0,
                                                zIndex: isActive ? 20 : isPeek ? 10 : 1,
                                                "--cert-peek-x": `${activeW + cardGap}px`,
                                                "--cert-peek-from-x": `${activeW + cardGap + 140}px`,
                                            } as React.CSSProperties
                                        }
                                    >
                                        <div
                                            ref={isActive ? frameRef : null}
                                            onPointerMove={isActive ? handleTiltMove : undefined}
                                            onPointerLeave={isActive ? handleTiltLeave : undefined}
                                            onClick={() => {
                                                if (isActive) setLightboxOpen(true);
                                                else if (isPeek) step(1);
                                            }}
                                            role="button"
                                            tabIndex={isOffstage ? -1 : 0}
                                            aria-label={
                                                isActive
                                                    ? `Inspect ${cert.title} fullscreen`
                                                    : `Next certificate: ${cert.title}`
                                            }
                                            onKeyDown={(e) => {
                                                if (e.key === "Enter" || e.key === " ") {
                                                    e.preventDefault();
                                                    if (isActive) setLightboxOpen(true);
                                                    else if (isPeek) step(1);
                                                }
                                            }}
                                            className={`group relative flex h-full w-full cursor-pointer items-center justify-center overflow-hidden rounded-[22px] border bg-[var(--bg-card-solid)] p-2.5 sm:p-3 will-change-transform ${
                                                isActive
                                                    ? "border-[var(--border-hover)]"
                                                    : "border-[var(--border-hover)]/80 hover:border-[var(--accent)]"
                                            }`}
                                            style={{
                                                boxShadow: isActive
                                                    ? isLight
                                                        ? "0 26px 60px -28px rgba(15, 23, 42, 0.22)"
                                                        : "0 34px 80px -30px rgba(0, 0, 0, 0.9), 0 0 0 1px color-mix(in srgb, var(--accent) 18%, transparent)"
                                                    : "none",
                                                transition:
                                                    "transform 320ms cubic-bezier(0.23, 1, 0.32, 1), border-color 240ms ease",
                                            }}
                                        >
                                            {/* Corner precision crosshairs */}
                                            <span aria-hidden="true" className="pointer-events-none absolute left-2.5 top-2.5 font-mono-code text-[11px] text-[var(--text-muted)]/60">+</span>
                                            <span aria-hidden="true" className="pointer-events-none absolute right-2.5 top-2.5 font-mono-code text-[11px] text-[var(--text-muted)]/60">+</span>
                                            <span aria-hidden="true" className="pointer-events-none absolute bottom-2.5 left-2.5 font-mono-code text-[11px] text-[var(--text-muted)]/60">+</span>
                                            <span aria-hidden="true" className="pointer-events-none absolute bottom-2.5 right-2.5 font-mono-code text-[11px] text-[var(--text-muted)]/60">+</span>

                                            <div className="relative h-full w-full overflow-hidden rounded-xl border border-black/15 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.6)]">
                                                <CertificateArtwork
                                                    cert={cert}
                                                    isLight={isLight}
                                                    onNaturalRatio={handleNaturalRatio}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}

                            {/* Always-reserved dashed placeholder when a filter has only 1 item */}
                            {visibleCerts.length === 1 && (
                                <div
                                    aria-hidden="true"
                                    className="pointer-events-none absolute left-0 top-0 hidden h-full rounded-l-[22px] border border-r-0 border-dashed border-[var(--border-color)]/60 bg-[var(--bg-card-solid)]/25 xl:block"
                                    style={{
                                        width: "380px",
                                        transform: `translate3d(${(cardWidths[0] ?? 500) + cardGap}px, 0px, 0px)`,
                                    }}
                                />
                            )}
                        </div>

                        {/* Always-reserved 28px console bar so height NEVER collapses when filtering to 1 item */}
                        <div
                            className={`flex h-7 shrink-0 items-center justify-between px-1 font-mono-code text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)] transition-opacity duration-200 ${
                                visibleCerts.length > 1 ? "opacity-100" : "pointer-events-none opacity-30"
                            }`}
                        >
                            <button
                                type="button"
                                onClick={() => step(-1)}
                                disabled={visibleCerts.length <= 1}
                                className="inline-flex items-center gap-2 transition-colors hover:text-accent"
                            >
                                <span>←</span>
                                <span>Prev</span>
                            </button>

                            <div className="flex items-center gap-3">
                                <div className="flex items-center gap-1.5">
                                    {visibleCerts.map((c, idx) => {
                                        const isOn = idx === safeIdx;
                                        return (
                                            <button
                                                key={c.id}
                                                type="button"
                                                onClick={() => goTo(idx)}
                                                aria-label={`Show certificate ${idx + 1}`}
                                                className="relative h-1.5 overflow-hidden rounded-full transition-[width,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                                                style={{
                                                    width: isOn ? "28px" : "6px",
                                                    backgroundColor: isOn
                                                        ? isAutoSliding
                                                            ? "color-mix(in srgb, var(--accent) 26%, var(--border-hover))"
                                                            : "var(--accent)"
                                                        : "var(--border-hover)",
                                                }}
                                            >
                                                {isOn && isAutoSliding && (
                                                    <span
                                                        key={`prog-${safeIdx}-${catFilter}`}
                                                        aria-hidden="true"
                                                        className="block h-full w-full origin-left rounded-full"
                                                        style={{
                                                            backgroundColor: "var(--accent)",
                                                            animation: `cert-autoplay-progress ${AUTO_SLIDE_MS}ms linear both`,
                                                        }}
                                                    />
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setAutoPlay((v) => !v)}
                                    disabled={visibleCerts.length <= 1}
                                    aria-pressed={!autoPlay}
                                    aria-label={autoPlay ? "Pause auto slide" : "Play auto slide"}
                                    title={autoPlay ? "Auto-slide ON (3.8s)" : "Auto-slide PAUSED"}
                                    className="inline-flex h-5 w-[60px] shrink-0 items-center justify-center gap-1 rounded-full border text-[9px] font-bold tracking-[0.12em] transition-colors"
                                    style={{
                                        borderColor: autoPlay ? "color-mix(in srgb, var(--accent) 45%, var(--border-color))" : "var(--border-color)",
                                        color: autoPlay ? "var(--accent)" : "var(--text-muted)",
                                    }}
                                >
                                    {autoPlay ? "❚❚ 3.8s" : "▶ Play"}
                                </button>
                            </div>

                            <button
                                type="button"
                                onClick={() => step(1)}
                                disabled={visibleCerts.length <= 1}
                                className="inline-flex items-center gap-2 transition-colors hover:text-accent"
                            >
                                <span>Next</span>
                                <span>→</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Fullscreen Zoomable Lightbox Modal (portaled above Navbar!) */}
            {lightboxOpen &&
                typeof document !== "undefined" &&
                createPortal(
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={`${active.title} fullscreen certificate`}
                    className="fixed inset-0 z-[999] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) {
                            setLightboxOpen(false);
                            setZoomed(false);
                        }
                    }}
                >
                    <div className="studio-view-enter flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-[26px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)] shadow-2xl">
                        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-color)] px-5 py-3.5">
                            <div className="min-w-0">
                                <p className="truncate font-mono-code text-[10px] font-semibold uppercase tracking-[0.18em] text-accent">
                                    {active.issuer} &middot; {active.issueDate}
                                </p>
                                <h3 className="truncate font-heading text-base font-bold text-[var(--text-primary)]">
                                    {active.title}
                                </h3>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setZoomed((z) => !z)}
                                    className="rounded-full border border-[var(--border-hover)] px-3 py-1.5 font-mono-code text-[10px] font-bold uppercase text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-accent"
                                >
                                    {zoomed ? "1× Fit" : "1.5× Zoom"}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setLightboxOpen(false);
                                        setZoomed(false);
                                    }}
                                    aria-label="Close fullscreen preview"
                                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] text-[var(--text-primary)] transition-colors hover:border-rose-400 hover:bg-rose-500/15 hover:text-rose-300"
                                >
                                    <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <line x1="18" y1="6" x2="6" y2="18" />
                                        <line x1="6" y1="6" x2="18" y2="18" />
                                    </svg>
                                </button>
                            </div>
                        </div>

                        <div className="studio-scroll flex min-h-0 flex-1 items-center justify-center overflow-auto bg-[#0b0408] p-4 sm:p-6">
                            <div
                                className="relative overflow-hidden rounded-xl border border-white/10 shadow-2xl transition-transform duration-300"
                                style={{
                                    aspectRatio: `${activeRatio}`,
                                    height: activeRatio <= 1.05 ? "min(72dvh, 640px)" : "auto",
                                    width: activeRatio > 1.05 ? "min(100%, 760px)" : "auto",
                                    maxWidth: activeRatio < 1 ? "min(100%, 520px)" : "min(100%, 760px)",
                                    maxHeight: "72dvh",
                                    transform: zoomed ? "scale(1.45)" : "scale(1)",
                                    transformOrigin: "center",
                                }}
                            >
                                <CertificateArtwork
                                    cert={active}
                                    isLight={isLight}
                                    large
                                    onNaturalRatio={handleNaturalRatio}
                                />
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-color)] px-5 py-3 text-xs">
                            <span className="font-mono-code text-[var(--text-muted)]">
                                {active.credentialId ? `ID: ${active.credentialId}` : active.category}
                            </span>
                            <div className="flex items-center gap-2">
                                {visibleCerts.length > 1 && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => step(-1)}
                                            className="rounded-full border border-[var(--border-hover)] px-3.5 py-1.5 font-mono-code text-[10px] font-bold uppercase hover:border-[var(--accent)]"
                                        >
                                            ← Prev
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => step(1)}
                                            className="rounded-full border border-[var(--border-hover)] px-3.5 py-1.5 font-mono-code text-[10px] font-bold uppercase hover:border-[var(--accent)]"
                                        >
                                            Next →
                                        </button>
                                    </>
                                )}
                                {active.verifyUrl && (
                                    <a
                                        href={active.verifyUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="rounded-full px-4 py-1.5 font-heading text-xs font-bold"
                                        style={{
                                            backgroundColor: "var(--accent)",
                                            color: "var(--accent-fg)",
                                        }}
                                    >
                                        Verify ↗
                                    </a>
                                )}
                            </div>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </section>
    );
};

export default Certificates;
