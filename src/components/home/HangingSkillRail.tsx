"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Skill } from "@/types/skill.types";
import { iconPaths } from "../shared/SkillIconSVG";

interface HangingSkillRailProps {
    label: string;
    category: Skill["category"];
    skills: Skill[];
    indexOffset: number;
    slideDirection?: "left" | "right";
    railOrder?: number;
    avg: number;
    activeSkillName: string;
    dimmed: boolean;
    isLight: boolean;
    onSelectSkill: (skill: Skill) => void;
}

const CARD_W = 102;
const CARD_H = 100;
const RAIL_PAD_X = 14;
const COMFORT_GAP = 12;
const MIN_STEP = 38;
const BARCODE_BARS = [2, 1, 1, 2, 1, 2, 1, 1, 1, 2, 1, 1, 2, 1, 2, 1];

function clamp(v: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, v));
}

function resolveIconColor(skill: Skill, isLight: boolean): string {
    const upper = skill.color.toUpperCase();
    if (upper === "#FFFFFF" || upper === "#FFF") {
        return "var(--text-primary)";
    }
    if (isLight && upper === "#F7DF1E") return "#CA8A04";
    return skill.color;
}

/**
 * Concept 03 · Studio Rail & Security Access Passes with Wardrobe Closet Auto-Angling.
 * - Few skills on rail: straight-on (rotateY 0deg) with generous breathing room.
 * - Extra skills added: automatically compress & angle sideways in 3D like shirts on a closet rod!
 * - Hover / tap / drag: active pass rotates flat forward, neighboring passes part left/right,
 *   and elastic jelly-pendulum sway ripples through adjacent hangers.
 */
export default function HangingSkillRail({
    label,
    skills,
    indexOffset,
    slideDirection = "left",
    railOrder = 0,
    avg,
    activeSkillName,
    dimmed,
    isLight,
    onSelectSkill,
}: HangingSkillRailProps) {
    const trackRef = useRef<HTMLDivElement>(null);
    const [railWidth, setRailWidth] = useState(560);
    const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
    const [dragState, setDragState] = useState<{
        idx: number;
        dx: number;
        dy: number;
    } | null>(null);
    const [swayImpulse, setSwayImpulse] = useState<{
        idx: number;
        deg: number;
    } | null>(null);

    const dragRef = useRef<{
        idx: number;
        pointerId: number;
        startX: number;
        startY: number;
        moved: boolean;
    } | null>(null);
    const swayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        const el = trackRef.current;
        if (!el) return;
        const measure = () => {
            const w = el.clientWidth;
            if (w > 0) setRailWidth(w);
        };
        measure();
        const ro =
            typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
        ro?.observe(el);
        window.addEventListener("resize", measure);
        return () => {
            ro?.disconnect();
            window.removeEventListener("resize", measure);
        };
    }, []);

    useEffect(() => {
        return () => {
            if (swayTimerRef.current) clearTimeout(swayTimerRef.current);
        };
    }, []);

    const triggerSway = (idx: number, deg: number) => {
        setSwayImpulse({ idx, deg: clamp(deg, -11, 11) });
        if (swayTimerRef.current) clearTimeout(swayTimerRef.current);
        swayTimerRef.current = setTimeout(() => setSwayImpulse(null), 520);
    };

    const activeIdxInRail = useMemo(
        () => skills.findIndex((s) => s.name === activeSkillName),
        [skills, activeSkillName]
    );

    // Focus target while parting hangers: dragged > hovered > (selected only if crowded? hover feels cleanest!)
    const partedIdx = dragState?.idx ?? hoveredIdx;

    // Wardrobe closet rod math: automatically tighten & tilt cards when crowded!
    const count = skills.length;
    const availW = Math.max(220, railWidth - RAIL_PAD_X * 2);
    const comfortWidth = count * CARD_W + Math.max(0, count - 1) * COMFORT_GAP;
    const isCrowded = count > 1 && comfortWidth > availW;

    const rawStep =
        count <= 1
            ? CARD_W
            : isCrowded
              ? (availW - CARD_W) / (count - 1)
              : CARD_W + Math.min(20, Math.max(COMFORT_GAP, (availW - count * CARD_W) / Math.max(1, count - 1) * 0.42));

    const needsScroll = isCrowded && rawStep < MIN_STEP;
    const step = needsScroll ? MIN_STEP : rawStep;
    const totalSpan = count <= 1 ? CARD_W : (count - 1) * step + CARD_W;
    const startX = needsScroll
        ? RAIL_PAD_X
        : isCrowded
          ? RAIL_PAD_X
          : RAIL_PAD_X + Math.max(0, (availW - totalSpan) * 0.08);

    // Dynamic closet-rod tilt angle: 0deg when spacious, gently angles up to -38deg as rail packs full!
    const crowdRatio = isCrowded
        ? clamp((CARD_W + 6 - step) / (CARD_W * 0.72), 0, 1)
        : 0;
    const restAngleY = count <= 1 ? 0 : -(crowdRatio * 38);

    const rodWidthStyle = needsScroll ? `${Math.max(railWidth, totalSpan + RAIL_PAD_X * 2)}px` : "100%";

    const handlePointerDown = (
        e: React.PointerEvent<HTMLButtonElement>,
        idx: number
    ) => {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        dragRef.current = {
            idx,
            pointerId: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            moved: false,
        };
        try {
            e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
            // ignore
        }
    };

    const handlePointerMove = (
        e: React.PointerEvent<HTMLButtonElement>,
        idx: number
    ) => {
        const d = dragRef.current;
        if (!d || d.pointerId !== e.pointerId || d.idx !== idx) return;
        const dx = clamp(e.clientX - d.startX, -32, 32);
        const dy = clamp(Math.max(0, e.clientY - d.startY), 0, 22);
        if (Math.hypot(dx, dy) > 4) d.moved = true;
        if (d.moved) {
            setDragState({ idx, dx, dy });
        }
    };

    const finishPointer = (
        e: React.PointerEvent<HTMLButtonElement>,
        idx: number,
        skill: Skill
    ) => {
        const d = dragRef.current;
        if (!d || d.pointerId !== e.pointerId || d.idx !== idx) return;
        dragRef.current = null;
        try {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
            }
        } catch {
            // ignore
        }
        const releaseDx = dragState?.idx === idx ? dragState.dx : 0;
        const wasMoved = d.moved;
        setDragState(null);
        if (!wasMoved) {
            onSelectSkill(skill);
            triggerSway(idx, idx % 2 === 0 ? 5.5 : -5.5);
        } else {
            onSelectSkill(skill);
            // Elastic jelly rebound opposite to pull direction
            triggerSway(idx, -releaseDx * 0.34);
        }
    };

    const showRackHint = isCrowded && !dimmed && railWidth >= 440;

    return (
        <div
            className={`relative flex flex-col transition-opacity duration-200 ${
                dimmed ? "opacity-30 hover:opacity-75" : "opacity-100"
            }`}
            onMouseLeave={() => setHoveredIdx(null)}
        >
            {/* Category Header */}
            <div className="mb-1 flex h-4 items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate font-mono-code text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--text-primary)]">
                        {label}
                    </span>
                    <span className="shrink-0 font-mono-code text-[9.5px] font-semibold tabular-nums text-[var(--text-muted)]">
                        {String(count).padStart(2, "0")}
                    </span>
                    {showRackHint && (
                        <span className="hidden shrink-0 rounded-full border border-[var(--border-color)] px-1.5 py-[0.5px] font-mono-code text-[8px] uppercase tracking-[0.12em] text-[var(--text-muted)] sm:inline-flex">
                            {Math.round(Math.abs(restAngleY))}° rack · hover to fan
                        </span>
                    )}
                </div>
                <span className="shrink-0 font-mono-code text-[9.5px] font-semibold uppercase tracking-[0.14em] tabular-nums text-[var(--text-muted)]">
                    Avg {avg}%
                </span>
            </div>

            {/* Studio Rail & Hanging Access Passes Container */}
            <div
                ref={trackRef}
                className={`relative h-[130px] w-full ${
                    needsScroll
                        ? "scrollbar-hide overflow-x-auto overflow-y-visible"
                        : "overflow-visible"
                }`}
            >
                <div
                    className="relative h-full"
                    style={{
                        width: rodWidthStyle,
                    }}
                >
                    {/* Machined Anodized Horizontal Studio Rail + Titanium End-Caps */}
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 top-[9px] z-[5] flex items-center"
                    >
                        {/* Left Wall Bracket End-Cap */}
                        <span
                            className="flex h-[18px] w-[10px] shrink-0 flex-col items-center justify-between rounded-[3px] border py-[2px]"
                            style={{
                                background: isLight
                                    ? "linear-gradient(180deg, #94a3b8 0%, #475569 52%, #1e293b 100%)"
                                    : "linear-gradient(180deg, #64748b 0%, #27303d 52%, #0f1419 100%)",
                                borderColor: isLight
                                    ? "rgba(15,23,42,0.28)"
                                    : "rgba(255,255,255,0.2)",
                                boxShadow: "0 3px 6px rgba(0,0,0,0.45)",
                            }}
                        >
                            <span className="h-[2px] w-[2px] rounded-full bg-white/45" />
                            <span className="h-[2px] w-[2px] rounded-full bg-white/30" />
                        </span>

                        {/* Brushed Anodized Horizontal Bar */}
                        <span
                            className="h-[7px] flex-1"
                            style={{
                                background: isLight
                                    ? "linear-gradient(180deg, #cbd5e1 0%, #64748b 42%, #334155 100%)"
                                    : "linear-gradient(180deg, #4b5563 0%, #1f262e 45%, #0c1014 100%)",
                                boxShadow: isLight
                                    ? "0 3px 8px -2px rgba(15,23,42,0.32), inset 0 1px 0 rgba(255,255,255,0.55)"
                                    : "0 4px 10px -2px rgba(0,0,0,0.85), inset 0 1px 0 rgba(255,255,255,0.22)",
                            }}
                        />

                        {/* Right Wall Bracket End-Cap */}
                        <span
                            className="flex h-[18px] w-[10px] shrink-0 flex-col items-center justify-between rounded-[3px] border py-[2px]"
                            style={{
                                background: isLight
                                    ? "linear-gradient(180deg, #94a3b8 0%, #475569 52%, #1e293b 100%)"
                                    : "linear-gradient(180deg, #64748b 0%, #27303d 52%, #0f1419 100%)",
                                borderColor: isLight
                                    ? "rgba(15,23,42,0.28)"
                                    : "rgba(255,255,255,0.2)",
                                boxShadow: "0 3px 6px rgba(0,0,0,0.45)",
                            }}
                        >
                            <span className="h-[2px] w-[2px] rounded-full bg-white/45" />
                            <span className="h-[2px] w-[2px] rounded-full bg-white/30" />
                        </span>
                    </div>

                    {/* Hanging Access Passes */}
                    {skills.map((skill, idx) => {
                        const path = skill.iconPath || iconPaths[skill.icon];
                        const isSelected = activeIdxInRail === idx;
                        const isHovered = hoveredIdx === idx;
                        const isDragging = dragState?.idx === idx;
                        const isPartedTarget = partedIdx === idx;
                        const iconColor = resolveIconColor(skill, isLight);
                        const shortName =
                            skill.name === "Tailwind CSS" ? "Tailwind" : skill.name;
                        const passNo = String(indexOffset + idx + 1).padStart(2, "0");

                        // Closet-parting horizontal slide when hovering/dragging any pass on a crowded rod
                        let partOffsetX = 0;
                        if (partedIdx !== null && partedIdx !== idx && isCrowded) {
                            const dist = idx - partedIdx;
                            const maxPush = Math.min(44, CARD_W * 0.44 * crowdRatio + 10);
                            const falloff = Math.max(0.32, 1 - (Math.abs(dist) - 1) * 0.24);
                            partOffsetX = (dist < 0 ? -1 : 1) * maxPush * falloff;
                        }

                        // Subtle sympathetic wobble on immediate neighbors during drag or flick
                        let neighborSwayZ = 0;
                        if (dragState && dragState.idx !== idx) {
                            const dist = Math.abs(idx - dragState.idx);
                            if (dist === 1) {
                                neighborSwayZ = clamp(dragState.dx * 0.14, -4.5, 4.5);
                            } else if (dist === 2) {
                                neighborSwayZ = clamp(dragState.dx * 0.06, -2, 2);
                            }
                        } else if (swayImpulse && swayImpulse.idx !== idx) {
                            const dist = Math.abs(idx - swayImpulse.idx);
                            if (dist === 1) {
                                neighborSwayZ = -swayImpulse.deg * 0.34;
                            }
                        }

                        // Organic subtle resting tilt so the rack feels alive & suspended, never stamped
                        const restingTiltZ = ((idx % 3) - 1) * 0.9;
                        const activeDragDx = isDragging ? dragState.dx : 0;
                        const activeDragDy = isDragging ? dragState.dy : 0;
                        const activeSwayZ = isDragging
                            ? clamp(dragState.dx * 0.28, -9, 9)
                            : swayImpulse?.idx === idx
                              ? swayImpulse.deg
                              : neighborSwayZ + (isPartedTarget ? 0 : restingTiltZ);

                        // Straighten flat facing viewer on hover/drag; angle like closet clothes when crowded!
                        const angleY = isPartedTarget
                            ? 0
                            : isHovered
                              ? 0
                              : restAngleY;
                        const liftZ = isPartedTarget ? 28 : isSelected ? 8 : 0;
                        const scaleX = isDragging ? 1 - activeDragDy * 0.0025 : isPartedTarget ? 1.055 : 1;
                        const scaleY = isDragging ? 1 + activeDragDy * 0.0065 : isPartedTarget ? 1.055 : 1;
                        const x = startX + idx * step + partOffsetX + activeDragDx;
                        // Strict 2D DOM z-index (no parent preserve-3d Z-buffer fighting!):
                        // Card idx+1 sits ON TOP of card idx's blank right edge so EVERY card's LEFT logo & name stay 100% visible!
                        // Only active hover/focus/drag jumps to zIndex 80 to fan open flat.
                        const zIndex = isPartedTarget
                            ? 80
                            : !isCrowded && isSelected
                              ? 50
                              : 10 + idx;

                        return (
                            <button
                                key={skill.name}
                                type="button"
                                aria-pressed={isSelected}
                                onPointerEnter={(e) => {
                                    if (e.pointerType === "mouse") {
                                        setHoveredIdx(idx);
                                        if (!dimmed) {
                                            onSelectSkill(skill);
                                            const kick =
                                                Math.abs(e.movementX) > 1
                                                    ? e.movementX * 0.55
                                                    : idx % 2 === 0
                                                      ? 4.5
                                                      : -4.5;
                                            triggerSway(idx, kick);
                                        }
                                    }
                                }}
                                onFocus={() => {
                                    setHoveredIdx(idx);
                                    if (!dimmed) onSelectSkill(skill);
                                }}
                                onBlur={() => {
                                    setHoveredIdx((prev) => (prev === idx ? null : prev));
                                }}
                                onPointerDown={(e) => handlePointerDown(e, idx)}
                                onPointerMove={(e) => handlePointerMove(e, idx)}
                                onPointerUp={(e) => finishPointer(e, idx, skill)}
                                onPointerCancel={(e) => finishPointer(e, idx, skill)}
                                className="hanging-pass group absolute top-[6px] left-0 flex flex-col items-center bg-transparent p-0 text-left focus-visible:outline-none"
                                style={{
                                    width: `${CARD_W}px`,
                                    zIndex,
                                    touchAction: "pan-y",
                                    transformOrigin: "50% 10px",
                                    transform: `translate3d(${x.toFixed(1)}px, ${(activeDragDy * 0.28).toFixed(1)}px, 0px) perspective(820px) rotateY(${angleY.toFixed(1)}deg) rotateZ(${activeSwayZ.toFixed(2)}deg) scale(${(scaleX + (liftZ > 0 ? 0.015 : 0)).toFixed(3)}, ${(scaleY + (liftZ > 0 ? 0.015 : 0)).toFixed(3)})`,
                                    transition: isDragging
                                        ? "none"
                                        : "transform 480ms cubic-bezier(0.22, 1.38, 0.36, 1)",
                                    cursor: isDragging ? "grabbing" : "grab",
                                }}
                            >
                                {/* One-shot smooth closet-rod slide-in motion when entering Matrix tab */}
                                <span
                                    className={`flex w-full flex-col items-center ${
                                        slideDirection === "right"
                                            ? "hanging-pass-enter-right"
                                            : "hanging-pass-enter-left"
                                    }`}
                                    style={{
                                        animationDelay: `${Math.min(
                                            (slideDirection === "right" ? count - 1 - idx : idx) * 52,
                                            420
                                        ) + railOrder * 75}ms`,
                                    }}
                                >
                                {/* Continuous organic gentle breeze sway pivoted right on the rail */}
                                <span
                                    className="hanging-pass-breeze flex w-full flex-col items-center"
                                    style={{
                                        animationDuration: `${(4.1 + ((indexOffset + idx) % 4) * 0.72).toFixed(2)}s`,
                                        animationDelay: `${-(((indexOffset + idx) * 1.17) % 5.4).toFixed(2)}s`,
                                        animationPlayState:
                                            isPartedTarget || isDragging ? "paused" : "running",
                                    }}
                                >
                                {/* Carabiner Snap-Hook Looping Over the Rail Bar */}
                                <svg
                                    width="18"
                                    height="16"
                                    viewBox="0 0 18 16"
                                    fill="none"
                                    aria-hidden="true"
                                    className="relative z-20 shrink-0"
                                    style={{
                                        filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.45))",
                                    }}
                                >
                                    <rect
                                        x="4.5"
                                        y="1"
                                        width="9"
                                        height="13.5"
                                        rx="4.2"
                                        stroke={isLight ? "#475569" : "#9ca3af"}
                                        strokeWidth="1.9"
                                    />
                                    <line
                                        x1="13.5"
                                        y1="5.2"
                                        x2="13.5"
                                        y2="9.8"
                                        stroke={isLight ? "#94a3b8" : "#e5e7eb"}
                                        strokeWidth="1.2"
                                        strokeLinecap="round"
                                    />
                                </svg>

                                {/* Woven Theme-Accent Lanyard Strap Tab */}
                                <span
                                    aria-hidden="true"
                                    className="relative z-20 -mt-[4px] h-[11px] w-[11px] shrink-0 rounded-t-[2px] transition-colors"
                                    style={{
                                        backgroundColor: isSelected || isPartedTarget
                                            ? "var(--accent)"
                                            : isLight
                                              ? "color-mix(in srgb, var(--accent) 55%, #334155)"
                                              : "color-mix(in srgb, var(--accent) 62%, #1f2937)",
                                        boxShadow:
                                            "inset 1px 0 0 rgba(255,255,255,0.22), inset -1px 0 0 rgba(0,0,0,0.22), 0 2px 3px rgba(0,0,0,0.35)",
                                    }}
                                >
                                    <span className="absolute inset-x-[2px] bottom-[2px] h-px bg-black/25" />
                                </span>

                                {/* Security Access Pass ID Card */}
                                <div
                                    className="relative -mt-[4px] flex w-full flex-col justify-between overflow-hidden rounded-[12px] border px-2.5 pb-1.5 pt-2 transition-[border-color,box-shadow,background-color] duration-250"
                                    style={{
                                        height: `${CARD_H}px`,
                                        background: isLight
                                            ? "linear-gradient(165deg, #ffffff 0%, #f1f5ef 100%)"
                                            : "linear-gradient(165deg, #161d18 0%, #0d120f 100%)",
                                        borderColor:
                                            isSelected || isPartedTarget
                                                ? "var(--accent)"
                                                : isLight
                                                  ? "rgba(15,23,42,0.16)"
                                                  : "rgba(255,255,255,0.11)",
                                        boxShadow:
                                            isSelected || isPartedTarget
                                                ? "0 14px 28px -10px rgba(0,0,0,0.72), 0 0 0 1px color-mix(in srgb, var(--accent) 30%, transparent), 0 0 20px -6px var(--accent-glow)"
                                                : isLight
                                                  ? "0 10px 20px -12px rgba(15,23,42,0.28), inset 0 1px 0 rgba(255,255,255,0.9)"
                                                  : "0 12px 24px -12px rgba(0,0,0,0.88), inset 0 1px 0 rgba(255,255,255,0.08)",
                                    }}
                                >
                                    {/* Subtle overhead glass sheen */}
                                    <span
                                        aria-hidden="true"
                                        className="pointer-events-none absolute inset-x-0 top-0 h-10 opacity-45"
                                        style={{
                                            background: isLight
                                                ? "linear-gradient(180deg, rgba(255,255,255,0.7) 0%, transparent 100%)"
                                                : "linear-gradient(180deg, rgba(255,255,255,0.06) 0%, transparent 100%)",
                                        }}
                                    />

                                    {/* Punch-hole slot */}
                                    <span
                                        aria-hidden="true"
                                        className="mx-auto mb-1 h-[4px] w-[20px] shrink-0 rounded-full"
                                        style={{
                                            backgroundColor: isLight
                                                ? "rgba(15,23,42,0.14)"
                                                : "rgba(0,0,0,0.68)",
                                            boxShadow: "inset 0 1px 1px rgba(0,0,0,0.5)",
                                        }}
                                    />

                                    {/* Top pass code stamp */}
                                    <div className="relative flex items-center justify-between">
                                        <span className="font-mono-code text-[7.5px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                            PASS · {passNo}
                                        </span>
                                        {(isSelected || isPartedTarget) && (
                                            <span
                                                className="h-1.5 w-1.5 rounded-full"
                                                style={{ backgroundColor: "var(--accent)" }}
                                            />
                                        )}
                                    </div>

                                    {/* Brand Icon Square */}
                                    <div className="relative my-auto flex items-center justify-start gap-2 pt-0.5">
                                        <span
                                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border-color)]"
                                            style={{
                                                backgroundColor:
                                                    isSelected || isPartedTarget
                                                        ? "var(--accent-soft)"
                                                        : "var(--surface-recessed)",
                                            }}
                                        >
                                            {path ? (
                                                <svg
                                                    width={15}
                                                    height={15}
                                                    viewBox="0 0 24 24"
                                                    style={{ fill: iconColor }}
                                                    aria-hidden="true"
                                                >
                                                    <path d={path} />
                                                </svg>
                                            ) : (
                                                <span
                                                    className="font-heading text-[9.5px] font-extrabold leading-none"
                                                    style={{ color: iconColor }}
                                                >
                                                    {skill.name.slice(0, 2).toUpperCase()}
                                                </span>
                                            )}
                                        </span>
                                    </div>

                                    {/* Pass Name */}
                                    <span className="relative truncate font-heading text-[12px] font-bold leading-tight tracking-tight text-[var(--text-primary)]">
                                        {shortName}
                                    </span>

                                    {/* Mini Barcode + Monospace Proficiency */}
                                    <div className="relative flex items-center justify-between gap-1.5 pt-0.5">
                                        <span
                                            aria-hidden="true"
                                            className="flex h-[8px] items-stretch gap-[1.2px] opacity-40"
                                        >
                                            {BARCODE_BARS.map((w, bi) => (
                                                <span
                                                    key={bi}
                                                    className="h-full rounded-[0.5px] bg-[var(--text-primary)]"
                                                    style={{ width: `${w}px` }}
                                                />
                                            ))}
                                        </span>
                                        <span
                                            className="font-mono-code text-[9.5px] font-bold tabular-nums leading-none"
                                            style={{
                                                color:
                                                    isSelected || isPartedTarget
                                                        ? "var(--accent)"
                                                        : "var(--text-muted)",
                                            }}
                                        >
                                            {skill.level}%
                                        </span>
                                    </div>

                                    {/* Razor-thin bottom progress meter */}
                                    <div className="relative mt-1 h-[2.5px] w-full overflow-hidden rounded-full bg-[var(--border-color)]">
                                        <div
                                            className="h-full rounded-full transition-all duration-300"
                                            style={{
                                                width: `${skill.level}%`,
                                                backgroundColor:
                                                    isSelected || isPartedTarget
                                                        ? "var(--accent)"
                                                        : isLight
                                                          ? "rgba(15,23,42,0.34)"
                                                          : "rgba(226,232,240,0.34)",
                                            }}
                                        />
                                    </div>
                                </div>
                                </span>
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
