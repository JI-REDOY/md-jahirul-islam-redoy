"use client";

import React, { useEffect, useRef } from "react";
import { useTheme } from "@/context/ThemeContext";

function parseCssColorToRgb(
    raw: string,
    fallback: [number, number, number]
): [number, number, number] {
    const val = raw.trim();
    if (!val) return fallback;
    if (val.startsWith("#")) {
        const hex = val.slice(1);
        const full =
            hex.length === 3
                ? hex
                      .split("")
                      .map((c) => c + c)
                      .join("")
                : hex.slice(0, 6);
        if (full.length === 6) {
            const n = parseInt(full, 16);
            if (!Number.isNaN(n)) {
                return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
            }
        }
    }
    const m = val.match(/rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
    if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
    return fallback;
}

interface Ripple {
    x: number;
    y: number;
    r: number;
    amp: number;
    speed: number;
    width: number;
}

// Monotonic circular water-parting constants (zero fold-over, pure round hollow!)
const EFFECT_RADIUS = 102;
const HOLE_CORE = 26; // crisp compact perfectly-round ~26px hollow water opening
const FALLOFF_SQ = 2 * 40 * 40;
const WAKE_STRENGTH = 0.95; // gentle trailing fluid pull along pointer direction
const SPRING_K = 0.056; // soft water elasticity
const DAMPING = 0.85; // graceful silky 1-2 gentle liquid slosh settle
const BASE_DOT_R = 0.48; // fine velvet micro-dust ("kuti kuti")
const MAX_RIPPLES = 4;

/**
 * Full-screen high-density hex-staggered hydrodynamic dot field.
 * Displaces dots relative to their rest coordinates via a Gaussian
 * fluid-parting field + dipole wake + damped spring inertia + traveling
 * surface ripples (zero clumping wall, true water feel at 60fps).
 */
export default function InteractiveMicroDots() {
    const { mode, color } = useTheme();
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const themeRef = useRef<{
        isDark: boolean;
        accent: [number, number, number];
        base: [number, number, number];
        redraw: () => void;
    }>({
        isDark: true,
        accent: [244, 244, 245],
        base: [228, 228, 231],
        redraw: () => {},
    });

    useEffect(() => {
        const timer = window.setTimeout(() => {
            const isDark = mode === "dark";
            const cs = getComputedStyle(document.documentElement);
            const accentVar = cs.getPropertyValue("--accent");
            const inkVar = cs.getPropertyValue("--text-primary");
            const fallbackAccent: [number, number, number] = isDark
                ? [244, 244, 245]
                : [17, 17, 19];
            const fallbackBase: [number, number, number] = isDark
                ? [228, 228, 231]
                : [17, 17, 19];
            themeRef.current.isDark = isDark;
            themeRef.current.accent = parseCssColorToRgb(accentVar, fallbackAccent);
            themeRef.current.base = parseCssColorToRgb(inkVar, fallbackBase);
            themeRef.current.redraw();
        }, 40);
        return () => window.clearTimeout(timer);
    }, [mode, color]);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const isFine = window.matchMedia("(pointer: fine)").matches;

        let width = 0;
        let height = 0;
        let dpr = 1;
        let hdrBottom = 86;
        let spacing = 9;
        let cols = 0;
        let rows = 0;
        let count = 0;

        // Offscreen cached static grid -> 1 GPU blit per frame + dirty-set simulation (~30x faster!)
        const staticCanvas = document.createElement("canvas");
        const staticCtx = staticCanvas.getContext("2d");

        let ox = new Float32Array(0);
        let oy = new Float32Array(0);
        let px = new Float32Array(0);
        let py = new Float32Array(0);
        let vx = new Float32Array(0);
        let vy = new Float32Array(0);
        let activeMask = new Uint8Array(0);
        let activeList: number[] = [];

        const b0: number[] = [];
        const b1: number[] = [];
        const b2: number[] = [];
        const b3: number[] = [];

        let mouseX = -9999;
        let mouseY = -9999;
        let smoothX = -9999;
        let smoothY = -9999;
        let prevMouseX = -9999;
        let prevMouseY = -9999;
        let mvx = 0;
        let mvy = 0;
        let presence = 0; // smoothly fades 0 -> 1 on enter, 1 -> 0 on leave!
        let mouseInside = false;
        let lastRippleSpawn = 0;
        const ripples: Ripple[] = [];

        let rafId = 0;
        let running = false;

        const paintStaticGrid = () => {
            if (!staticCtx || width <= 0 || height <= 0) return;
            const { isDark, base } = themeRef.current;
            const [br, bg, bb] = base;
            const baseAlpha = isDark ? 0.18 : 0.14;
            const baseSize = BASE_DOT_R * 2;
            staticCanvas.width = canvas.width;
            staticCanvas.height = canvas.height;
            staticCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
            staticCtx.clearRect(0, 0, width, height);
            staticCtx.fillStyle = `rgba(${br}, ${bg}, ${bb}, ${baseAlpha})`;
            staticCtx.beginPath();
            for (let i = 0; i < count; i++) {
                staticCtx.rect(ox[i] - BASE_DOT_R, oy[i] - BASE_DOT_R, baseSize, baseSize);
            }
            staticCtx.fill();
        };

        const buildGrid = () => {
            width = window.innerWidth;
            height = window.innerHeight;
            dpr = Math.min(1.25, window.devicePixelRatio || 1);
            const hdr = document.querySelector("header");
            hdrBottom = hdr ? hdr.getBoundingClientRect().bottom : 86;
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            canvas.style.width = `${width}px`;
            canvas.style.height = `${height}px`;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            spacing = width < 768 ? 14 : 9;
            rows = Math.ceil(height / spacing) + 2;
            cols = Math.ceil(width / spacing) + 2;
            const tmpX: number[] = [];
            const tmpY: number[] = [];

            for (let r = 0; r < rows; r++) {
                const y = r * spacing + spacing * 0.5;
                const xOff = (r % 2) * (spacing * 0.5);
                for (let c = 0; c < cols; c++) {
                    const x = c * spacing + spacing * 0.5 + xOff;
                    tmpX.push(x);
                    tmpY.push(y);
                }
            }

            count = tmpX.length;
            ox = Float32Array.from(tmpX);
            oy = Float32Array.from(tmpY);
            px = Float32Array.from(tmpX);
            py = Float32Array.from(tmpY);
            vx = new Float32Array(count);
            vy = new Float32Array(count);
            activeMask = new Uint8Array(count);
            activeList = [];
            paintStaticGrid();
        };

        const activateDot = (idx: number) => {
            if (idx < 0 || idx >= count || activeMask[idx] === 1) return;
            activeMask[idx] = 1;
            activeList.push(idx);
        };

        const activateRegion = (cx: number, cy: number, radiusPx: number) => {
            const rMin = Math.max(0, Math.floor((cy - radiusPx) / spacing));
            const rMax = Math.min(rows - 1, Math.ceil((cy + radiusPx) / spacing));
            const cMin = Math.max(0, Math.floor((cx - radiusPx) / spacing) - 1);
            const cMax = Math.min(cols - 1, Math.ceil((cx + radiusPx) / spacing) + 1);
            for (let r = rMin; r <= rMax; r++) {
                const rowBase = r * cols;
                for (let c = cMin; c <= cMax; c++) {
                    activateDot(rowBase + c);
                }
            }
        };

        const spawnRipple = (x: number, y: number, amp: number, speed = 5.2, widthPx = 56) => {
            if (ripples.length >= MAX_RIPPLES) ripples.shift();
            ripples.push({ x, y, r: 6, amp, speed, width: widthPx });
        };

        const renderFrame = (simulate: boolean) => {
            const { isDark, accent, base } = themeRef.current;
            const [ar, ag, ab] = accent;
            const [br, bg, bb] = base;
            const baseAlpha = isDark ? 0.18 : 0.14;
            const baseSize = BASE_DOT_R * 2;

            // Fast blit of cached static grid (1 GPU draw instead of 40,000 rects!)
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            if (staticCanvas.width > 0 && staticCanvas.height > 0) {
                ctx.drawImage(staticCanvas, 0, 0);
            }
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            if (!simulate) return false;

            // Fluidly ease cursor position & fade presence in/out
            const targetPresence = mouseInside && mouseX > -500 ? 1 : 0;
            presence += (targetPresence - presence) * (targetPresence > presence ? 0.16 : 0.08);
            if (presence < 0.005) presence = 0;

            if (targetPresence === 1) {
                if (smoothX < -500) {
                    smoothX = mouseX;
                    smoothY = mouseY;
                } else {
                    smoothX += (mouseX - smoothX) * 0.24;
                    smoothY += (mouseY - smoothY) * 0.24;
                }
            }

            mvx *= 0.84;
            mvy *= 0.84;
            const speedMag = Math.hypot(mvx, mvy);

            // Advance expanding surface water ripples
            for (let ri = ripples.length - 1; ri >= 0; ri--) {
                const rp = ripples[ri];
                rp.r += rp.speed;
                rp.amp *= 0.962;
                if (rp.amp < 0.35 || rp.r > Math.hypot(width, height) * 0.85) {
                    ripples.splice(ri, 1);
                }
            }

            const hasCursor = presence > 0.005 && smoothX > -500;
            const hasRipples = ripples.length > 0;
            const R = EFFECT_RADIUS;
            const R2 = R * R;

            // Only wake up dots inside active cursor circle / ripple bands
            if (hasCursor) {
                activateRegion(smoothX, smoothY, R + 8);
            }
            if (hasRipples) {
                for (let ri = 0; ri < ripples.length; ri++) {
                    const rp = ripples[ri];
                    const outer = rp.r + rp.width;
                    const inner = Math.max(0, rp.r - rp.width);
                    const rMin = Math.max(0, Math.floor((rp.y - outer) / spacing));
                    const rMax = Math.min(rows - 1, Math.ceil((rp.y + outer) / spacing));
                    const cMin = Math.max(0, Math.floor((rp.x - outer) / spacing) - 1);
                    const cMax = Math.min(cols - 1, Math.ceil((rp.x + outer) / spacing) + 1);
                    const outerSq = outer * outer;
                    const innerSq = inner * inner;
                    for (let r = rMin; r <= rMax; r++) {
                        const rowBase = r * cols;
                        const y = r * spacing + spacing * 0.5;
                        const dy2 = (y - rp.y) * (y - rp.y);
                        for (let c = cMin; c <= cMax; c++) {
                            const idx = rowBase + c;
                            const dx = ox[idx] - rp.x;
                            const d2 = dx * dx + dy2;
                            if (d2 <= outerSq && d2 >= innerSq) activateDot(idx);
                        }
                    }
                }
            }

            b0.length = 0;
            b1.length = 0;
            b2.length = 0;
            b3.length = 0;
            const calmRedraw: number[] = [];

            let anyActive = hasRipples || speedMag > 0.2 || (presence > 0 && presence < 0.995);
            let writeIdx = 0;

            // Update ONLY active displaced dots (~300–700 instead of 43,000!)
            for (let li = 0; li < activeList.length; li++) {
                const i = activeList[li];
                const hx = ox[i];
                const hy = oy[i];
                let tx = hx;
                let ty = hy;
                let glow = 0;

                if (hasCursor) {
                    const dx = hx - smoothX;
                    const dy = hy - smoothY;
                    const d2 = dx * dx + dy * dy;
                    if (d2 < R2 && d2 > 0.01) {
                        const d = Math.sqrt(d2);
                        const env = Math.exp(-d2 / FALLOFF_SQ) * presence;
                        const invD = 1 / d;

                        const coreShift = (Math.sqrt(d2 + HOLE_CORE * HOLE_CORE) - d) * env;
                        tx += dx * invD * coreShift;
                        ty += dy * invD * coreShift;

                        if (speedMag > 0.12) {
                            const wake = env * WAKE_STRENGTH;
                            tx += mvx * wake;
                            ty += mvy * wake;
                        }

                        glow = Math.max(glow, env * 0.92);
                    }
                }

                if (hasRipples) {
                    for (let ri = 0; ri < ripples.length; ri++) {
                        const rp = ripples[ri];
                        const rdx = hx - rp.x;
                        const rdy = hy - rp.y;
                        const dist = Math.hypot(rdx, rdy);
                        const band = dist - rp.r;
                        if (Math.abs(band) < rp.width && dist > 1) {
                            const env = 1 - Math.abs(band) / rp.width;
                            const smoothEnv = env * env;
                            const wave = Math.sin((band / rp.width) * Math.PI);
                            const shift = wave * smoothEnv * rp.amp;
                            tx += (rdx / dist) * shift;
                            ty += (rdy / dist) * shift;
                            glow = Math.max(glow, smoothEnv * Math.min(0.85, rp.amp * 0.045));
                        }
                    }
                }

                const x = px[i];
                const y = py[i];
                const nvx = (vx[i] + (tx - x) * SPRING_K) * DAMPING;
                const nvy = (vy[i] + (ty - y) * SPRING_K) * DAMPING;
                const nx = x + nvx;
                const ny = y + nvy;

                const dispFromHome = Math.abs(nx - hx) + Math.abs(ny - hy);
                const deltaTarget = Math.abs(tx - nx) + Math.abs(ty - ny);
                const velMag = Math.abs(nvx) + Math.abs(nvy);

                if (dispFromHome > 1.2) {
                    glow = Math.max(glow, Math.min(0.95, dispFromHome * 0.019));
                }

                if (deltaTarget > 0.06 || velMag > 0.05 || dispFromHome > 0.08) {
                    anyActive = true;
                    px[i] = nx;
                    py[i] = ny;
                    vx[i] = nvx;
                    vy[i] = nvy;
                    activeList[writeIdx++] = i;

                    // Erase resting dot from blitted static image
                    ctx.clearRect(hx - BASE_DOT_R - 0.6, hy - BASE_DOT_R - 0.6, baseSize + 1.2, baseSize + 1.2);

                    if (glow > 0.68) b3.push(nx, ny);
                    else if (glow > 0.42) b2.push(nx, ny);
                    else if (glow > 0.2) b1.push(nx, ny);
                    else if (glow > 0.06) b0.push(nx, ny);
                    else calmRedraw.push(nx, ny);
                } else {
                    px[i] = hx;
                    py[i] = hy;
                    vx[i] = 0;
                    vy[i] = 0;
                    activeMask[i] = 0;
                }
            }
            activeList.length = writeIdx;

            if (calmRedraw.length > 0) {
                ctx.fillStyle = `rgba(${br}, ${bg}, ${bb}, ${baseAlpha})`;
                ctx.beginPath();
                for (let k = 0; k < calmRedraw.length; k += 2) {
                    ctx.rect(calmRedraw[k] - BASE_DOT_R, calmRedraw[k + 1] - BASE_DOT_R, baseSize, baseSize);
                }
                ctx.fill();
            }

            const drawTier = (coords: number[], dotR: number, alpha: number) => {
                if (coords.length === 0) return;
                ctx.fillStyle = `rgba(${ar}, ${ag}, ${ab}, ${alpha.toFixed(3)})`;
                ctx.beginPath();
                for (let k = 0; k < coords.length; k += 2) {
                    const cx = coords[k];
                    const cy = coords[k + 1];
                    ctx.moveTo(cx + dotR, cy);
                    ctx.arc(cx, cy, dotR, 0, Math.PI * 2);
                }
                ctx.fill();
            };

            drawTier(b0, 0.54, isDark ? 0.26 : 0.22);
            drawTier(b1, 0.66, isDark ? 0.42 : 0.34);
            drawTier(b2, 0.8, isDark ? 0.62 : 0.5);
            drawTier(b3, 0.96, isDark ? 0.82 : 0.68);

            return anyActive;
        };

        const tick = () => {
            const active = renderFrame(!reduced && isFine);
            if (active) {
                rafId = requestAnimationFrame(tick);
            } else {
                running = false;
            }
        };

        const startLoop = () => {
            if (reduced || !isFine) {
                renderFrame(false);
                return;
            }
            if (!running) {
                running = true;
                rafId = requestAnimationFrame(tick);
            }
        };

        const onMouseMove = (e: MouseEvent) => {
            if (document.visibilityState !== "visible") return;
            // Pause hydrodynamic simulation while pointer is over the opaque fixed Navbar!
            if (e.clientY <= hdrBottom) {
                if (mouseInside) {
                    mouseInside = false;
                    prevMouseX = -9999;
                    prevMouseY = -9999;
                    startLoop();
                }
                return;
            }
            if (prevMouseX > -500) {
                const dx = Math.max(-32, Math.min(32, e.clientX - prevMouseX));
                const dy = Math.max(-32, Math.min(32, e.clientY - prevMouseY));
                mvx = mvx * 0.5 + dx * 0.5;
                mvy = mvy * 0.5 + dy * 0.5;

                const now = performance.now();
                const moveMag = Math.hypot(dx, dy);
                if (moveMag > 10 && now - lastRippleSpawn > 190) {
                    lastRippleSpawn = now;
                    spawnRipple(e.clientX, e.clientY, Math.min(10, moveMag * 0.45), 4.6, 42);
                }
            }
            prevMouseX = e.clientX;
            prevMouseY = e.clientY;
            mouseX = e.clientX;
            mouseY = e.clientY;
            mouseInside = true;
            startLoop();
        };

        const onMouseDown = (e: MouseEvent) => {
            if (reduced || !isFine || e.clientY <= hdrBottom) return;
            spawnRipple(e.clientX, e.clientY, 16, 5.2, 48);
            startLoop();
        };

        const onMouseLeave = () => {
            mouseInside = false;
            prevMouseX = -9999;
            prevMouseY = -9999;
            startLoop();
        };

        const onResize = () => {
            buildGrid();
            startLoop();
        };

        themeRef.current.redraw = () => {
            paintStaticGrid();
            if (!running) renderFrame(false);
        };

        buildGrid();
        renderFrame(false);

        if (isFine && !reduced) {
            window.addEventListener("mousemove", onMouseMove, { passive: true });
            window.addEventListener("mousedown", onMouseDown, { passive: true });
            document.addEventListener("mouseleave", onMouseLeave);
        }
        window.addEventListener("resize", onResize, { passive: true });

        return () => {
            cancelAnimationFrame(rafId);
            window.removeEventListener("mousemove", onMouseMove);
            window.removeEventListener("mousedown", onMouseDown);
            document.removeEventListener("mouseleave", onMouseLeave);
            window.removeEventListener("resize", onResize);
        };
    }, []);

    return (
        <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 h-full w-full"
        />
    );
}
