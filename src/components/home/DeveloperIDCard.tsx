"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { usePortfolio } from "@/components/shared/PortfolioProvider";
import { useTheme } from "@/context/ThemeContext";
import { resolveDynamicYearToken } from "@/lib/date-utils";
import { SiteConfig } from "@/data/siteConfig";
import { AboutData } from "@/types/about.types";

interface DeveloperIDCardProps {
    dhakaTime: string;
    overrideSiteConfig?: SiteConfig;
    overrideAboutData?: AboutData;
    flippedOverride?: boolean;
    onFlippedChange?: (next: boolean) => void;
}

const BACK_STACK = [
    "Next.js 16",
    "React 19",
    "TypeScript",
    "Node.js",
    "MongoDB",
    "Tailwind",
];

// Deterministic precomputed Code-128 style barcode bars
const BARCODE_WIDTHS = [
    2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 1, 3, 1, 2, 1, 2, 3, 1, 1, 2, 1, 3, 2, 1, 1, 2,
    3, 1, 2, 1, 2, 1,
];
const BARCODE_BARS = BARCODE_WIDTHS.reduce<{ x: number; w: number; draw: boolean }[]>(
    (acc, bw, idx) => {
        const prev = acc[acc.length - 1];
        const nextX = prev ? prev.x + prev.w + 1.05 : 0;
        acc.push({ x: nextX, w: bw, draw: idx % 2 === 0 });
        return acc;
    },
    []
).filter((b) => b.draw);

const QR_GRID = [
    "11111110101101111111",
    "10000010010001000001",
    "10111010111011011101",
    "10111010011001011101",
    "10111010100101011101",
    "10000010101011000001",
    "11111110101011111111",
    "00000000110100000000",
    "11011011010110101101",
    "01100100101101010010",
    "10110111110010110111",
    "00101001011011001010",
    "00000000101101011001",
    "11111110110010101110",
    "10000010011101001001",
    "10111010100110110110",
    "10111010110101001101",
    "10111010011010110010",
    "10000010101101001011",
    "11111110110101110101",
];

const REST_STRAP_LEN = 38;
const MAX_PULL_X = 128;
const MAX_PULL_Y = 148;

const DeveloperIDCard = ({
    dhakaTime,
    overrideSiteConfig,
    overrideAboutData,
    flippedOverride,
    onFlippedChange,
}: DeveloperIDCardProps) => {
    const portfolio = usePortfolio();
    const aboutData = overrideAboutData ?? portfolio.aboutData;
    const contactLinks = portfolio.contactLinks;
    const siteConfig = overrideSiteConfig ?? portfolio.siteConfig;
    const { mode } = useTheme();
    const isLight = mode === "light";

    const [internalFlipped, setInternalFlipped] = useState(false);
    const flipped = flippedOverride ?? internalFlipped;
    const toggleFlipped = () => {
        const next = !flipped;
        if (flippedOverride === undefined) setInternalFlipped(next);
        onFlippedChange?.(next);
    };
    const [hovered, setHovered] = useState(false);

    const cardMoveRef = useRef<HTMLDivElement>(null);
    const tiltRef = useRef<HTMLDivElement>(null);
    const strapShadowRef = useRef<SVGPathElement>(null);
    const strapEdgeRef = useRef<SVGPathElement>(null);
    const strapPathRef = useRef<SVGPathElement>(null);
    const strapHighlightRef = useRef<SVGPathElement>(null);
    const claspRef = useRef<HTMLDivElement>(null);
    const sheenFrontRef = useRef<HTMLDivElement>(null);
    const sheenBackRef = useRef<HTMLDivElement>(null);

    // Live spring physics state (zero React re-renders!)
    const physRef = useRef({
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        angle: 0,
        va: 0,
        dragging: false,
        startClientX: 0,
        startClientY: 0,
        movedDist: 0,
        lastClientX: 0,
        t: 0,
    });

    const github = contactLinks.find((c) => c.platform === "github");
    const linkedin = contactLinks.find((c) => c.platform === "linkedin");

    const idCfg = siteConfig.idCard;
    const frontHeader = resolveDynamicYearToken(
        idCfg?.frontHeader?.trim() || "Engineer Pass · 026"
    );
    const roleLabel = idCfg?.roleLabel?.trim() || "Full Stack Developer";
    const statusBadge = idCfg?.statusBadge?.trim() || "Open";
    const frontSerial = resolveDynamicYearToken(
        idCfg?.frontSerial?.trim() || "JIR-2026-CSE"
    );
    const frontLocation = idCfg?.frontLocation?.trim() || "DHAKA · BD";
    const backStripeText =
        idCfg?.backStripeText?.trim() || "Bangladesh University · BSc CSE · Official Pass";
    const cardholderLabel = idCfg?.cardholderLabel?.trim() || "Verified Cardholder";
    const backSubtitle = idCfg?.backSubtitle?.trim() || "Full Stack Developer · Dhaka, BD";
    const secCode = resolveDynamicYearToken(idCfg?.secCode?.trim() || "026");
    const degreeLabel = idCfg?.degree?.trim() || "BSc CSE";
    // Auto-sync CGPA directly from About -> Education when idCard.cgpa is blank!
    const eduGrade = aboutData.education?.[0]?.grade
        ?.replace(/^(?:cgpa|gpa)\s*[:\-]?\s*/i, "")
        .trim();
    const cgpaDisplay = idCfg?.cgpa?.trim() || eduGrade || "3.21 / 4.00";
    const timezoneLabel = idCfg?.timezoneLabel?.trim() || "GMT+6";
    const backStack =
        Array.isArray(idCfg?.stack) && idCfg.stack.length > 0 ? idCfg.stack : BACK_STACK;
    const backSerial = resolveDynamicYearToken(
        idCfg?.backSerial?.trim() || "JIR-2026-0192"
    );
    const footerMotto = idCfg?.footerMotto?.trim() || "Think Before You Make";
    const signatureUrl = idCfg?.signatureUrl || null;
    const qrImageUrl = idCfg?.qrImageUrl || null;
    const qrLinkUrl = idCfg?.qrLinkUrl || null;

    const emerald = isLight ? "#047857" : "#34D399";

    // Continuous 60fps elastic Hooke's-law spring lanyard physics
    useEffect(() => {
        const reduced =
            typeof window !== "undefined" &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        let raf = 0;

        const renderStrap = (px: number, py: number, ang: number) => {
            const ax = 160;
            const ay = 6;
            const endX = 160 + px;
            const endY = REST_STRAP_LEN + py;
            const stretch = Math.hypot(endX - ax, endY - ay);
            const stretchRatio = Math.max(0, (stretch - REST_STRAP_LEN) / 140);
            const strokeW = Math.max(9.5, 22 - stretchRatio * 10);
            const edgeW = strokeW + 2.4;

            const cx = (ax + endX) * 0.5 - physRef.current.vx * 1.1;
            const cy = (ay + endY) * 0.5;
            const d = `M ${ax.toFixed(1)} ${ay.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${endX.toFixed(1)} ${endY.toFixed(1)}`;
            const dShadow = `M ${(ax + 1.5).toFixed(1)} ${(ay + 3).toFixed(1)} Q ${(cx + 1.5).toFixed(1)} ${(cy + 3).toFixed(1)} ${(endX + 1.5).toFixed(1)} ${(endY + 3).toFixed(1)}`;

            if (strapShadowRef.current) {
                strapShadowRef.current.setAttribute("d", dShadow);
                strapShadowRef.current.setAttribute("stroke-width", (edgeW + 2).toFixed(1));
            }
            if (strapEdgeRef.current) {
                strapEdgeRef.current.setAttribute("d", d);
                strapEdgeRef.current.setAttribute("stroke-width", edgeW.toFixed(1));
            }
            if (strapPathRef.current) {
                strapPathRef.current.setAttribute("d", d);
                strapPathRef.current.setAttribute("stroke-width", strokeW.toFixed(1));
            }
            if (strapHighlightRef.current) {
                strapHighlightRef.current.setAttribute("d", d);
            }
            if (claspRef.current) {
                claspRef.current.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) rotate(${ang.toFixed(2)}deg)`;
            }
            if (cardMoveRef.current) {
                cardMoveRef.current.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) rotate(${ang.toFixed(2)}deg)`;
            }
        };

        renderStrap(0, 0, 0);
        if (reduced) return;

        const tick = () => {
            const p = physRef.current;
            p.t += 0.016;

            if (!p.dragging) {
                const k = 0.088;
                const damping = 0.85;
                p.vx += -p.x * k;
                p.vy += -p.y * k;
                p.vx *= damping;
                p.vy *= damping;
                p.x += p.vx;
                p.y += p.vy;

                const idleSway = Math.sin(p.t * 1.05) * 1.0;
                const targetAngle = -p.x * 0.14 + idleSway;
                p.va += (targetAngle - p.angle) * 0.11 - p.vx * 0.08;
                p.va *= 0.84;
                p.angle += p.va;

                if (
                    Math.abs(p.x) < 0.02 &&
                    Math.abs(p.y) < 0.02 &&
                    Math.abs(p.vx) < 0.02 &&
                    Math.abs(p.vy) < 0.02
                ) {
                    p.x = 0;
                    p.y = 0;
                }
            }

            renderStrap(p.x, p.y, p.angle);
            raf = requestAnimationFrame(tick);
        };

        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, []);

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        if ((e.target as HTMLElement).closest("a")) return;
        const p = physRef.current;
        p.dragging = true;
        p.startClientX = e.clientX;
        p.startClientY = e.clientY;
        p.lastClientX = e.clientX;
        p.movedDist = 0;
        p.vx = 0;
        p.vy = 0;
        e.currentTarget.setPointerCapture(e.pointerId);
        if (tiltRef.current) {
            tiltRef.current.style.transform = "rotateX(0deg) rotateY(0deg)";
        }
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        const p = physRef.current;
        if (p.dragging) {
            const rawDx = e.clientX - p.startClientX;
            const rawDy = e.clientY - p.startClientY;
            p.movedDist = Math.max(p.movedDist, Math.hypot(rawDx, rawDy));

            const rubber = (val: number, max: number) =>
                (Math.sign(val) * max * Math.abs(val)) / (Math.abs(val) + max * 0.85);

            p.x = rubber(rawDx, MAX_PULL_X);
            p.y = rawDy >= 0 ? rubber(rawDy, MAX_PULL_Y) : rubber(rawDy, 34);
            const dxStep = e.clientX - p.lastClientX;
            p.lastClientX = e.clientX;
            p.angle = Math.max(-24, Math.min(24, -p.x * 0.16 - dxStep * 0.35));
            return;
        }

        if (e.pointerType !== "mouse") return;
        const el = tiltRef.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        const rx = (0.5 - py) * 13;
        const ry = (px - 0.5) * 15;

        el.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
        const hx = `${(px * 100).toFixed(1)}%`;
        const hy = `${(py * 100).toFixed(1)}%`;
        if (sheenFrontRef.current) {
            sheenFrontRef.current.style.setProperty("--hx", hx);
            sheenFrontRef.current.style.setProperty("--hy", hy);
        }
        if (sheenBackRef.current) {
            sheenBackRef.current.style.setProperty("--hx", hx);
            sheenBackRef.current.style.setProperty("--hy", hy);
        }
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
        const p = physRef.current;
        if (!p.dragging) return;
        p.dragging = false;
        try {
            e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
            // ignore
        }
        if (p.movedDist < 7) {
            toggleFlipped();
        }
    };

    const handlePointerLeave = () => {
        setHovered(false);
        if (!physRef.current.dragging && tiltRef.current) {
            tiltRef.current.style.transform = "rotateX(0deg) rotateY(0deg)";
        }
    };

    // Match 90-degree crossing of 740ms cubic-bezier(0.22, 1, 0.36, 1)
    const swapTransition = "opacity 0ms linear 195ms, visibility 0ms linear 195ms";

    return (
        <div className="id-stage-perspective relative z-30 mx-auto flex h-[442px] w-full max-w-[322px] flex-col items-center justify-start overflow-visible sm:h-[466px] lg:h-[clamp(396px,53.5svh,480px)] lg:max-w-[312px]">
            {/* CNC Rail Mount + Multi-Layer Woven Jacquard Elastic Lanyard */}
            <svg
                viewBox="0 0 320 260"
                className="pointer-events-none absolute left-1/2 top-0 z-20 h-[260px] w-[320px] -translate-x-1/2 overflow-visible"
                aria-hidden="true"
            >
                <defs>
                    <linearGradient id="id-mount-rail" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={isLight ? "#f4f4f5" : "#52525b"} />
                        <stop offset="50%" stopColor={isLight ? "#a1a1aa" : "#27272a"} />
                        <stop offset="100%" stopColor={isLight ? "#52525b" : "#09090b"} />
                    </linearGradient>
                </defs>

                {/* Soft floating shadow beneath strap */}
                <path
                    ref={strapShadowRef}
                    d={`M 161.5 9 Q 161.5 24 161.5 ${REST_STRAP_LEN + 3}`}
                    fill="none"
                    stroke="rgba(0,0,0,0.45)"
                    strokeOpacity={isLight ? 0.16 : 0.45}
                    strokeWidth="26"
                    strokeLinecap="butt"
                />

                {/* Woven selvedge outer piping */}
                <path
                    ref={strapEdgeRef}
                    d={`M 160 6 Q 160 22 160 ${REST_STRAP_LEN}`}
                    fill="none"
                    style={{
                        stroke: isLight
                            ? "rgba(17,17,19,0.28)"
                            : "color-mix(in srgb, var(--accent) 32%, rgba(255,255,255,0.16))",
                    }}
                    strokeWidth="24.4"
                    strokeLinecap="butt"
                />

                {/* Primary satin woven ribbon core */}
                <path
                    ref={strapPathRef}
                    d={`M 160 6 Q 160 22 160 ${REST_STRAP_LEN}`}
                    fill="none"
                    style={{ stroke: isLight ? "#18181b" : "var(--bg-secondary)" }}
                    strokeWidth="22"
                    strokeLinecap="butt"
                />

                {/* Center jacquard accent stitch */}
                <path
                    ref={strapHighlightRef}
                    d={`M 160 6 Q 160 22 160 ${REST_STRAP_LEN}`}
                    fill="none"
                    style={{ stroke: isLight ? "rgba(255,255,255,0.52)" : "var(--accent)" }}
                    strokeOpacity={isLight ? 0.65 : 0.5}
                    strokeWidth="1.2"
                    strokeDasharray="3.5 3.5"
                />

                {/* Machined anodized ceiling anchor plate with dual hex screws */}
                <rect
                    x="133"
                    y="0"
                    width="54"
                    height="9"
                    rx="3.5"
                    fill="url(#id-mount-rail)"
                    stroke={isLight ? "rgba(17,17,19,0.28)" : "rgba(255,255,255,0.18)"}
                    strokeWidth="0.7"
                />
                <circle cx="141" cy="4.5" r="1.6" fill={isLight ? "#27272a" : "#d4d4d8"} fillOpacity="0.7" />
                <circle cx="179" cy="4.5" r="1.6" fill={isLight ? "#27272a" : "#d4d4d8"} fillOpacity="0.7" />
                <rect
                    x="148"
                    y="7"
                    width="24"
                    height="3.2"
                    rx="1.4"
                    fill={isLight ? "#3f3f46" : "#a1a1aa"}
                />
            </svg>

            {/* CNC Brushed-Palladium Swivel Clasp & Carabiner Ring */}
            <div
                ref={claspRef}
                aria-hidden="true"
                className="pointer-events-none relative z-30 flex flex-col items-center"
                style={{
                    marginTop: `${REST_STRAP_LEN - 5}px`,
                    transformOrigin: "50% 0%",
                    willChange: "transform",
                }}
            >
                {/* Crimp collar */}
                <div
                    className="flex h-[8px] w-[28px] items-center justify-between rounded-[3px] px-1"
                    style={{
                        background:
                            "linear-gradient(180deg, #f8fafc 0%, #94a3b8 46%, #334155 100%)",
                        boxShadow: "0 2px 6px rgba(0,0,0,0.48), inset 0 1px 0 rgba(255,255,255,0.7)",
                    }}
                >
                    <span className="h-[2px] w-[2px] rounded-full bg-slate-900/60" />
                    <span className="h-[2px] w-[2px] rounded-full bg-slate-900/60" />
                </div>
                {/* Swivel stem */}
                <div
                    className="h-[5px] w-[8px] rounded-b-[2px]"
                    style={{
                        background: "linear-gradient(90deg, #64748b 0%, #f1f5f9 50%, #475569 100%)",
                    }}
                />
                {/* Machined oval clasp ring entering slot */}
                <div
                    className="-mb-[12px] h-[15px] w-[14px] rounded-full border-[2.5px]"
                    style={{
                        borderColor: isLight ? "#52525b" : "#e2e8f0",
                        boxShadow: "0 2px 5px rgba(0,0,0,0.48)",
                    }}
                />
            </div>

            {/* Spring-Moved Card Anchor */}
            <div
                ref={cardMoveRef}
                className="relative z-20 w-full flex-1"
                style={{
                    transformOrigin: "50% -14px",
                    willChange: "transform",
                }}
            >
                {/* 3D Mouse Tilt + Drag/Flip Interactive Surface */}
                <div
                    ref={tiltRef}
                    role="button"
                    tabIndex={0}
                    aria-label={
                        flipped
                            ? "Developer ID Card backside — MD JAHIRUL ISLAM REDOY. Click to flip, drag to stretch lanyard"
                            : "Developer ID Card front — MD JAHIRUL ISLAM REDOY. Click to flip, drag to stretch lanyard"
                    }
                    aria-pressed={flipped}
                    onPointerDown={handlePointerDown}
                    onPointerEnter={() => setHovered(true)}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    onPointerLeave={handlePointerLeave}
                    onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            toggleFlipped();
                        }
                    }}
                    className={`relative h-full w-full select-none outline-none touch-none transition-transform duration-300 ease-out focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-4 focus-visible:ring-offset-[var(--bg-primary)] ${
                        hovered ? "cursor-grab active:cursor-grabbing" : "cursor-grab"
                    }`}
                    style={{
                        transformStyle: "preserve-3d",
                        WebkitTransformStyle: "preserve-3d",
                        borderRadius: "24px",
                    }}
                >
                    <div
                        className="id-flipper"
                        style={{
                            transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
                        }}
                    >
                        {/* =================================================
                            FRONT — MACHINED STUDIO ENGINEER PASS
                            ================================================= */}
                        <div
                            className="id-face id-face-front flex flex-col overflow-hidden rounded-[24px] border"
                            style={{
                                opacity: flipped ? 0 : 1,
                                visibility: flipped ? "hidden" : "visible",
                                pointerEvents: flipped ? "none" : "auto",
                                transition: swapTransition,
                                borderColor: "color-mix(in srgb, var(--accent) 26%, var(--border-hover))",
                                backgroundColor: "var(--bg-card-solid)",
                                backgroundImage: "var(--surface-elevated)",
                                boxShadow: isLight
                                    ? "0 28px 60px -20px rgba(17,17,19,0.22), 0 1px 0 rgba(255,255,255,1) inset, 0 -1px 0 rgba(17,17,19,0.06) inset"
                                    : "0 32px 72px -20px rgba(0,0,0,0.92), 0 1px 0 rgba(255,255,255,0.12) inset, 0 -1px 0 rgba(0,0,0,0.6) inset",
                            }}
                        >
                            {/* True visible brushed anodized metal texture layer */}
                            <div
                                aria-hidden="true"
                                className="id-brushed-metal pointer-events-none absolute inset-0 z-0 rounded-[24px]"
                            />

                            {/* Chamfered double-hairline inner machined rim */}
                            <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-[5px] z-20 rounded-[19px] border"
                                style={{
                                    borderColor: isLight
                                        ? "rgba(17,17,19,0.08)"
                                        : "rgba(255,255,255,0.08)",
                                }}
                            />

                            {/* Interactive specular foil sheen */}
                            <div
                                ref={sheenFrontRef}
                                aria-hidden="true"
                                className="id-holo-sheen pointer-events-none absolute inset-0 z-30 rounded-[24px] transition-opacity duration-300"
                                style={{ opacity: hovered && !flipped ? 0.95 : 0.28 }}
                            />

                            {/* Top oval slot + monogram brand header */}
                            <div className="relative z-10 flex flex-col items-center px-4 pb-2 pt-2.5">
                                <span
                                    aria-hidden="true"
                                    className="mb-2.5 h-[8px] w-[46px] rounded-full border"
                                    style={{
                                        backgroundColor: "var(--bg-primary)",
                                        borderColor: isLight
                                            ? "rgba(17,17,19,0.22)"
                                            : "rgba(255,255,255,0.22)",
                                        boxShadow:
                                            "inset 0 2px 5px rgba(0,0,0,0.55), 0 1px 0 rgba(255,255,255,0.16)",
                                    }}
                                />

                                <div className="flex w-full items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <Image
                                            src={siteConfig.brand.logoDark || "/whiteLogo.png"}
                                            alt=""
                                            width={16}
                                            height={16}
                                            draggable={false}
                                            className={`h-[15px] w-[15px] object-contain opacity-90 ${
                                                isLight ? "brightness-0" : ""
                                            }`}
                                        />
                                        <span className="font-mono-code text-[8.5px] font-bold uppercase tracking-[0.2em] text-[var(--text-secondary)]">
                                            {frontHeader}
                                        </span>
                                    </div>
                                    <span
                                        className="inline-flex items-center gap-1.5 rounded-full border px-2 py-[2px] font-mono-code text-[7.5px] font-bold uppercase tracking-[0.14em]"
                                        style={{
                                            color: emerald,
                                            borderColor: `${emerald}55`,
                                            backgroundColor: `${emerald}14`,
                                        }}
                                    >
                                        <span
                                            className="h-1.5 w-1.5 rounded-full"
                                            style={{
                                                backgroundColor: emerald,
                                                boxShadow: isLight ? "none" : `0 0 6px ${emerald}`,
                                            }}
                                        />
                                        {statusBadge}
                                    </span>
                                </div>
                            </div>

                            {/* Studio Portrait Window — clean, unobstructed, framed like optics */}
                            <div
                                className="relative z-10 mx-3.5 min-h-0 flex-1 overflow-hidden rounded-[15px] border"
                                style={{
                                    borderColor: isLight
                                        ? "rgba(17,17,19,0.12)"
                                        : "color-mix(in srgb, var(--accent) 18%, rgba(255,255,255,0.1))",
                                    background: isLight
                                        ? "radial-gradient(circle at 50% 34%, color-mix(in srgb, var(--accent) 11%, #ffffff) 0%, var(--bg-secondary) 88%)"
                                        : "radial-gradient(circle at 50% 32%, color-mix(in srgb, var(--accent) 24%, var(--bg-secondary)) 0%, var(--bg-primary) 92%)",
                                }}
                            >
                                {/* Subtle fine engineering micro-grid behind portrait */}
                                <div
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-0 opacity-[0.26]"
                                    style={{
                                        backgroundImage: isLight
                                            ? "radial-gradient(rgba(17,17,19,0.16) 0.7px, transparent 0.7px)"
                                            : "radial-gradient(rgba(255,255,255,0.18) 0.7px, transparent 0.7px)",
                                        backgroundSize: "14px 14px",
                                    }}
                                />

                                {/* Optical studio aperture ring */}
                                <span
                                    aria-hidden="true"
                                    className="pointer-events-none absolute left-1/2 top-[43%] h-[182px] w-[182px] -translate-x-1/2 -translate-y-1/2 rounded-full border"
                                    style={{
                                        borderColor: "color-mix(in srgb, var(--accent) 22%, transparent)",
                                    }}
                                />
                                <span
                                    aria-hidden="true"
                                    className="pointer-events-none absolute left-1/2 top-[43%] h-[220px] w-[220px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed"
                                    style={{
                                        borderColor: isLight
                                            ? "rgba(17,17,19,0.1)"
                                            : "rgba(255,255,255,0.08)",
                                    }}
                                />

                                {/* Four precision corner viewfinder ticks */}
                                <span aria-hidden="true" className="pointer-events-none absolute left-2 top-2 h-2.5 w-2.5 border-l border-t" style={{ borderColor: "color-mix(in srgb, var(--accent) 55%, transparent)" }} />
                                <span aria-hidden="true" className="pointer-events-none absolute right-2 top-2 h-2.5 w-2.5 border-r border-t" style={{ borderColor: "color-mix(in srgb, var(--accent) 55%, transparent)" }} />
                                <span aria-hidden="true" className="pointer-events-none absolute bottom-2 left-2 h-2.5 w-2.5 border-b border-l" style={{ borderColor: "color-mix(in srgb, var(--accent) 55%, transparent)" }} />
                                <span aria-hidden="true" className="pointer-events-none absolute bottom-2 right-2 h-2.5 w-2.5 border-b border-r" style={{ borderColor: "color-mix(in srgb, var(--accent) 55%, transparent)" }} />

                                {/* Portrait Cutout (clean, zero clutter overlay on suit!) */}
                                <Image
                                    src={siteConfig.profile.idCardPortrait || "/about-redoy-dualtone-v4.png"}
                                    alt={`${siteConfig.brand.fullName} — Engineer ID photo`}
                                    fill
                                    priority
                                    draggable={false}
                                    sizes="(max-width: 1024px) 290px, 300px"
                                    className="pointer-events-none object-contain object-bottom px-2 pt-3"
                                />

                                {/* Soft studio bottom vignette */}
                                <span
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-x-0 bottom-0 h-8"
                                    style={{
                                        background: "linear-gradient(to top, var(--bg-primary) 0%, transparent 100%)",
                                        opacity: isLight ? 0.22 : 0.62,
                                    }}
                                />

                                {/* Brushed Palladium-Silver EMV Smart Chip (harmonizes with all themes!) */}
                                <svg
                                    viewBox="0 0 36 26"
                                    className="absolute left-3 top-3 h-[21px] w-[29px] rounded-[4px] shadow-md"
                                    aria-hidden="true"
                                >
                                    <defs>
                                        <linearGradient id="id-emv-palladium" x1="0" y1="0" x2="1" y2="1">
                                            <stop offset="0%" stopColor="#f8fafc" />
                                            <stop offset="38%" stopColor="#cbd5e1" />
                                            <stop offset="62%" stopColor="#94a3b8" />
                                            <stop offset="100%" stopColor="#e2e8f0" />
                                        </linearGradient>
                                    </defs>
                                    <rect
                                        x="0"
                                        y="0"
                                        width="36"
                                        height="26"
                                        rx="4"
                                        fill="url(#id-emv-palladium)"
                                        stroke="rgba(15,23,42,0.28)"
                                        strokeWidth="0.8"
                                    />
                                    <path
                                        d="M0 9H12M24 9H36M0 17H12M24 17H36M12 0V26M24 0V26M12 13H24"
                                        stroke="#334155"
                                        strokeOpacity="0.48"
                                        strokeWidth="1.15"
                                        fill="none"
                                    />
                                    <rect
                                        x="13"
                                        y="8"
                                        width="10"
                                        height="10"
                                        rx="2"
                                        fill="none"
                                        stroke="#334155"
                                        strokeOpacity="0.34"
                                        strokeWidth="0.9"
                                    />
                                </svg>

                                {/* Subtle Contactless NFC Wave + Serial Mark top-right */}
                                <div className="pointer-events-none absolute right-3 top-3 flex items-center gap-1.5 opacity-60">
                                    <svg
                                        viewBox="0 0 18 18"
                                        className="h-[13px] w-[13px]"
                                        fill="none"
                                        aria-hidden="true"
                                        style={{ stroke: "var(--text-primary)" }}
                                        strokeWidth="1.5"
                                        strokeLinecap="round"
                                    >
                                        <path d="M5 13a6 6 0 0 1 0-8" strokeOpacity="0.55" />
                                        <path d="M8.5 14.5a9.5 9.5 0 0 1 0-11" strokeOpacity="0.75" />
                                        <path d="M12 16a13 13 0 0 1 0-14" />
                                    </svg>
                                </div>
                            </div>

                            {/* Identity & Machined Barcode Rail */}
                            <div className="relative z-10 flex flex-col gap-2 px-4 pb-3 pt-2.5">
                                <div className="flex flex-col gap-0.5">
                                    <div className="flex items-baseline justify-between gap-2">
                                        <p className="whitespace-nowrap font-heading text-[13px] font-extrabold uppercase leading-tight tracking-[0.02em] text-[var(--text-primary)] sm:text-[13.5px]">
                                            {siteConfig.brand.fullName}
                                        </p>
                                    </div>
                                    <div className="flex items-center justify-between gap-2">
                                        <p className="font-mono-code text-[9px] font-semibold uppercase tracking-[0.14em] text-accent">
                                            {roleLabel}
                                        </p>
                                        <span className="shrink-0 font-mono-code text-[8.5px] font-medium tabular-nums text-[var(--text-muted)]">
                                            {dhakaTime}
                                        </span>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between gap-2 border-t border-[var(--border-color)] pt-2">
                                    <svg
                                        viewBox="0 0 92 17"
                                        className="h-[15px] w-[82px] shrink-0 opacity-75"
                                        aria-hidden="true"
                                    >
                                        {BARCODE_BARS.map((bar, idx) => (
                                            <rect
                                                key={idx}
                                                x={bar.x}
                                                y={0}
                                                width={bar.w}
                                                height={17}
                                                rx={0.35}
                                                fill={isLight ? "#111113" : "#f4f4f5"}
                                            />
                                        ))}
                                    </svg>
                                    <div className="flex items-center gap-2">
                                        <div className="text-right font-mono-code text-[7.5px] leading-tight text-[var(--text-muted)]">
                                            <p className="font-bold tracking-[0.1em] text-[var(--text-secondary)]">
                                                {frontSerial}
                                            </p>
                                            <p>{frontLocation}</p>
                                        </div>
                                        <span
                                            className="inline-flex h-[22px] items-center rounded-full border px-2 font-mono-code text-[7.5px] font-bold uppercase tracking-[0.1em] text-[var(--text-primary)]"
                                            style={{
                                                borderColor: "color-mix(in srgb, var(--accent) 34%, var(--border-hover))",
                                                backgroundColor: "var(--accent-soft)",
                                            }}
                                        >
                                            Flip ↻
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* =================================================
                            BACK — COLLECTOR OBSIDIAN METAL CREDENTIAL
                            (Full Name Prominently Engraved + Signature Strip)
                            ================================================= */}
                        <div
                            className="id-face id-face-back flex flex-col justify-between overflow-hidden rounded-[24px] border"
                            style={{
                                opacity: flipped ? 1 : 0,
                                visibility: flipped ? "visible" : "hidden",
                                pointerEvents: flipped ? "auto" : "none",
                                transition: swapTransition,
                                borderColor: "color-mix(in srgb, var(--accent) 38%, rgba(255,255,255,0.16))",
                                backgroundColor: isLight ? "#101013" : "var(--bg-card-solid)",
                                backgroundImage: isLight
                                    ? "radial-gradient(circle at 86% 14%, color-mix(in srgb, var(--accent) 28%, transparent) 0%, transparent 52%), radial-gradient(circle at 12% 88%, rgba(255,255,255,0.05) 0%, transparent 46%), linear-gradient(155deg, #1b1b20 0%, #101013 56%, #070709 100%)"
                                    : "radial-gradient(circle at 86% 14%, color-mix(in srgb, var(--accent) 24%, transparent) 0%, transparent 50%), radial-gradient(circle at 14% 86%, color-mix(in srgb, var(--accent) 12%, transparent) 0%, transparent 46%), linear-gradient(155deg, rgba(255,255,255,0.045) 0%, rgba(0,0,0,0.4) 100%)",
                                boxShadow:
                                    "0 32px 72px -20px rgba(0,0,0,0.92), 0 1px 0 rgba(255,255,255,0.14) inset, 0 -1px 0 rgba(0,0,0,0.65) inset",
                            }}
                        >
                            {/* True brushed anodized metal texture */}
                            <div
                                aria-hidden="true"
                                className="id-brushed-metal pointer-events-none absolute inset-0 z-0 rounded-[24px]"
                            />

                            {/* Precision inner chamfered hairline bezel */}
                            <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-[5px] z-20 rounded-[19px] border border-white/[0.09]"
                            />

                            {/* Architectural Guilloché Orbital Rosette Engraving */}
                            <svg
                                viewBox="0 0 310 460"
                                className="pointer-events-none absolute inset-0 z-0 h-full w-full opacity-[0.15]"
                                aria-hidden="true"
                            >
                                {[46, 72, 98, 126, 156, 188, 222].map((rad) => (
                                    <ellipse
                                        key={rad}
                                        cx="255"
                                        cy="272"
                                        rx={rad}
                                        ry={rad * 0.72}
                                        fill="none"
                                        style={{ stroke: isLight ? "#f4f4f5" : "var(--accent)" }}
                                        strokeWidth="0.75"
                                    />
                                ))}
                                <circle
                                    cx="255"
                                    cy="272"
                                    r="142"
                                    fill="none"
                                    stroke="rgba(255,255,255,0.45)"
                                    strokeWidth="0.6"
                                    strokeDasharray="2 5"
                                />
                            </svg>

                            {/* Interactive foil sheen on back */}
                            <div
                                ref={sheenBackRef}
                                aria-hidden="true"
                                className="id-holo-sheen pointer-events-none absolute inset-0 z-30 rounded-[24px] transition-opacity duration-300"
                                style={{ opacity: hovered && flipped ? 0.78 : 0.24 }}
                            />

                            {/* Top slot + Slim Satin Magnetic Stripe */}
                            <div className="relative z-10 flex flex-col items-center pt-2.5">
                                <span
                                    aria-hidden="true"
                                    className="mb-2 h-[8px] w-[46px] rounded-full border border-white/25 bg-[#020305]"
                                    style={{
                                        boxShadow:
                                            "inset 0 2px 5px rgba(0,0,0,0.8), 0 1px 0 rgba(255,255,255,0.1)",
                                    }}
                                />
                                <div
                                    aria-hidden="true"
                                    className="flex h-[24px] w-full items-center justify-center border-y border-white/10 px-4"
                                    style={{
                                        background:
                                            "linear-gradient(90deg, #020203 0%, #1d1f26 42%, #0d0e12 68%, #010102 100%)",
                                    }}
                                >
                                    <span className="truncate font-mono-code text-[6.5px] uppercase tracking-[0.28em] text-white/30">
                                        {backStripeText}
                                    </span>
                                </div>
                            </div>

                            {/* Structured Back Credential Body */}
                            <div className="relative z-10 flex flex-1 flex-col justify-between gap-2 px-4 py-2.5 text-zinc-100">
                                {/* Full Name Lockup + Front Flip Cue */}
                                <div className="flex flex-col gap-1">
                                    <div className="flex items-center justify-between gap-2">
                                        <p
                                            className="font-mono-code text-[7.5px] font-bold uppercase tracking-[0.2em]"
                                            style={{ color: isLight ? "#d4d4d8" : "var(--accent)" }}
                                        >
                                            {cardholderLabel}
                                        </p>
                                        <span className="rounded-full border border-white/20 bg-white/[0.06] px-2 py-[2px] font-mono-code text-[7px] font-bold uppercase tracking-[0.12em] text-zinc-200">
                                            Front ↺
                                        </span>
                                    </div>
                                    <p
                                        className="whitespace-nowrap font-heading text-[13.5px] font-extrabold uppercase leading-tight tracking-[0.02em] text-white sm:text-[14px]"
                                        style={{
                                            textShadow: "0 1px 14px rgba(255,255,255,0.16)",
                                        }}
                                    >
                                        {siteConfig.brand.fullName}
                                    </p>
                                    <p className="font-mono-code text-[8px] font-medium uppercase tracking-[0.16em] text-zinc-400">
                                        {backSubtitle}
                                    </p>
                                </div>

                                {/* Authorized Signature Strip + Security Code */}
                                <div className="flex items-center gap-2">
                                    <div className="id-signature-hatch relative flex h-[28px] flex-1 items-center overflow-hidden rounded-[6px] border border-white/15 px-2.5">
                                        {signatureUrl ? (
                                            /* eslint-disable-next-line @next/next/no-img-element */
                                            <img
                                                src={signatureUrl}
                                                alt="Authorized signature"
                                                draggable={false}
                                                className="h-[24px] max-w-[162px] object-contain object-left opacity-95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]"
                                            />
                                        ) : (
                                            <svg
                                                viewBox="0 0 186 30"
                                                className="h-[24px] w-[148px]"
                                                fill="none"
                                                aria-hidden="true"
                                            >
                                                {/* Confident slanted fountain-pen signature ("Redoy") + underline swoosh */}
                                                <path
                                                    d="M7 22 L13 7 C18 6, 22 9, 17 14 C21 15, 23 19, 27 19 C30 19, 34 12, 36 12 C38 12, 35 19, 39 19 C43 19, 49 11, 52 11 C53 11, 50 18, 53 18 C57 18, 63 8, 66 7 C64 13, 62 19, 65 19 C69 19, 73 14, 76 14 C79 14, 76 19, 80 19 C84 19, 90 13, 93 13 C95 13, 94 20, 91 25 C89 27, 94 24, 102 18 C110 12, 121 9, 134 9"
                                                    stroke="rgba(255,255,255,0.9)"
                                                    strokeWidth="1.35"
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                />
                                                <path
                                                    d="M14 25 C46 21, 98 18, 166 15"
                                                    stroke="rgba(255,255,255,0.48)"
                                                    strokeWidth="0.9"
                                                    strokeLinecap="round"
                                                />
                                            </svg>
                                        )}
                                        <span className="ml-auto font-mono-code text-[6px] uppercase tracking-[0.16em] text-white/40">
                                            Sign
                                        </span>
                                    </div>
                                    <div className="flex h-[28px] shrink-0 flex-col items-center justify-center rounded-[6px] border border-white/20 bg-white/10 px-2 font-mono-code">
                                        <span className="text-[5.5px] uppercase tracking-[0.14em] text-zinc-400">
                                            Sec
                                        </span>
                                        <span className="text-[9.5px] font-bold leading-none tabular-nums text-white">
                                            {secCode}
                                        </span>
                                    </div>
                                </div>

                                {/* Engraved Key Credentials Ledger */}
                                <div className="grid grid-cols-3 divide-x divide-white/12 border-y border-white/12 py-1.5 font-mono-code">
                                    <div className="pr-2">
                                        <p className="text-[6.5px] uppercase tracking-[0.14em] text-zinc-400">
                                            Degree
                                        </p>
                                        <p className="mt-0.5 text-[10px] font-bold text-white">
                                            {degreeLabel}
                                        </p>
                                    </div>
                                    <div className="px-2">
                                        <p className="text-[6.5px] uppercase tracking-[0.14em] text-zinc-400">
                                            CGPA
                                        </p>
                                        <p
                                            className="mt-0.5 whitespace-nowrap text-[10px] font-bold tabular-nums"
                                            style={{ color: isLight ? "#f4f4f5" : "var(--accent)" }}
                                        >
                                            {cgpaDisplay}
                                        </p>
                                    </div>
                                    <div className="pl-2">
                                        <p className="text-[6.5px] uppercase tracking-[0.14em] text-zinc-400">
                                            Zone
                                        </p>
                                        <p className="mt-0.5 text-[10px] font-bold text-emerald-400">
                                            {timezoneLabel}
                                        </p>
                                    </div>
                                </div>

                                {/* Balanced 3x2 Core Stack Keycap Grid */}
                                <div>
                                    <p className="mb-1.5 font-mono-code text-[7px] font-bold uppercase tracking-[0.2em] text-zinc-400">
                                        Authorized Stack
                                    </p>
                                    <div className="grid grid-cols-3 gap-1.5">
                                        {backStack.map((tech) => (
                                            <span
                                                key={tech}
                                                className="truncate rounded-[6px] border border-white/12 bg-white/[0.05] px-1.5 py-1 text-center font-mono-code text-[8px] font-semibold text-zinc-100"
                                            >
                                                {tech}
                                            </span>
                                        ))}
                                    </div>
                                </div>

                                {/* Recessed QR Plate + Direct Links Dock */}
                                <div className="flex items-center gap-3 rounded-[12px] border border-white/14 bg-black/40 p-2">
                                    {qrLinkUrl ? (
                                        <a
                                            href={qrLinkUrl}
                                            target="_blank"
                                            rel="noreferrer"
                                            title="Open QR destination"
                                            className="relative shrink-0 overflow-hidden rounded-[7px] bg-white p-[4px] shadow-inner transition-transform hover:scale-105"
                                        >
                                            {qrImageUrl ? (
                                                /* eslint-disable-next-line @next/next/no-img-element */
                                                <img
                                                    src={qrImageUrl}
                                                    alt="Credential QR code"
                                                    draggable={false}
                                                    className="h-[46px] w-[46px] rounded-[4px] object-contain"
                                                />
                                            ) : (
                                                <svg viewBox="0 0 20 20" className="h-[46px] w-[46px]" aria-hidden="true">
                                                    {QR_GRID.map((row, y) =>
                                                        row.split("").map((cell, x) =>
                                                            cell === "1" ? (
                                                                <rect key={`${x}-${y}`} x={x} y={y} width={0.95} height={0.95} rx={0.14} fill="#09090b" />
                                                            ) : null
                                                        )
                                                    )}
                                                </svg>
                                            )}
                                        </a>
                                    ) : (
                                        <div className="relative shrink-0 overflow-hidden rounded-[7px] bg-white p-[4px] shadow-inner">
                                            {qrImageUrl ? (
                                                /* eslint-disable-next-line @next/next/no-img-element */
                                                <img
                                                    src={qrImageUrl}
                                                    alt="Credential QR code"
                                                    draggable={false}
                                                    className="h-[46px] w-[46px] rounded-[4px] object-contain"
                                                />
                                            ) : (
                                                <svg viewBox="0 0 20 20" className="h-[46px] w-[46px]" aria-hidden="true">
                                                    {QR_GRID.map((row, y) =>
                                                        row.split("").map((cell, x) =>
                                                            cell === "1" ? (
                                                                <rect key={`${x}-${y}`} x={x} y={y} width={0.95} height={0.95} rx={0.14} fill="#09090b" />
                                                            ) : null
                                                        )
                                                    )}
                                                </svg>
                                            )}
                                        </div>
                                    )}

                                    <div className="flex min-w-0 flex-1 flex-col gap-1.5 font-mono-code">
                                        <p
                                            className="text-[7px] font-bold uppercase tracking-[0.18em]"
                                            style={{ color: isLight ? "#d4d4d8" : "var(--accent)" }}
                                        >
                                            Direct Access
                                        </p>
                                        <div className="flex flex-wrap gap-1.5">
                                            {github && (
                                                <a
                                                    href={github.url}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="rounded-full border border-white/25 bg-white/10 px-2.5 py-[2px] text-[8.5px] font-bold text-white transition-colors hover:border-white hover:bg-white/20"
                                                >
                                                    GitHub ↗
                                                </a>
                                            )}
                                            {linkedin && (
                                                <a
                                                    href={linkedin.url}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="rounded-full border border-white/20 bg-white/[0.06] px-2.5 py-[2px] text-[8.5px] font-bold text-zinc-100 transition-colors hover:border-white hover:bg-white/15"
                                                >
                                                    LinkedIn ↗
                                                </a>
                                            )}
                                        </div>
                                        <a
                                            href={`mailto:${aboutData.email}`}
                                            className="truncate text-[8px] text-zinc-300 transition-colors hover:text-white"
                                        >
                                            {aboutData.email}
                                        </a>
                                    </div>
                                </div>

                                {/* Colophon Footer + Holographic Mini Brand Seal */}
                                <div className="flex items-center justify-between gap-2 pt-0.5 font-mono-code text-[6.8px] uppercase tracking-[0.14em] text-zinc-400">
                                    <span>{footerMotto}</span>
                                    <div className="flex items-center gap-1.5">
                                        <span className="font-bold text-zinc-200">
                                            {backSerial}
                                        </span>
                                        <span
                                            aria-hidden="true"
                                            className="id-holo-foil flex h-[16px] w-[16px] items-center justify-center rounded-full border border-white/30"
                                        >
                                            <Image
                                                src="/whiteLogo.png"
                                                alt=""
                                                width={10}
                                                height={10}
                                                draggable={false}
                                                className="h-[10px] w-[10px] object-contain opacity-95 drop-shadow"
                                            />
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default DeveloperIDCard;
