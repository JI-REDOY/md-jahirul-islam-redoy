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
        const raf = requestAnimationFrame(() => {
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
        });
        return () => cancelAnimationFrame(raf);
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
        let count = 0;

        let ox = new Float32Array(0);
        let oy = new Float32Array(0);
        let px = new Float32Array(0);
        let py = new Float32Array(0);
        let vx = new Float32Array(0);
        let vy = new Float32Array(0);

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

        const buildGrid = () => {
            width = window.innerWidth;
            height = window.innerHeight;
            dpr = Math.min(2, window.devicePixelRatio || 1);
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            canvas.style.width = `${width}px`;
            canvas.style.height = `${height}px`;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            const spacing = width < 768 ? 10 : 7;
            const rows = Math.ceil(height / spacing) + 2;
            const cols = Math.ceil(width / spacing) + 2;
            const tmpX: number[] = [];
            const tmpY: number[] = [];

            for (let r = 0; r < rows; r++) {
                const y = r * spacing + spacing * 0.5;
                if (y > height + 4) break;
                const xOff = (r % 2) * (spacing * 0.5);
                for (let c = 0; c < cols; c++) {
                    const x = c * spacing + spacing * 0.5 + xOff;
                    if (x > width + 4) break;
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

            // Fluidly ease cursor position & fade presence in/out
            const targetPresence = simulate && mouseInside && mouseX > -500 ? 1 : 0;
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

            const hasCursor = simulate && presence > 0.005 && smoothX > -500;
            const hasRipples = simulate && ripples.length > 0;
            const R = EFFECT_RADIUS;
            const R2 = R * R;

            b0.length = 0;
            b1.length = 0;
            b2.length = 0;
            b3.length = 0;

            let anyActive = hasRipples || speedMag > 0.2 || (presence > 0 && presence < 0.995);

            ctx.clearRect(0, 0, width, height);

            // Pass 1: ALL calm resting micro-dots via ultra-fast fillRect batch
            const baseSize = BASE_DOT_R * 2;
            ctx.fillStyle = `rgba(${br}, ${bg}, ${bb}, ${baseAlpha})`;
            ctx.beginPath();

            for (let i = 0; i < count; i++) {
                const hx = ox[i];
                const hy = oy[i];
                let tx = hx;
                let ty = hy;
                let glow = 0;

                if (simulate) {
                    // 1. Monotonic circular potential-flow parting: r' = sqrt(r² + c²) -> 100% ROUND, zero star fold!
                    if (hasCursor) {
                        const dx = hx - smoothX;
                        const dy = hy - smoothY;
                        const d2 = dx * dx + dy * dy;
                        if (d2 < R2 && d2 > 0.01) {
                            const d = Math.sqrt(d2);
                            const env = Math.exp(-d2 / FALLOFF_SQ) * presence;
                            const invD = 1 / d;

                            // Strictly monotonic radial opening -> smooth uniform circle (no hex pinch!)
                            const coreShift = (Math.sqrt(d2 + HOLE_CORE * HOLE_CORE) - d) * env;
                            tx += dx * invD * coreShift;
                            ty += dy * invD * coreShift;

                            // Gentle hydrodynamic directional wake when gliding
                            if (speedMag > 0.12) {
                                const wake = env * WAKE_STRENGTH;
                                tx += mvx * wake;
                                ty += mvy * wake;
                            }

                            glow = Math.max(glow, env * 0.92);
                        }
                    }

                    // 2. Traveling circular surface ripples (pond wave ring!)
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

                    // 3. Soft liquid spring tracking target (tx, ty) with gentle natural slosh!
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
                    } else {
                        px[i] = hx;
                        py[i] = hy;
                        vx[i] = 0;
                        vy[i] = 0;
                    }

                    const dxDraw = px[i];
                    const dyDraw = py[i];
                    if (glow > 0.68) {
                        b3.push(dxDraw, dyDraw);
                    } else if (glow > 0.42) {
                        b2.push(dxDraw, dyDraw);
                    } else if (glow > 0.2) {
                        b1.push(dxDraw, dyDraw);
                    } else if (glow > 0.06) {
                        b0.push(dxDraw, dyDraw);
                    } else {
                        ctx.rect(dxDraw - BASE_DOT_R, dyDraw - BASE_DOT_R, baseSize, baseSize);
                    }
                } else {
                    ctx.rect(hx - BASE_DOT_R, hy - BASE_DOT_R, baseSize, baseSize);
                }
            }
            ctx.fill();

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

            // Pass 2–5: seamless graduated water sheen glow (zero harsh ring!)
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
            if (reduced || !isFine) return;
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
