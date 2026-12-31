"use client";

import React, { useEffect, useRef } from "react";

const CODE_GLYPHS = [
    { id: "tag", text: "</>", title: "Markup & UI" },
    { id: "braces", text: "{ }", title: "Architecture" },
    { id: "arrow", text: "=>", title: "Clean Logic" },
    { id: "cli", text: ">_", title: "Systems & CLI" },
    { id: "logic", text: "&&", title: "Full-Stack Flow" },
    { id: "bin", text: "01", title: "Binary Precision" },
    { id: "fn", text: "fn()", title: "Functions" },
    { id: "api", text: "API", title: "REST & Server APIs" },
    { id: "paren", text: "( )", title: "Composition" },
    { id: "comment", text: "//", title: "Clean Comments" },
];

const RADIANS_PER_SEC = (Math.PI * 2) / 34; // 1 full calm revolution every 34s

export default function HeroTechOrbit() {
    const circleRef = useRef<HTMLDivElement>(null);
    const glyphRefs = useRef<(HTMLDivElement | null)[]>([]);
    const dotRefs = useRef<(HTMLSpanElement | null)[]>([]);

    useEffect(() => {
        const circle = circleRef.current;
        if (!circle) return;

        const prefersReduced =
            typeof window !== "undefined" &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        let rafId = 0;
        let lastTime = performance.now();
        let angle = 0;
        let cachedRadius = circle.clientWidth / 2;
        let inView = true;
        const count = CODE_GLYPHS.length;

        const paint = (a: number) => {
            const radius = cachedRadius;
            const deg = (a * 180) / Math.PI;

            // Rotate ONLY the empty dashed border ring; glyphs & dots use pure x,y so they NEVER tilt
            circle.style.transform = `rotate(${deg.toFixed(2)}deg)`;

            for (let i = 0; i < count; i++) {
                const theta = a + (i * Math.PI * 2) / count - Math.PI / 2;
                const gx = Math.cos(theta) * radius;
                const gy = Math.sin(theta) * radius;
                const glyphEl = glyphRefs.current[i];
                if (glyphEl) {
                    glyphEl.style.transform = `translate3d(${gx.toFixed(1)}px, ${gy.toFixed(1)}px, 0) translate(-50%, -50%)`;
                }

                const dotTheta = theta + Math.PI / count;
                const dx = Math.cos(dotTheta) * radius;
                const dy = Math.sin(dotTheta) * radius;
                const dotEl = dotRefs.current[i];
                if (dotEl) {
                    dotEl.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) translate(-50%, -50%)`;
                }
            }
        };

        paint(angle);

        const onResize = () => {
            cachedRadius = circle.clientWidth / 2;
            paint(angle);
        };
        window.addEventListener("resize", onResize, { passive: true });

        const ro =
            typeof ResizeObserver !== "undefined"
                ? new ResizeObserver(onResize)
                : null;
        ro?.observe(circle);

        if (prefersReduced) {
            return () => {
                window.removeEventListener("resize", onResize);
                ro?.disconnect();
            };
        }

        // Pause rAF loop completely when scrolled past Hero!
        const io =
            typeof IntersectionObserver !== "undefined"
                ? new IntersectionObserver(
                      ([entry]) => {
                          inView = entry.isIntersecting;
                          if (inView) lastTime = performance.now();
                      },
                      { threshold: 0.02 }
                  )
                : null;
        io?.observe(circle);

        const tick = (now: number) => {
            if (inView) {
                const dt = Math.min(0.05, (now - lastTime) / 1000);
                lastTime = now;
                angle += dt * RADIANS_PER_SEC;
                paint(angle);
            }
            rafId = requestAnimationFrame(tick);
        };

        rafId = requestAnimationFrame(tick);
        return () => {
            cancelAnimationFrame(rafId);
            window.removeEventListener("resize", onResize);
            ro?.disconnect();
            io?.disconnect();
        };
    }, []);

    return (
        <div
            aria-hidden="true"
            className="hero-orbit-stage pointer-events-none absolute left-1/2 top-[48%] z-[8] -translate-x-1/2 -translate-y-1/2 p-[20px] sm:p-[24px]"
            style={{
                maskImage:
                    "linear-gradient(to bottom, black 0%, black 66%, transparent 90%)",
                WebkitMaskImage:
                    "linear-gradient(to bottom, black 0%, black 66%, transparent 90%)",
            }}
        >
            <div className="relative flex h-full w-full items-center justify-center">
                {/* Rotating empty dashed border ring (no rotated children!) */}
                <div
                    ref={circleRef}
                    className="h-full w-full rounded-full border border-dashed border-[var(--border-hover)]/70 will-change-transform"
                />

                {/* 10 Upright Code Glyphs + 10 Constellation Micro-Dots locked to exact x,y (0deg rotation forever!) */}
                {CODE_GLYPHS.map((glyph, idx) => (
                        <React.Fragment key={glyph.id}>
                            <span
                                ref={(el) => {
                                    dotRefs.current[idx] = el;
                                }}
                                className="absolute left-1/2 top-1/2 h-1.5 w-1.5 rounded-full bg-[var(--accent)] opacity-80 shadow-[0_0_8px_var(--accent)] will-change-transform"
                                style={{
                                    left: "50%",
                                    top: "50%",
                                    transform: "translate(-50%, -50%)",
                                }}
                            />
                            <div
                                ref={(el) => {
                                    glyphRefs.current[idx] = el;
                                }}
                                title={glyph.title}
                                className="absolute left-1/2 top-1/2 flex h-7 min-w-[34px] items-center justify-center rounded-full border border-[var(--accent)]/40 bg-[var(--bg-card-solid)] px-2 font-poster text-[8.5px] font-bold tracking-[0.06em] text-accent shadow-[0_0_12px_-4px_var(--accent-glow)] will-change-transform sm:h-8 sm:min-w-[40px] sm:px-2.5 sm:text-[9.5px] 2xl:h-9 2xl:min-w-[44px] 2xl:text-[10.5px]"
                                style={{
                                    left: "50%",
                                    top: "50%",
                                    transform: "translate(-50%, -50%)",
                                }}
                            >
                                {glyph.text}
                            </div>
                        </React.Fragment>
                ))}
            </div>
        </div>
    );
}
