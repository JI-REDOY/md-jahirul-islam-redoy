/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useRef, useState } from "react";
import { useTheme } from "@/context/ThemeContext";

type CursorMode = "default" | "pointer" | "label" | "soft";

const WING_MS = 68; // ~15Hz crisp honeybee wing flutter (ref-only, 0 React re-renders)

const SCOPED_CSS = `
.custom-cursor-active, .custom-cursor-active * { cursor: none !important; }
.custom-cursor-active input,
.custom-cursor-active textarea,
.custom-cursor-active select,
.custom-cursor-active [contenteditable="true"] { cursor: text !important; }
`;

const CustomCursor = () => {
    const { mode } = useTheme();

    const beeWrapRef = useRef<HTMLDivElement>(null);
    const beeFlipRef = useRef<HTMLDivElement>(null);
    const beeUpRef = useRef<HTMLImageElement>(null);
    const beeDownRef = useRef<HTMLImageElement>(null);
    const ringRef = useRef<HTMLDivElement>(null);
    const dotRef = useRef<HTMLDivElement>(null);
    const labelRef = useRef<HTMLDivElement>(null);

    const [visible, setVisible] = useState(false);
    const [inHero, setInHero] = useState(true);
    const [cursorMode, setCursorMode] = useState<CursorMode>("default");
    const [cursorLabel, setCursorLabel] = useState<string>("");
    const [pressed, setPressed] = useState(false);

    useEffect(() => {
        const isFine = window.matchMedia("(pointer: fine)").matches;
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (!isFine) return;

        let mouseX = -120;
        let mouseY = -120;
        let dir: 1 | -1 = 1;
        let pitch = 0;
        let activated = false;
        let wingUp = true;
        let rafId = 0;
        let wingTimer: ReturnType<typeof setInterval> | null = null;
        let lastInHero = true;
        let lastVisible = false;
        let lastMode: CursorMode = "default";
        let lastLabel = "";
        let cachedHdrBottom = 0;
        let cachedHeroBottom = 900;
        let scrollRaf = 0;

        const measureBounds = () => {
            const hero = document.getElementById("home");
            const header = document.querySelector("header");
            cachedHdrBottom = header ? header.getBoundingClientRect().bottom : 0;
            cachedHeroBottom = hero ? hero.getBoundingClientRect().bottom : 0;
        };

        measureBounds();

        const syncPositions = (x: number, y: number) => {
            const t = `translate3d(${x}px, ${y}px, 0)`;
            if (dotRef.current) {
                dotRef.current.style.transform = `${t} translate(-50%, -50%)`;
            }
            if (ringRef.current) {
                ringRef.current.style.transform = `${t} translate(-50%, -50%)`;
            }
            if (beeWrapRef.current) {
                beeWrapRef.current.style.transform = t;
            }
            if (labelRef.current) {
                labelRef.current.style.transform = `translate3d(${x}px, ${y + 24}px, 0) translate(-50%, 0)`;
            }
        };

        const syncBeeOrientation = () => {
            if (!beeFlipRef.current) return;
            const offsetX = dir > 0 ? "-88%" : "-12%";
            beeFlipRef.current.style.transform = `translate(${offsetX}, -50%) scaleX(${dir}) rotate(${pitch.toFixed(1)}deg)`;
        };

        const schedulePitchSettle = () => {
            if (rafId || reduced) return;
            const step = () => {
                pitch *= 0.82;
                if (Math.abs(pitch) < 0.25) {
                    pitch = 0;
                    syncBeeOrientation();
                    rafId = 0;
                    return;
                }
                syncBeeOrientation();
                rafId = requestAnimationFrame(step);
            };
            rafId = requestAnimationFrame(step);
        };

        // Ref-only wing flap (ZERO React re-renders!)
        if (!reduced) {
            wingTimer = setInterval(() => {
                if (!lastVisible || !lastInHero) return;
                wingUp = !wingUp;
                if (beeUpRef.current) beeUpRef.current.style.opacity = wingUp ? "1" : "0";
                if (beeDownRef.current) beeDownRef.current.style.opacity = wingUp ? "0" : "1";
            }, WING_MS);
        }

        const updateZone = (target: Element | null) => {
            const overHeader = Boolean(
                target && target.closest("header, nav[aria-label='Primary Navigation']")
            );
            const nextInHero =
                !overHeader &&
                cachedHeroBottom > cachedHdrBottom + 120 &&
                mouseY >= cachedHdrBottom &&
                mouseY <= cachedHeroBottom - 8;
            if (nextInHero !== lastInHero) {
                lastInHero = nextInHero;
                setInHero(nextInHero);
            }
        };

        const handleMouseMove = (e: MouseEvent) => {
            if (!activated) {
                activated = true;
                document.documentElement.classList.add("custom-cursor-active");
            }

            const dx = e.clientX - mouseX;
            const dy = e.clientY - mouseY;
            mouseX = e.clientX;
            mouseY = e.clientY;

            // Instant 0ms hardware-locked tracking!
            syncPositions(mouseX, mouseY);

            if (lastInHero) {
                if (Math.abs(dx) > 1.8) dir = dx >= 0 ? 1 : -1;
                pitch = Math.max(-14, Math.min(14, dy * 0.9));
                syncBeeOrientation();
                schedulePitchSettle();
            }

            if (!lastVisible) {
                lastVisible = true;
                setVisible(true);
            }

            const target = e.target as HTMLElement | null;
            updateZone(target);
            if (!target) return;

            const customZone = target.closest("[data-cursor]") as HTMLElement | null;
            const zoneVal = customZone?.getAttribute("data-cursor");

            let nextMode: CursorMode = "default";
            let nextLabel = "";
            if (zoneVal === "soft") {
                nextMode = "soft";
            } else if (zoneVal) {
                nextMode = "label";
                nextLabel = zoneVal;
            } else if (target.closest('a, button, [role="button"], [role="tab"]')) {
                nextMode = "pointer";
            }

            if (nextMode !== lastMode) {
                lastMode = nextMode;
                setCursorMode(nextMode);
            }
            if (nextLabel !== lastLabel) {
                lastLabel = nextLabel;
                setCursorLabel(nextLabel);
            }
        };

        const handleScroll = () => {
            if (scrollRaf) return;
            scrollRaf = requestAnimationFrame(() => {
                scrollRaf = 0;
                measureBounds();
                if (!activated) return;
                const elUnder = document.elementFromPoint(mouseX, mouseY);
                updateZone(elUnder);
            });
        };

        const handleResize = () => {
            measureBounds();
        };

        const handleMouseDown = () => setPressed(true);
        const handleMouseUp = () => setPressed(false);
        const handleMouseLeave = () => {
            if (lastVisible) {
                lastVisible = false;
                setVisible(false);
            }
        };
        const handleMouseEnter = () => {
            if (!lastVisible) {
                lastVisible = true;
                setVisible(true);
            }
        };

        document.addEventListener("mousemove", handleMouseMove, { passive: true });
        document.addEventListener("mousedown", handleMouseDown, { passive: true });
        document.addEventListener("mouseup", handleMouseUp, { passive: true });
        document.addEventListener("mouseleave", handleMouseLeave);
        document.addEventListener("mouseenter", handleMouseEnter);
        window.addEventListener("scroll", handleScroll, { passive: true });
        window.addEventListener("resize", handleResize, { passive: true });

        return () => {
            if (rafId) cancelAnimationFrame(rafId);
            if (scrollRaf) cancelAnimationFrame(scrollRaf);
            if (wingTimer) clearInterval(wingTimer);
            document.documentElement.classList.remove("custom-cursor-active");
            document.removeEventListener("mousemove", handleMouseMove);
            document.removeEventListener("mousedown", handleMouseDown);
            document.removeEventListener("mouseup", handleMouseUp);
            document.removeEventListener("mouseleave", handleMouseLeave);
            document.removeEventListener("mouseenter", handleMouseEnter);
            window.removeEventListener("scroll", handleScroll);
            window.removeEventListener("resize", handleResize);
        };
    }, []);

    const isDark = mode === "dark";
    const isLabel = cursorMode === "label";
    const isPointer = cursorMode === "pointer";
    const isSoft = cursorMode === "soft";
    const showBee = visible && inHero;
    const showRound = visible && !inHero;

    const beeShadow = isDark
        ? "drop-shadow(0 0 8px rgba(251, 191, 36, 0.56)) drop-shadow(0 2px 4px rgba(0, 0, 0, 0.45))"
        : "drop-shadow(0 3px 5px rgba(15, 23, 42, 0.28))";

    // GPU-only scale transform (ZERO width/height layout reflow!)
    const ringScale = pressed ? 0.5 : isLabel ? 1 : isPointer ? 0.92 : isSoft ? 0.78 : 0.64;
    const dotScale = pressed ? 1.45 : isPointer || isLabel ? 1.2 : 1;

    return (
        <>
            <style>{SCOPED_CSS}</style>

            {/* 1. HERO-ONLY: Instant-tracking fluttering golden honeybee */}
            <div
                ref={beeWrapRef}
                aria-hidden="true"
                className="pointer-events-none fixed left-0 top-0 z-[9998] hidden will-change-transform lg:block"
                style={{
                    opacity: showBee ? 1 : 0,
                    transition: "opacity 120ms ease",
                }}
            >
                <div
                    id="custom-bee-cursor"
                    ref={beeFlipRef}
                    className="relative h-[19px] w-[22px] origin-center will-change-transform"
                    style={{ filter: beeShadow }}
                >
                    <div
                        className="relative h-full w-full origin-center"
                        style={{
                            transform: `scale(${pressed ? 0.86 : isPointer ? 1.18 : 1})`,
                            transition: "transform 110ms cubic-bezier(0.34,1.56,0.64,1)",
                        }}
                    >
                        <img
                            ref={beeUpRef}
                            src="/cat/bee-up.png"
                            alt=""
                            draggable={false}
                            decoding="sync"
                            loading="eager"
                            className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                            style={{ opacity: 1 }}
                        />
                        <img
                            ref={beeDownRef}
                            src="/cat/bee-down.png"
                            alt=""
                            draggable={false}
                            decoding="sync"
                            loading="eager"
                            className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                            style={{ opacity: 0 }}
                        />
                    </div>
                </div>
            </div>

            {/* 2. BELOW HERO & NAVBAR: Outer div translates ONLY; inner span scales (100% locked center!) */}
            <div
                ref={ringRef}
                aria-hidden="true"
                className="pointer-events-none fixed left-0 top-0 z-[9997] hidden h-[28px] w-[28px] will-change-transform lg:block"
                style={{
                    opacity: showRound ? 1 : 0,
                    transition: "opacity 120ms ease",
                }}
            >
                <span
                    className="block h-full w-full rounded-full"
                    style={{
                        transform: `scale(${ringScale})`,
                        border: "1.5px solid var(--accent)",
                        backgroundColor:
                            isPointer || isLabel
                                ? "var(--accent-soft)"
                                : "transparent",
                        boxShadow: isDark
                            ? isPointer || isLabel
                                ? "0 0 12px var(--accent), 0 0 24px var(--accent-glow), inset 0 0 8px var(--accent-soft)"
                                : "0 0 8px var(--accent-glow), inset 0 0 5px var(--accent-soft)"
                            : isPointer || isLabel
                              ? "0 0 10px var(--accent-glow), inset 0 0 6px var(--accent-soft)"
                              : "0 0 6px var(--accent-glow)",
                        transition:
                            "transform 120ms cubic-bezier(0.22,1,0.36,1), background-color 120ms ease, box-shadow 120ms ease",
                    }}
                />
            </div>

            {/* Exact center glowing dot (outer translates ONLY; inner scales!) */}
            <div
                ref={dotRef}
                aria-hidden="true"
                className="pointer-events-none fixed left-0 top-0 z-[9998] hidden h-[4px] w-[4px] will-change-transform lg:block"
                style={{
                    opacity: showRound ? 1 : 0,
                    transition: "opacity 120ms ease",
                }}
            >
                <span
                    className="block h-full w-full rounded-full"
                    style={{
                        transform: `scale(${dotScale})`,
                        backgroundColor: "var(--accent)",
                        boxShadow: isDark
                            ? "0 0 8px var(--accent), 0 0 14px var(--accent)"
                            : "0 0 6px var(--accent-glow)",
                        transition: "transform 100ms ease",
                    }}
                />
            </div>

            {/* Contextual card label pill */}
            <div
                ref={labelRef}
                aria-hidden="true"
                className="pointer-events-none fixed left-0 top-0 z-[9999] hidden items-center justify-center rounded-full border border-[var(--accent)] bg-[var(--bg-card-solid)] px-3 py-1 shadow-[0_8px_20px_-8px_var(--accent-glow)] transition-opacity duration-100 lg:flex"
                style={{ opacity: visible && isLabel ? 1 : 0 }}
            >
                <span className="font-mono-code text-[10px] font-bold tracking-[0.16em] text-accent">
                    {cursorLabel}
                </span>
            </div>
        </>
    );
};

export default CustomCursor;
