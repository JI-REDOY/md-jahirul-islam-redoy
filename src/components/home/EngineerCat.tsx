/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useRef, useState } from "react";
import { useTheme } from "@/context/ThemeContext";

type SpriteState =
    | "sleeping"
    | "waving"
    | "walk"
    | "run"
    | "crouch"
    | "swat-up"
    | "pounce"
    | "grab";

type Activity =
    | "sleep-intro"
    | "wave-intro"
    | "bee-walk"
    | "bee-crouch"
    | "bee-leap"
    | "mouse-chase"
    | "mouse-crouch"
    | "mouse-pounce"
    | "mouse-grab"
    | "mouse-return";

interface PawDot {
    id: number;
    x: number;
    y: number;
    angle: number;
}

interface SparkBurst {
    id: number;
    x: number;
    y: number;
}

interface Bounds {
    stageW: number;
    wordLeft: number;
    wordRight: number;
    topY: number;
    rCenterX: number;
    screenLeft: number;
    screenTop: number;
}

const MAX_PAWS = 6;
const PAW_TTL_MS = 850;
const INITIAL_SLEEP_MS = 3800; // Accounts for ~1.75s IntroLoader -> ~2s visible nap on "R"
const WAKE_HOLD_MS = 3100;     // Wakes ONCE & waves "Hi! 👋", then NEVER sleeps again!
const MIN_CHASE_DELAY_MS = 3200;
const MOUSE_IDLE_RETURN_MS = 5600; // After mouse stops long enough, returns to play with ambient bee
const MOUSE_STOP_TO_POUNCE_MS = 280;
const MAX_GRAB_MS = 1000;          // Maximum 1.0s hold in "grab" pose — never freezes!
const GRAB_ESCAPE_DIST_PX = 28;    // Tiny cursor nudge immediately breaks grab & chases!

const WALK_FRAMES = [
    "/cat/walk-1.png",
    "/cat/walk-2.png",
    "/cat/walk-3.png",
    "/cat/walk-4.png",
] as const;

const RUN_FRAMES = [
    "/cat/run-1.png",
    "/cat/run-2.png",
    "/cat/run-3.png",
    "/cat/run-4.png",
] as const;

const SCOPED_CSS = `
@keyframes ec-breathe{0%,100%{transform:scaleY(1) scaleX(1)}50%{transform:scaleY(1.04) scaleX(0.988)}}
@keyframes ec-wave-sway{0%,100%{transform:rotate(-2deg) translateY(0)}50%{transform:rotate(2.2deg) translateY(-1.5px)}}
@keyframes ec-wiggle{0%,100%{transform:translateX(0) scaleY(1)}25%{transform:translateX(-2.2px) scaleY(0.96)}50%{transform:translateX(2.2px) scaleY(1.03)}75%{transform:translateX(-1.5px) scaleY(0.97)}}
@keyframes ec-z-float{0%,100%{transform:translateY(0);opacity:0.45}50%{transform:translateY(-5px);opacity:1}}
@keyframes ec-z-float-delay{0%,100%{transform:translateY(0);opacity:0.35}50%{transform:translateY(-8px);opacity:0.95}}
@keyframes ec-paw-fade{0%{opacity:0.88;transform:translate(-50%,-50%) scale(1)}100%{opacity:0;transform:translate(-50%,-50%) scale(0.45)}}
@keyframes ec-hop{0%{transform:translateY(0)}35%{transform:translateY(-11px)}65%{transform:translateY(-1px)}85%{transform:translateY(-3.5px)}100%{transform:translateY(0)}}
@keyframes ec-spark-pop{0%{opacity:1;transform:translate(-50%,-50%) scale(0.5)}100%{opacity:0;transform:translate(-50%,-82%) scale(1.4)}}
.ec-sleep-breathe{transform-origin:bottom center;animation:ec-breathe 3s ease-in-out infinite}
.ec-wave-sway{transform-origin:bottom center;animation:ec-wave-sway 1.3s ease-in-out infinite}
.ec-wiggle{transform-origin:bottom center;animation:ec-wiggle 240ms ease-in-out infinite}
.ec-z-1{animation:ec-z-float 2.2s ease-in-out infinite}
.ec-z-2{animation:ec-z-float-delay 2.2s ease-in-out 0.35s infinite}
.ec-paw{animation:ec-paw-fade 850ms ease-out forwards}
.ec-hop{animation:ec-hop 540ms cubic-bezier(0.34,1.56,0.64,1)}
.ec-spark{animation:ec-spark-pop 560ms ease-out forwards}
@media (prefers-reduced-motion: reduce){
  .ec-sleep-breathe,.ec-wave-sway,.ec-wiggle,.ec-z-1,.ec-z-2,.ec-paw,.ec-hop,.ec-spark{animation:none!important}
  .ec-morph{transition:none!important}
}
`;

export default function EngineerCat() {
    const { mode } = useTheme();
    const stageRef = useRef<HTMLDivElement>(null);
    const catRef = useRef<HTMLDivElement>(null);
    const beeRef = useRef<HTMLDivElement>(null);
    const beeUpImgRef = useRef<HTMLImageElement>(null);
    const beeDownImgRef = useRef<HTMLImageElement>(null);
    const walkImgRefs = useRef<(HTMLImageElement | null)[]>([]);
    const runImgRefs = useRef<(HTMLImageElement | null)[]>([]);
    const beeWingUpRef = useRef(true);

    const [sprite, setSprite] = useState<SpriteState>("sleeping");
    const [dir, setDir] = useState<1 | -1>(1);
    const [beeDir, setBeeDir] = useState<1 | -1>(-1);
    const [mouseLayer, setMouseLayer] = useState(false);
    const [hopping, setHopping] = useState(false);
    const [paws, setPaws] = useState<PawDot[]>([]);
    const [sparks, setSparks] = useState<SparkBurst[]>([]);
    const [mounted, setMounted] = useState(false);

    const spriteRef = useRef<SpriteState>("sleeping");
    const activityRef = useRef<Activity>("sleep-intro");
    const hasAwakenedRef = useRef(false);
    const mouseLayerRef = useRef(false);
    const dirRef = useRef<1 | -1>(1);
    const beeDirRef = useRef<1 | -1>(-1);
    const beeVisibleRef = useRef(false);
    const walkFrameRef = useRef(0);
    const runFrameRef = useRef(0);
    const strideAccRef = useRef(0);
    const posRef = useRef({ x: 0, y: 0 });
    const lastPawRef = useRef({ x: 0, y: 0 });
    const idRef = useRef(0);
    const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

    // Physics state for swat-leap and mouse pounce arc
    const crouchTimerRef = useRef(0);
    const grabStartedAtRef = useRef(0);
    const jumpRef = useRef({ vy: 0, yOffset: 0, cooldown: 0.9 });
    const pounceRef = useRef({
        startX: 0,
        startY: 0,
        endX: 0,
        endY: 0,
        t: 0,
        duration: 0.34,
        height: 54,
    });

    // Ambient realistic honeybee state (smooth continuous full E-to-R figure-8 sweep!)
    const beeStateRef = useRef({
        x: 0,
        y: 0,
        sweepT: Math.PI / 2, // Starts right at far-right "R" and glides smoothly all the way to far-left "E"!
        phase: 0,
        dodgeY: 0,
        wingAcc: 0,
    });

    // Track user's custom honeybee cursor!
    const mouseRef = useRef({
        screenX: 0,
        screenY: 0,
        lastMoveAt: 0,
        caughtAtX: 0,
        caughtAtY: 0,
    });

    const setSpriteSafe = (next: SpriteState) => {
        if (spriteRef.current !== next) {
            spriteRef.current = next;
            setSprite(next);
        }
    };

    const setBeeVisibleSafe = (next: boolean) => {
        beeVisibleRef.current = next;
    };

    const scheduleTimer = (fn: () => void, ms: number) => {
        const id = setTimeout(fn, ms);
        timersRef.current.push(id);
        return id;
    };

    useEffect(() => {
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const canMouseChase = window.matchMedia("(pointer: fine)").matches && !reduced;
        const enteredAt = performance.now();
        const measureCanvas = document.createElement("canvas");
        const measureCtx = measureCanvas.getContext("2d");

        let wakeTimer: ReturnType<typeof setTimeout> | null = null;
        let greetTimer: ReturnType<typeof setTimeout> | null = null;
        let mouseIdleTimer: ReturnType<typeof setTimeout> | null = null;

        const clearSeqTimers = () => {
            if (wakeTimer) { clearTimeout(wakeTimer); wakeTimer = null; }
            if (greetTimer) { clearTimeout(greetTimer); greetTimer = null; }
            if (mouseIdleTimer) { clearTimeout(mouseIdleTimer); mouseIdleTimer = null; }
        };

        const getBounds = (): Bounds | null => {
            const stage = stageRef.current;
            const parent = stage?.parentElement;
            const wordSpan = parent?.querySelector("span.poster-wordmark-back") as HTMLElement | null;
            if (!stage || !wordSpan) return null;

            const sr = stage.getBoundingClientRect();
            const wr = wordSpan.getBoundingClientRect();
            const textNode = wordSpan.firstChild;
            const cs = getComputedStyle(wordSpan);
            const fontSize = parseFloat(cs.fontSize) || 16;
            const letterSpacing =
                cs.letterSpacing === "normal" ? 0 : parseFloat(cs.letterSpacing) || 0;

            let glyphTopScreen = wr.top + wr.height * 0.13;
            let rCenterScreen = wr.right - fontSize * 0.45;
            let wordRightScreen = wr.right - letterSpacing;

            const wordText = textNode?.textContent || "R";
            const lastChar = wordText.slice(-1) || "R";

            if (measureCtx) {
                measureCtx.font = `${cs.fontWeight} ${fontSize}px ${cs.fontFamily}`;
                const m = measureCtx.measureText(lastChar);
                if (
                    typeof m.actualBoundingBoxAscent === "number" &&
                    typeof m.fontBoundingBoxAscent === "number" &&
                    typeof m.fontBoundingBoxDescent === "number"
                ) {
                    const fontHeight = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent;
                    const halfLeading = (wr.height - fontHeight) / 2;
                    const baselineY = wr.top + halfLeading + m.fontBoundingBoxAscent;
                    glyphTopScreen = baselineY - m.actualBoundingBoxAscent + 1.5;
                }
            }

            if (textNode && textNode.nodeType === Node.TEXT_NODE && wordText.length >= 1) {
                const range = document.createRange();
                range.setStart(textNode, wordText.length - 1);
                range.setEnd(textNode, wordText.length);
                const rr = range.getBoundingClientRect();
                if (rr.width > 0) {
                    const lastGlyphW = Math.max(0, rr.width - letterSpacing);
                    rCenterScreen = rr.left + lastGlyphW / 2;
                    wordRightScreen = rr.left + lastGlyphW;
                }
            }

            return {
                stageW: sr.width,
                wordLeft: wr.left - sr.left,
                wordRight: wordRightScreen - sr.left,
                topY: glyphTopScreen - sr.top,
                rCenterX: rCenterScreen - sr.left,
                screenLeft: sr.left,
                screenTop: sr.top,
            };
        };

        const startBeeHunt = (b: Bounds) => {
            hasAwakenedRef.current = true;
            mouseLayerRef.current = false;
            setMouseLayer(false);
            activityRef.current = "bee-walk";
            jumpRef.current = { vy: 0, yOffset: 0, cooldown: 0.75 };
            strideAccRef.current = 0;
            const isMobile = b.stageW < 520;
            beeStateRef.current = {
                x: b.rCenterX,
                y: b.topY - (isMobile ? 76 : 96),
                sweepT: Math.PI / 2, // +1.0 = far-right "R" -> sweeps smoothly through I/G/N -> -1.0 = far-left "E"!
                phase: Math.random() * Math.PI * 2,
                dodgeY: 0,
                wingAcc: 0,
            };
            setBeeVisibleSafe(true);
        };

        const spawnPaw = (x: number, y: number, angle: number) => {
            const id = ++idRef.current;
            setPaws((prev) => [...prev.slice(-(MAX_PAWS - 1)), { id, x, y, angle }]);
            scheduleTimer(() => {
                setPaws((prev) => prev.filter((p) => p.id !== id));
            }, PAW_TTL_MS);
        };

        const spawnSpark = (x: number, y: number) => {
            const id = ++idRef.current;
            setSparks((prev) => [...prev.slice(-2), { id, x, y }]);
            scheduleTimer(() => {
                setSparks((prev) => prev.filter((p) => p.id !== id));
            }, 580);
        };

        const initBounds = getBounds();
        if (initBounds) {
            posRef.current = { x: initBounds.rCenterX, y: initBounds.topY };
            lastPawRef.current = { ...posRef.current };
        }
        const mountRaf = requestAnimationFrame(() => setMounted(true));

        // Exact one-time sleep -> wake "Hi! 👋" -> endless honeybee play (NEVER sleeps again!)
        if (!reduced) {
            wakeTimer = setTimeout(() => {
                if (activityRef.current !== "sleep-intro") return;
                hasAwakenedRef.current = true;
                activityRef.current = "wave-intro";
                setSpriteSafe("waving");
                greetTimer = setTimeout(() => {
                    if (activityRef.current !== "wave-intro") return;
                    const b = getBounds();
                    if (b) startBeeHunt(b);
                }, WAKE_HOLD_MS);
            }, INITIAL_SLEEP_MS);
        }

        const getHeroRange = (b: Bounds) => {
            const hero = document.getElementById("home");
            const marquee = document.getElementById("tech-marquee");
            const header = document.querySelector("header");
            const hdrBottom = header ? header.getBoundingClientRect().bottom : 0;
            const hr = hero ? hero.getBoundingClientRect() : null;
            const mr = marquee ? marquee.getBoundingClientRect() : null;
            // Strict ceiling/floor: NEVER allow cat paws below the top edge of TechMarquee!
            const rawBottom = hr && mr ? Math.min(hr.bottom, mr.top) : mr ? mr.top : hr ? hr.bottom : window.innerHeight;
            const safeBottom = rawBottom - 6;
            return {
                hdrBottom,
                heroBottom: safeBottom,
                minY: hr ? hdrBottom - b.screenTop + 66 : -b.screenTop + 140,
                maxY: safeBottom - b.screenTop,
                heroVisible: safeBottom > hdrBottom + 120,
            };
        };

        // Exact pixel-calibrated front grasping paw offset of action-grab.png (261×230 rendered at h-96%)
        const getGrabPawOffset = (stageW: number) => {
            const stageH = stageW >= 1536 ? 86 : stageW >= 1024 ? 76 : stageW >= 640 ? 66 : 52;
            const grabH = stageH * 0.96;
            const grabW = grabH * (261 / 230);
            return {
                pawX: grabW * 0.34,
                pawY: grabH * 0.09,
            };
        };

        // Read exact center of the live rendered honeybee cursor (accounts for flip direction & pitch!)
        const getBeeScreenTarget = () => {
            const beeCursor = document.getElementById("custom-bee-cursor");
            if (beeCursor) {
                const br = beeCursor.getBoundingClientRect();
                if (br.width > 0 && br.height > 0) {
                    return { x: br.left + br.width / 2, y: br.top + br.height / 2 };
                }
            }
            return { x: mouseRef.current.screenX, y: mouseRef.current.screenY };
        };

        const isCursorInHero = (clientY: number, target: Element | null, b: Bounds) => {
            if (target && target.closest("header, nav[aria-label='Primary Navigation'], #tech-marquee")) {
                return false;
            }
            const r = getHeroRange(b);
            return r.heroVisible && clientY >= r.hdrBottom && clientY <= r.heroBottom - 6;
        };

        const onMouseMove = (e: MouseEvent) => {
            if (!canMouseChase) return;
            const prevX = mouseRef.current.screenX;
            const prevY = mouseRef.current.screenY;
            mouseRef.current.screenX = e.clientX;
            mouseRef.current.screenY = e.clientY;

            const moveDist = Math.hypot(e.clientX - prevX, e.clientY - prevY);
            if (moveDist > 2) {
                mouseRef.current.lastMoveAt = performance.now();
            }

            if (performance.now() - enteredAt < MIN_CHASE_DELAY_MS && !mouseLayerRef.current) {
                return;
            }

            const b = getBounds();
            if (!b) return;

            const inMouseMode =
                activityRef.current === "mouse-chase" ||
                activityRef.current === "mouse-crouch" ||
                activityRef.current === "mouse-pounce" ||
                activityRef.current === "mouse-grab" ||
                activityRef.current === "mouse-return";

            // Strictly Hero-only: if cursor moves onto navbar or below Hero, smoothly return home!
            if (!isCursorInHero(e.clientY, e.target as Element | null, b)) {
                if (
                    activityRef.current === "mouse-chase" ||
                    activityRef.current === "mouse-crouch" ||
                    activityRef.current === "mouse-pounce" ||
                    activityRef.current === "mouse-grab"
                ) {
                    jumpRef.current.yOffset = 0;
                    activityRef.current = "mouse-return";
                }
                return;
            }

            const homeScreenX = b.screenLeft + b.rCenterX;
            const homeScreenY = b.screenTop + b.topY;
            const distFromHome = Math.hypot(e.clientX - homeScreenX, e.clientY - homeScreenY);
            const escapedCatch =
                (activityRef.current === "mouse-grab" || activityRef.current === "mouse-crouch") &&
                Math.hypot(
                    e.clientX - mouseRef.current.caughtAtX,
                    e.clientY - mouseRef.current.caughtAtY
                ) > 16;

            if (escapedCatch || (!inMouseMode && distFromHome > 82) || (activityRef.current === "mouse-return" && moveDist > 4)) {
                hasAwakenedRef.current = true;
                if (wakeTimer) { clearTimeout(wakeTimer); wakeTimer = null; }
                if (greetTimer) { clearTimeout(greetTimer); greetTimer = null; }
                setBeeVisibleSafe(false);
                mouseLayerRef.current = true;
                setMouseLayer(true);
                jumpRef.current.yOffset = 0;
                activityRef.current = "mouse-chase";
            }

            if (mouseIdleTimer) clearTimeout(mouseIdleTimer);
            mouseIdleTimer = setTimeout(() => {
                // Only return to play with ambient bee after mouse stays completely untouched for 5.6s
                if (
                    activityRef.current === "mouse-chase" ||
                    activityRef.current === "mouse-grab" ||
                    activityRef.current === "mouse-crouch"
                ) {
                    activityRef.current = "mouse-return";
                }
            }, MOUSE_IDLE_RETURN_MS);
        };

        // Immediately release chase when user scrolls past Hero section (even without moving mouse)
        const onScroll = () => {
            const b = getBounds();
            if (!b) return;
            const r = getHeroRange(b);
            if (
                (!r.heroVisible || mouseRef.current.screenY > r.heroBottom - 8) &&
                (activityRef.current === "mouse-chase" ||
                    activityRef.current === "mouse-crouch" ||
                    activityRef.current === "mouse-pounce" ||
                    activityRef.current === "mouse-grab")
            ) {
                jumpRef.current.yOffset = 0;
                activityRef.current = "mouse-return";
            }
        };

        let rafId = 0;
        let lastTime = performance.now();

        const loop = (now: number) => {
            const dtMs = Math.min(50, now - lastTime);
            const dt = dtMs / 1000;
            lastTime = now;

            const b = getBounds();
            const catEl = catRef.current;
            const beeEl = beeRef.current;

            if (catEl && b) {
                const act = activityRef.current;
                const isMobile = b.stageW < 520;
                const wordW = b.wordRight - b.wordLeft;
                const catHalf = isMobile ? 28 : 42;

                // Helper: distance-synced step advance via direct DOM opacity (ZERO React re-render flicker!)
                const syncWalkOpacity = (active: boolean, activeIdx: number) => {
                    walkImgRefs.current.forEach((img, idx) => {
                        if (img) img.style.opacity = active && idx === activeIdx ? "1" : "0";
                    });
                };
                const syncRunOpacity = (active: boolean, activeIdx: number) => {
                    runImgRefs.current.forEach((img, idx) => {
                        if (img) img.style.opacity = active && idx === activeIdx ? "1" : "0";
                    });
                };
                const advanceWalk = (movedPx: number) => {
                    const stridePx = isMobile ? 13 : 19;
                    strideAccRef.current += movedPx;
                    if (strideAccRef.current >= stridePx) {
                        strideAccRef.current -= stridePx;
                        walkFrameRef.current = (walkFrameRef.current + 1) % WALK_FRAMES.length;
                    }
                    syncWalkOpacity(true, walkFrameRef.current);
                };
                const advanceRun = (movedPx: number) => {
                    const stridePx = isMobile ? 19 : 27;
                    strideAccRef.current += movedPx;
                    if (strideAccRef.current >= stridePx) {
                        strideAccRef.current -= stridePx;
                        runFrameRef.current = (runFrameRef.current + 1) % RUN_FRAMES.length;
                    }
                    syncRunOpacity(true, runFrameRef.current);
                };

                // Keep non-active locomotion sprite strips cleanly hidden every frame
                if (spriteRef.current !== "walk") syncWalkOpacity(false, -1);
                if (spriteRef.current !== "run") syncRunOpacity(false, -1);

                // Continuous silky-smooth figure-8 flight spanning 100% of ENGINEER ("E" <-> "R")!
                if (beeVisibleRef.current) {
                    const bee = beeStateRef.current;
                    const prevX = bee.x;
                    const prevY = bee.y;
                    // ~11s full E -> R -> E roundtrip on desktop (~8.5s on mobile), never turns back early!
                    const sweepSpeed = isMobile ? 0.72 : 0.56;
                    bee.sweepT += dt * sweepSpeed;
                    bee.phase += dt * 6.8;
                    bee.wingAcc += dtMs;
                    if (bee.wingAcc >= 85) {
                        bee.wingAcc -= 85;
                        beeWingUpRef.current = !beeWingUpRef.current;
                        if (beeUpImgRef.current) beeUpImgRef.current.style.opacity = beeWingUpRef.current ? "1" : "0";
                        if (beeDownImgRef.current) beeDownImgRef.current.style.opacity = beeWingUpRef.current ? "0" : "1";
                    }
                    // Smoothly recover upward dodge boost after cat leaps
                    bee.dodgeY *= Math.pow(0.08, dt);

                    const pad = isMobile ? 16 : 26;
                    const wordCenter = (b.wordLeft + b.wordRight) / 2;
                    const halfSpan = Math.max(40, (b.wordRight - b.wordLeft) / 2 - pad);
                    bee.x = wordCenter + Math.sin(bee.sweepT) * halfSpan;

                    // Keep mobile flight ceiling cleanly above the 52px cat head (zero head-sprite overlap flicker!)
                    const baseLift = isMobile ? 76 : 78;
                    const waveAmp = isMobile ? 12 : 24;
                    bee.y =
                        b.topY -
                        (baseLift - Math.cos(bee.sweepT * 2) * waveAmp) +
                        Math.sin(bee.phase) * (isMobile ? 3.5 : 6) +
                        bee.dodgeY;

                    const dx = bee.x - prevX;
                    const dy = bee.y - prevY;
                    if (Math.abs(dx) > 0.15) {
                        const nbDir: 1 | -1 = dx >= 0 ? 1 : -1;
                        if (nbDir !== beeDirRef.current) {
                            beeDirRef.current = nbDir;
                            setBeeDir(nbDir);
                        }
                    }
                    const pitch = Math.max(-16, Math.min(16, (dy / Math.max(0.8, Math.abs(dx))) * 14));
                    if (beeEl) {
                        beeEl.style.transform = `translate3d(${bee.x.toFixed(1)}px, ${bee.y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${pitch.toFixed(1)}deg)`;
                        // Prevent awkward twin-bee overlap when the user's custom honeybee cursor is nearby
                        const cursorDist =
                            mouseRef.current.lastMoveAt > 0
                                ? Math.hypot(
                                      mouseRef.current.screenX - (b.screenLeft + bee.x),
                                      mouseRef.current.screenY - (b.screenTop + bee.y)
                                  )
                                : Infinity;
                        beeEl.style.opacity = cursorDist < 175 ? "0" : "1";
                    }
                } else if (beeEl) {
                    beeEl.style.opacity = "0";
                }

                // === STATE MACHINE ===
                if (act === "sleep-intro" || act === "wave-intro") {
                    posRef.current.x = b.rCenterX;
                    posRef.current.y = b.topY;
                    jumpRef.current.yOffset = 0;
                } else if (act === "bee-walk") {
                    const bee = beeStateRef.current;
                    // Full ENGINEER patrol range: far-left "E" all the way to far-right "R"!
                    const edgePad = isMobile ? 18 : Math.round(catHalf * 0.65);
                    const minX = b.wordLeft + edgePad;
                    const maxX = b.wordRight - edgePad;
                    const desiredX = Math.max(minX, Math.min(maxX, bee.x));
                    const dx = desiredX - posRef.current.x;
                    const dist = Math.abs(dx);
                    const walkSpeed = isMobile ? 96 : 195;
                    posRef.current.y = b.topY;
                    jumpRef.current.yOffset = 0;
                    jumpRef.current.cooldown -= dt;

                    const inOpenSky = isMobile
                        ? posRef.current.x < b.wordLeft + wordW * 0.28 || posRef.current.x > b.wordLeft + wordW * 0.68
                        : posRef.current.x < b.wordLeft + wordW * 0.30 || posRef.current.x > b.wordLeft + wordW * 0.66;

                    // Schmitt-trigger hysteresis stops mobile walk <-> crouch frame flip-flop flicker!
                    const isAlreadyCrouching = spriteRef.current === "crouch";
                    const walkThreshold = isAlreadyCrouching ? 34 : 12;

                    if (dist > walkThreshold) {
                        const stepX = Math.min(dist, walkSpeed * dt);
                        posRef.current.x += Math.sign(dx) * stepX;
                        const nextDir: 1 | -1 = dx >= 0 ? 1 : -1;
                        if (nextDir !== dirRef.current) {
                            dirRef.current = nextDir;
                            setDir(nextDir);
                        }
                        setSpriteSafe("walk");
                        advanceWalk(stepX);

                        if (Math.abs(posRef.current.x - lastPawRef.current.x) >= 44) {
                            lastPawRef.current = { ...posRef.current };
                            spawnPaw(posRef.current.x, posRef.current.y - 4, nextDir > 0 ? 90 : -90);
                        }
                    } else if (inOpenSky && jumpRef.current.cooldown <= 0) {
                        // Drop into low stalking crouch anticipation before swat-leaping!
                        const nextDir: 1 | -1 = bee.x >= posRef.current.x ? 1 : -1;
                        dirRef.current = nextDir;
                        setDir(nextDir);
                        crouchTimerRef.current = 0.44;
                        setSpriteSafe("crouch");
                        activityRef.current = "bee-crouch";
                    } else {
                        // Alert crouch watching the high bee with hysteresis dead-zone (zero rapid flip flicker!)
                        const diffBee = bee.x - posRef.current.x;
                        if (Math.abs(diffBee) > 12) {
                            const nextDir: 1 | -1 = diffBee >= 0 ? 1 : -1;
                            if (nextDir !== dirRef.current) { dirRef.current = nextDir; setDir(nextDir); }
                        }
                        setSpriteSafe("crouch");
                    }
                } else if (act === "bee-crouch") {
                    const bee = beeStateRef.current;
                    const diffBee = bee.x - posRef.current.x;
                    if (Math.abs(diffBee) > 12) {
                        const nextDir: 1 | -1 = diffBee >= 0 ? 1 : -1;
                        if (nextDir !== dirRef.current) { dirRef.current = nextDir; setDir(nextDir); }
                    }
                    setSpriteSafe("crouch");
                    crouchTimerRef.current -= dt;
                    if (crouchTimerRef.current <= 0) {
                        jumpRef.current.vy = isMobile ? -310 : -415;
                        jumpRef.current.yOffset = -2;
                        jumpRef.current.cooldown = 1.9 + Math.random() * 1.1;
                        setSpriteSafe("swat-up");
                        activityRef.current = "bee-leap";

                        // Bee cheekily bobs higher with sparkle while continuing its full E <-> R flight!
                        spawnSpark(bee.x, bee.y);
                        bee.dodgeY = isMobile ? -26 : -40;
                    }
                } else if (act === "bee-leap") {
                    const gravity = isMobile ? 880 : 1040;
                    const jp = jumpRef.current;
                    jp.yOffset += jp.vy * dt;
                    jp.vy += gravity * dt;
                    // Drift slightly toward jump direction for natural feline arc
                    const drift = dirRef.current * (isMobile ? 28 : 42) * dt;
                    posRef.current.x = Math.max(
                        b.wordLeft + catHalf,
                        Math.min(b.wordRight - catHalf, posRef.current.x + drift)
                    );
                    setSpriteSafe(jp.vy < 140 ? "swat-up" : "pounce");

                    if (jp.yOffset >= 0) {
                        jp.yOffset = 0;
                        jp.vy = 0;
                        setSpriteSafe("walk");
                        activityRef.current = "bee-walk";
                    }
                } else if (act === "mouse-chase") {
                    // Clamp target strictly inside Hero + viewport edges so cat never clips or leaves Hero!
                    const hr = getHeroRange(b);
                    const viewPad = isMobile ? 42 : 68;
                    const viewMinX = -b.screenLeft + viewPad;
                    const viewMaxX = window.innerWidth - b.screenLeft - viewPad;
                    const rawTargetX = mouseRef.current.screenX - b.screenLeft;
                    const rawTargetY = mouseRef.current.screenY - b.screenTop;
                    const targetX = Math.max(viewMinX, Math.min(viewMaxX, rawTargetX));
                    const targetY = Math.max(hr.minY, Math.min(hr.maxY, rawTargetY));
                    const dx = targetX - posRef.current.x;
                    const dy = targetY - posRef.current.y;
                    const dist = Math.hypot(dx, dy);
                    const mouseStoppedMs = now - mouseRef.current.lastMoveAt;
                    const stopDist = 112;

                    if (dist > (mouseStoppedMs > MOUSE_STOP_TO_POUNCE_MS ? stopDist : 58)) {
                        const step = Math.min(dist, 295 * dt);
                        posRef.current.x += (dx / dist) * step;
                        posRef.current.y += (dy / dist) * step;
                        const nextDir: 1 | -1 = dx >= 0 ? 1 : -1;
                        if (Math.abs(dx) > 4 && nextDir !== dirRef.current) {
                            dirRef.current = nextDir;
                            setDir(nextDir);
                        }
                        setSpriteSafe("run");
                        advanceRun(step);

                        if (Math.hypot(posRef.current.x - lastPawRef.current.x, posRef.current.y - lastPawRef.current.y) >= 44) {
                            lastPawRef.current = { ...posRef.current };
                            const angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
                            spawnPaw(posRef.current.x, posRef.current.y - 6, angle);
                        }
                    } else if (mouseStoppedMs > MOUSE_STOP_TO_POUNCE_MS) {
                        // Mouse stopped! Stalk & crouch before pouncing to "khap diye" grab it!
                        const nextDir: 1 | -1 = dx >= 0 ? 1 : -1;
                        dirRef.current = nextDir;
                        setDir(nextDir);
                        crouchTimerRef.current = 0.34;
                        setSpriteSafe("crouch");
                        activityRef.current = "mouse-crouch";
                    } else {
                        setSpriteSafe("crouch");
                    }
                } else if (act === "mouse-crouch") {
                    const hr = getHeroRange(b);
                    const viewPad = isMobile ? 42 : 68;
                    const viewMinX = -b.screenLeft + viewPad;
                    const viewMaxX = window.innerWidth - b.screenLeft - viewPad;
                    const beeTgt = getBeeScreenTarget();
                    const curX = Math.max(viewMinX, Math.min(viewMaxX, beeTgt.x - b.screenLeft));
                    const curY = Math.max(hr.minY, Math.min(hr.maxY, beeTgt.y - b.screenTop));
                    const dx = curX - posRef.current.x;
                    const dy = curY - posRef.current.y;
                    if (Math.hypot(dx, dy) > 148) {
                        // Cursor escaped while crouching — chase immediately!
                        activityRef.current = "mouse-chase";
                        setSpriteSafe("run");
                    } else {
                        if (Math.abs(dx) > 4) {
                            const nextDir: 1 | -1 = dx >= 0 ? 1 : -1;
                            if (nextDir !== dirRef.current) { dirRef.current = nextDir; setDir(nextDir); }
                        }
                        setSpriteSafe("crouch");
                        crouchTimerRef.current -= dt;
                        if (crouchTimerRef.current <= 0) {
                            const grabDir: 1 | -1 = curX >= posRef.current.x ? 1 : -1;
                            dirRef.current = grabDir;
                            setDir(grabDir);
                            const { pawX, pawY } = getGrabPawOffset(window.innerWidth);
                            pounceRef.current = {
                                startX: posRef.current.x,
                                startY: posRef.current.y,
                                endX: Math.max(viewMinX, Math.min(viewMaxX, curX - grabDir * pawX)),
                                endY: Math.max(hr.minY, Math.min(hr.maxY, curY + pawY)),
                                t: 0,
                                duration: 0.32,
                                height: 46,
                            };
                            setSpriteSafe("pounce");
                            activityRef.current = "mouse-pounce";
                        }
                    }
                } else if (act === "mouse-pounce") {
                    const pr = pounceRef.current;
                    pr.t = Math.min(1, pr.t + dt / pr.duration);
                    const ease = pr.t < 0.5 ? 2 * pr.t * pr.t : 1 - Math.pow(-2 * pr.t + 2, 2) / 2;
                    posRef.current.x = pr.startX + (pr.endX - pr.startX) * ease;
                    posRef.current.y = pr.startY + (pr.endY - pr.startY) * ease;
                    jumpRef.current.yOffset = -Math.sin(pr.t * Math.PI) * pr.height;
                    setSpriteSafe("pounce");

                    if (pr.t >= 1) {
                        jumpRef.current.yOffset = 0;
                        const hr = getHeroRange(b);
                        const viewPad = isMobile ? 42 : 68;
                        const viewMinX = -b.screenLeft + viewPad;
                        const viewMaxX = window.innerWidth - b.screenLeft - viewPad;
                        const beeTgt = getBeeScreenTarget();
                        const liveX = Math.max(viewMinX, Math.min(viewMaxX, beeTgt.x - b.screenLeft));
                        const liveY = Math.max(hr.minY, Math.min(hr.maxY, beeTgt.y - b.screenTop));
                        const { pawX, pawY } = getGrabPawOffset(window.innerWidth);
                        const actualPawX = posRef.current.x + dirRef.current * pawX;
                        const actualPawY = posRef.current.y - pawY;
                        const catchDist = Math.hypot(liveX - actualPawX, liveY - actualPawY);

                        if (catchDist <= GRAB_ESCAPE_DIST_PX + 18) {
                            // Snap exact outstretched paw squarely onto the rendered honeybee center!
                            posRef.current.x = Math.max(viewMinX, Math.min(viewMaxX, liveX - dirRef.current * pawX));
                            posRef.current.y = Math.max(hr.minY, Math.min(hr.maxY, liveY + pawY));
                            mouseRef.current.caughtAtX = mouseRef.current.screenX;
                            mouseRef.current.caughtAtY = mouseRef.current.screenY;
                            grabStartedAtRef.current = now;
                            spawnSpark(liveX, liveY);
                            setSpriteSafe("grab");
                            activityRef.current = "mouse-grab";
                        } else {
                            // User pulled the honeybee away mid-pounce — never freeze on empty air!
                            setSpriteSafe("run");
                            activityRef.current = "mouse-chase";
                        }
                    }
                } else if (act === "mouse-grab") {
                    const hr = getHeroRange(b);
                    const viewPad = isMobile ? 42 : 68;
                    const viewMinX = -b.screenLeft + viewPad;
                    const viewMaxX = window.innerWidth - b.screenLeft - viewPad;
                    const beeTgt = getBeeScreenTarget();
                    const liveX = Math.max(viewMinX, Math.min(viewMaxX, beeTgt.x - b.screenLeft));
                    const liveY = Math.max(hr.minY, Math.min(hr.maxY, beeTgt.y - b.screenTop));
                    const { pawX, pawY } = getGrabPawOffset(window.innerWidth);
                    const actualPawX = posRef.current.x + dirRef.current * pawX;
                    const actualPawY = posRef.current.y - pawY;
                    const catchDist = Math.hypot(liveX - actualPawX, liveY - actualPawY);
                    const heldMs = now - grabStartedAtRef.current;

                    if (catchDist > GRAB_ESCAPE_DIST_PX) {
                        // Honeybee escaped — chase straight to wherever it is now!
                        setSpriteSafe("run");
                        activityRef.current = "mouse-chase";
                    } else if (heldMs >= MAX_GRAB_MS) {
                        // Never stay stuck longer than 1.0s — release and return to ENGINEER bee play!
                        setSpriteSafe("walk");
                        activityRef.current = "mouse-return";
                    } else {
                        // Pin outstretched paw flush against honeybee every frame (zero drift!)
                        posRef.current.x = Math.max(viewMinX, Math.min(viewMaxX, liveX - dirRef.current * pawX));
                        posRef.current.y = Math.max(hr.minY, Math.min(hr.maxY, liveY + pawY));
                        setSpriteSafe("grab");
                        jumpRef.current.yOffset = 0;
                    }
                } else if (act === "mouse-return") {
                    const dx = b.rCenterX - posRef.current.x;
                    const dy = b.topY - posRef.current.y;
                    const dist = Math.hypot(dx, dy);
                    if (dist > 14) {
                        const step = Math.min(dist, 165 * dt);
                        posRef.current.x += (dx / dist) * step;
                        posRef.current.y += (dy / dist) * step;
                        const nextDir: 1 | -1 = dx >= 0 ? 1 : -1;
                        if (Math.abs(dx) > 4 && nextDir !== dirRef.current) {
                            dirRef.current = nextDir;
                            setDir(nextDir);
                        }
                        setSpriteSafe("walk");
                        advanceWalk(step);
                    } else {
                        posRef.current.x = b.rCenterX;
                        posRef.current.y = b.topY;
                        // NEVER sleeps again — immediately resumes playing with the ambient realistic honeybee!
                        startBeeHunt(b);
                    }
                }

                // Hard physical floor clamp: cat paws can NEVER cross below TechMarquee!
                let drawY = posRef.current.y + jumpRef.current.yOffset;
                if (mouseLayerRef.current) {
                    const hardRange = getHeroRange(b);
                    drawY = Math.min(hardRange.maxY, Math.max(hardRange.minY - 60, drawY));
                }
                catEl.style.transform = `translate3d(${posRef.current.x.toFixed(1)}px, ${drawY.toFixed(1)}px, 0) translate(-50%, -100%)`;
            }

            rafId = requestAnimationFrame(loop);
        };

        window.addEventListener("mousemove", onMouseMove, { passive: true });
        window.addEventListener("scroll", onScroll, { passive: true });
        rafId = requestAnimationFrame(loop);

        const timers = timersRef.current;
        return () => {
            cancelAnimationFrame(mountRaf);
            cancelAnimationFrame(rafId);
            window.removeEventListener("mousemove", onMouseMove);
            window.removeEventListener("scroll", onScroll);
            clearSeqTimers();
            timers.forEach(clearTimeout);
        };
    }, []);

    const handleCatClick = () => {
        setHopping(false);
        requestAnimationFrame(() => setHopping(true));
        scheduleTimer(() => setHopping(false), 560);

        if (!hasAwakenedRef.current && sprite === "sleeping") {
            hasAwakenedRef.current = true;
            activityRef.current = "wave-intro";
            setSpriteSafe("waving");
            scheduleTimer(() => {
                if (activityRef.current === "wave-intro") {
                    activityRef.current = "bee-walk";
                    setBeeVisibleSafe(true);
                }
            }, WAKE_HOLD_MS);
        }
    };

    const isDark = mode === "dark";
    const rimIdle = isDark
        ? "drop-shadow(0 0 0.7px rgba(254, 243, 199, 0.50)) drop-shadow(0 0 11px rgba(245, 158, 11, 0.27))"
        : "drop-shadow(0 4px 8px rgba(15, 23, 42, 0.20))";
    const rimAction = isDark
        ? "drop-shadow(0 0 0.6px rgba(254, 243, 199, 0.48)) drop-shadow(0 0 10px rgba(245, 158, 11, 0.28))"
        : "drop-shadow(0 5px 9px rgba(15, 23, 42, 0.22))";
    const beeShadow = isDark
        ? "drop-shadow(0 0 12px rgba(251, 191, 36, 0.55)) drop-shadow(0 2px 5px rgba(0,0,0,0.45))"
        : "drop-shadow(0 4px 6px rgba(15, 23, 42, 0.24))";

    const isPerched = sprite === "sleeping" || sprite === "waving";
    const isSleeping = sprite === "sleeping";
    const isWaving = sprite === "waving";

    return (
        <div
            ref={stageRef}
            className="pointer-events-none absolute inset-0"
        >
            <style>{SCOPED_CSS}</style>

            {/* Fading amber paw-print trail */}
            {mounted &&
                paws.map((paw) => (
                    <svg
                        key={paw.id}
                        width="13"
                        height="13"
                        viewBox="0 0 12 12"
                        fill="#F59E0B"
                        aria-hidden="true"
                        className={`ec-paw pointer-events-none absolute left-0 top-0 ${
                            mouseLayer ? "z-[34]" : "z-[14] max-sm:z-[34]"
                        }`}
                        style={{
                            left: `${paw.x}px`,
                            top: `${paw.y}px`,
                            rotate: `${paw.angle}deg`,
                        }}
                    >
                        <circle cx="6" cy="8" r="2.6" />
                        <circle cx="2.7" cy="4.4" r="1.2" />
                        <circle cx="6" cy="3" r="1.2" />
                        <circle cx="9.3" cy="4.4" r="1.2" />
                    </svg>
                ))}

            {/* Golden sparkle burst on bee dodge / mouse "khap diye" grab */}
            {mounted &&
                sparks.map((s) => (
                    <span
                        key={s.id}
                        aria-hidden="true"
                        className={`ec-spark pointer-events-none absolute text-base font-bold text-[#FDE68A] ${
                            mouseLayer ? "z-[36]" : "z-[17] max-sm:z-[36]"
                        }`}
                        style={{
                            left: `${s.x}px`,
                            top: `${s.y}px`,
                            filter: "drop-shadow(0 0 8px #F59E0B)",
                        }}
                    >
                        ✦
                    </span>
                ))}

            {/* High-resolution realistic macro honeybee (flies naturally BEHIND portrait cutout alongside cat!) */}
            <div
                ref={beeRef}
                aria-hidden="true"
                className="pointer-events-none absolute left-0 top-0 z-[16] will-change-transform max-sm:z-[36]"
                style={{
                    opacity: 0,
                    transition: "opacity 280ms ease",
                }}
            >
                <div
                    className="relative h-[14px] w-[16px] transition-transform duration-150 sm:h-[24px] sm:w-[27px] 2xl:h-[28px] 2xl:w-[31px]"
                    style={{
                        transform: `translateZ(0) scaleX(${beeDir})`,
                        filter: beeShadow,
                        backfaceVisibility: "hidden",
                        WebkitBackfaceVisibility: "hidden",
                    }}
                >
                    <img
                        ref={beeUpImgRef}
                        src="/cat/bee-up.png"
                        alt=""
                        draggable={false}
                        decoding="sync"
                        loading="eager"
                        className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                        style={{
                            opacity: 1,
                            backfaceVisibility: "hidden",
                            WebkitBackfaceVisibility: "hidden",
                        }}
                    />
                    <img
                        ref={beeDownImgRef}
                        src="/cat/bee-down.png"
                        alt=""
                        draggable={false}
                        decoding="sync"
                        loading="eager"
                        className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                        style={{
                            opacity: 0,
                            backfaceVisibility: "hidden",
                            WebkitBackfaceVisibility: "hidden",
                        }}
                    />
                </div>
            </div>

            {/* Interactive 16-frame black cat companion — NEVER blocks clicks while chasing or patrolling! */}
            <div
                ref={catRef}
                className={`absolute left-0 top-0 will-change-transform ${
                    mouseLayer || !isPerched ? "pointer-events-none" : "pointer-events-auto"
                } ${mouseLayer ? "z-[35]" : "z-[15] max-sm:z-[35]"}`}
                style={{ opacity: mounted ? 1 : 0 }}
            >
                <button
                    type="button"
                    onClick={handleCatClick}
                    aria-label="Interactive black cat companion on ENGINEER — plays with honeybee and pounces on cursor"
                    className={`relative block cursor-pointer select-none bg-transparent p-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B] ${
                        hopping ? "ec-hop" : ""
                    }`}
                >
                    {/* PERCHED STAGE (one-time Sleep -> smooth Wave "Hi! 👋" dead-center on "R") */}
                    <div
                        className="ec-morph relative h-[50px] w-[72px] sm:h-[64px] sm:w-[90px] lg:h-[74px] lg:w-[106px] 2xl:h-[82px] 2xl:w-[122px]"
                        style={{
                            display: isPerched ? "block" : "none",
                            opacity: isPerched ? 1 : 0,
                        }}
                    >
                        {/* Delayed spring-pop "Hi! 👋" speech pill */}
                        <span
                            role="status"
                            aria-hidden={!isWaving}
                            className="ec-morph pointer-events-none absolute bottom-[calc(100%-2px)] left-1/2 z-30 flex items-center whitespace-nowrap rounded-full border border-[#F59E0B]/80 bg-[#0b0f18]/95 px-2.5 py-0.5 font-heading text-[10px] font-bold tracking-[0.03em] text-[#FEF3C7] shadow-[0_0_18px_-3px_rgba(245,158,11,0.72)] sm:text-[11px] 2xl:px-3 2xl:text-[12px]"
                            style={{
                                opacity: isWaving ? 1 : 0,
                                transform: isWaving
                                    ? "translate(-50%, 0) scale(1)"
                                    : "translate(-50%, 10px) scale(0.76)",
                                transition: isWaving
                                    ? "opacity 360ms ease 290ms, transform 520ms cubic-bezier(0.34, 1.52, 0.64, 1) 260ms"
                                    : "opacity 220ms ease, transform 240ms ease",
                            }}
                        >
                            Hi! 👋
                            <span
                                aria-hidden="true"
                                className="absolute -bottom-[4.5px] left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 border-b border-r border-[#F59E0B]/80 bg-[#0b0f18]/95"
                            />
                        </span>

                        {/* Floating zZ (only during initial sleep) */}
                        <span
                            aria-hidden="true"
                            className="ec-morph pointer-events-none absolute bottom-[58%] right-[2px] z-30 flex items-start font-poster font-extrabold leading-none text-[#F59E0B] sm:bottom-[60%] sm:right-[4px]"
                            style={{
                                textShadow: isDark
                                    ? "0 0 12px rgba(245,158,11,0.85)"
                                    : "0 1px 6px rgba(217,119,6,0.45)",
                                opacity: isSleeping ? 1 : 0,
                                transform: isSleeping ? "translateY(0) scale(1)" : "translateY(-10px) scale(0.7)",
                                transition: "opacity 260ms ease, transform 280ms ease",
                            }}
                        >
                            <span className="ec-z-1 text-[10px] sm:text-[13px] 2xl:text-[15px]">z</span>
                            <span className="ec-z-2 -ml-0.5 -mt-1 text-[7px] opacity-80 sm:text-[9px] 2xl:text-[11px]">Z</span>
                        </span>

                        {/* Sleeping sprite */}
                        <div
                            className="ec-morph pointer-events-none absolute bottom-0 left-1/2 origin-bottom"
                            style={{
                                opacity: isSleeping ? 1 : 0,
                                transform: isSleeping ? "translate(-50%, 0) scale(1, 1)" : "translate(-50%, 3px) scale(1.06, 0.78)",
                                transition: "opacity 360ms ease, transform 400ms cubic-bezier(0.4, 0, 0.2, 1)",
                            }}
                        >
                            <div className="ec-sleep-breathe">
                                <img
                                    src="/cat/idle-1.png"
                                    alt="Sleeping black cat"
                                    draggable={false}
                                    className="block h-auto w-[50px] max-w-none sm:w-[64px] lg:w-[76px] 2xl:w-[86px]"
                                    style={{ filter: rimIdle }}
                                />
                            </div>
                        </div>

                        {/* Waving sprite */}
                        <div
                            className="ec-morph pointer-events-none absolute bottom-0 left-1/2 origin-bottom"
                            style={{
                                opacity: isWaving ? 1 : 0,
                                transform: isWaving ? "translate(-54.5%, 0) scale(1, 1)" : "translate(-54.5%, 10px) scale(0.92, 0.72)",
                                transition: "opacity 460ms cubic-bezier(0.22, 1, 0.36, 1) 70ms, transform 640ms cubic-bezier(0.34, 1.36, 0.64, 1) 60ms",
                            }}
                        >
                            <div className="ec-wave-sway">
                                <img
                                    src="/cat/idle-2.png"
                                    alt="Black cat waking up and waving Hi"
                                    draggable={false}
                                    className="block h-auto w-[42px] max-w-none sm:w-[54px] lg:w-[62px] 2xl:w-[70px]"
                                    style={{ filter: rimIdle }}
                                />
                            </div>
                        </div>
                    </div>

                    {/* ACTIVE ACTION & LOCOMOTION STAGE (single parent GPU filter eliminates 12x mobile tile thrash!) */}
                    <div
                        className="relative h-[52px] w-[78px] sm:h-[66px] sm:w-[98px] lg:h-[76px] lg:w-[114px] 2xl:h-[86px] 2xl:w-[130px]"
                        style={{
                            display: !isPerched ? "block" : "none",
                            transform: `translateZ(0) scaleX(${dir})`,
                            filter: rimAction,
                            backfaceVisibility: "hidden",
                            WebkitBackfaceVisibility: "hidden",
                        }}
                    >
                        {/* 4-frame distance-synced WALK cycle (direct ref opacity, zero re-render!) */}
                        {WALK_FRAMES.map((src, idx) => (
                            <img
                                key={src}
                                ref={(el) => {
                                    walkImgRefs.current[idx] = el;
                                }}
                                src={src}
                                alt={idx === 0 ? "Walking black cat" : ""}
                                aria-hidden={sprite !== "walk"}
                                draggable={false}
                                decoding="sync"
                                loading="eager"
                                className="pointer-events-none absolute inset-0 h-full w-full object-contain object-bottom"
                                style={{
                                    opacity: sprite === "walk" && idx === 0 ? 1 : 0,
                                    backfaceVisibility: "hidden",
                                    WebkitBackfaceVisibility: "hidden",
                                }}
                            />
                        ))}

                        {/* 4-frame distance-synced SPRINT cycle (direct ref opacity, zero re-render!) */}
                        {RUN_FRAMES.map((src, idx) => (
                            <img
                                key={src}
                                ref={(el) => {
                                    runImgRefs.current[idx] = el;
                                }}
                                src={src}
                                alt=""
                                aria-hidden={sprite !== "run"}
                                draggable={false}
                                decoding="sync"
                                loading="eager"
                                className="pointer-events-none absolute inset-0 h-full w-full object-contain object-bottom"
                                style={{
                                    opacity: sprite === "run" && idx === 0 ? 1 : 0,
                                    backfaceVisibility: "hidden",
                                    WebkitBackfaceVisibility: "hidden",
                                }}
                            />
                        ))}

                        {/* Stalking Crouch / Pre-pounce wiggle */}
                        <img
                            src="/cat/action-crouch.png"
                            alt=""
                            aria-hidden={sprite !== "crouch"}
                            draggable={false}
                            decoding="sync"
                            loading="eager"
                            className={`pointer-events-none absolute bottom-0 left-1/2 h-auto w-[86%] -translate-x-1/2 object-contain object-bottom ${
                                sprite === "crouch" ? "ec-wiggle" : ""
                            }`}
                            style={{
                                opacity: sprite === "crouch" ? 1 : 0,
                            }}
                        />

                        {/* Vertical Upward Bee-Swat Leap */}
                        <img
                            src="/cat/action-swat-up.png"
                            alt=""
                            aria-hidden={sprite !== "swat-up"}
                            draggable={false}
                            decoding="sync"
                            loading="eager"
                            className="pointer-events-none absolute bottom-0 left-1/2 h-[112%] w-auto max-w-none -translate-x-1/2 object-contain object-bottom"
                            style={{
                                opacity: sprite === "swat-up" ? 1 : 0,
                            }}
                        />

                        {/* Forward Diving Pounce Arc */}
                        <img
                            src="/cat/action-pounce.png"
                            alt=""
                            aria-hidden={sprite !== "pounce"}
                            draggable={false}
                            decoding="sync"
                            loading="eager"
                            className="pointer-events-none absolute bottom-0 left-1/2 h-auto w-[106%] max-w-none -translate-x-1/2 object-contain object-bottom"
                            style={{
                                opacity: sprite === "pounce" ? 1 : 0,
                            }}
                        />

                        {/* Real "Khap Diye Dhora" Mouse Cursor Grab & Pin! */}
                        <img
                            src="/cat/action-grab.png"
                            alt=""
                            aria-hidden={sprite !== "grab"}
                            draggable={false}
                            decoding="sync"
                            loading="eager"
                            className="pointer-events-none absolute bottom-0 left-1/2 h-[96%] w-auto max-w-none -translate-x-1/2 object-contain object-bottom"
                            style={{
                                opacity: sprite === "grab" ? 1 : 0,
                            }}
                        />
                    </div>
                </button>
            </div>
        </div>
    );
}
