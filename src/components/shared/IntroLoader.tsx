"use client";

import React, { useState, useEffect, useRef } from "react";

const INTRO_SEEN_KEY = "jir_intro_seen_v1";

const IntroLoader = () => {
    const [show, setShow] = useState(true);
    const [phase, setPhase] = useState<"enter" | "slide" | "fade">("enter");
    const [logoStyle, setLogoStyle] = useState<React.CSSProperties>({});
    const [logoReady, setLogoReady] = useState(false);

    const logoRef = useRef<HTMLDivElement>(null);
    const darkImgRef = useRef<HTMLImageElement>(null);
    const startedHereRef = useRef(false);

    useEffect(() => {
        if (darkImgRef.current?.complete) {
            const raf = requestAnimationFrame(() => setLogoReady(true));
            return () => cancelAnimationFrame(raf);
        }
    }, []);

    useEffect(() => {
        let alreadySeen = false;
        try {
            alreadySeen = window.sessionStorage.getItem(INTRO_SEEN_KEY) === "1";
        } catch {
            alreadySeen = false;
        }

        const prefersReduced = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;

        if ((alreadySeen && !startedHereRef.current) || prefersReduced) {
            const raf = requestAnimationFrame(() => setShow(false));
            return () => cancelAnimationFrame(raf);
        }

        // Guard React 19 StrictMode double-mount so the first tab load always completes its flight into the Navbar!
        startedHereRef.current = true;

        let fadeTimer: ReturnType<typeof setTimeout> | undefined;
        let hideTimer: ReturnType<typeof setTimeout> | undefined;

        const enterTimer = setTimeout(() => {
            requestAnimationFrame(() => {
                const navImg = document.querySelector(
                    "[data-navbar-logo-img]"
                ) as HTMLElement | null;

                if (navImg && logoRef.current) {
                    const navRect = navImg.getBoundingClientRect();
                    const introRect = logoRef.current.getBoundingClientRect();

                    if (navRect.width > 0 && introRect.width > 0) {
                        const scale = navRect.width / introRect.width;
                        const deltaX =
                            navRect.left +
                            navRect.width / 2 -
                            (introRect.left + introRect.width / 2);
                        const deltaY =
                            navRect.top +
                            navRect.height / 2 -
                            (introRect.top + introRect.height / 2);

                        const nextTransform = `translate3d(${deltaX.toFixed(1)}px, ${deltaY.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
                        logoRef.current.style.transformOrigin = "center center";
                        logoRef.current.style.transform = nextTransform;
                        setLogoStyle({
                            transform: nextTransform,
                            transformOrigin: "center center",
                        });
                    }
                }

                setPhase("slide");

                // Mark as seen only AFTER the logo lands in the Navbar so StrictMode never kills the intro!
                fadeTimer = setTimeout(() => {
                    try {
                        window.sessionStorage.setItem(INTRO_SEEN_KEY, "1");
                    } catch {
                        // ignore private storage restrictions
                    }
                    setPhase("fade");
                }, 740);

                hideTimer = setTimeout(() => {
                    document.documentElement.classList.add("intro-seen");
                    setShow(false);
                }, 1090);
            });
        }, 680);

        return () => {
            clearTimeout(enterTimer);
            if (fadeTimer) clearTimeout(fadeTimer);
            if (hideTimer) clearTimeout(hideTimer);
        };
    }, []);

    if (!show) return null;

    return (
        <div
            onClick={() => {
                try {
                    window.sessionStorage.setItem(INTRO_SEEN_KEY, "1");
                } catch {
                    // ignore
                }
                document.documentElement.classList.add("intro-seen");
                setShow(false);
            }}
            className={`intro-loader-root fixed inset-0 z-[9999] flex items-center justify-center transition-opacity duration-300 ease-out ${
                phase === "fade"
                    ? "pointer-events-none opacity-0"
                    : "opacity-100"
            }`}
            aria-hidden="true"
        >
            {/* Solid Curtain Backdrop — covers page from byte 0 (hides Hero eclipse ring underneath!) */}
            <div
                className={`absolute inset-0 bg-[var(--bg-primary)] transition-opacity duration-300 ease-out ${
                    phase === "fade" ? "opacity-0" : "opacity-100"
                }`}
            />

            {/* Soft spotlight appears ONLY once logo is painted (no empty skeleton circle flash!) */}
            <div
                className={`pointer-events-none absolute h-[400px] w-[400px] rounded-full transition-[transform,opacity] duration-500 ease-out ${
                    phase === "enter" && logoReady
                        ? "scale-100 opacity-100"
                        : "scale-90 opacity-0"
                }`}
                style={{
                    background:
                        "radial-gradient(circle at center, color-mix(in srgb, var(--accent) 18%, transparent) 0%, transparent 68%)",
                }}
            />

            {/* Tiny preloaded 2.7KB–4.7KB WebP logos — instant paint, zero /_next/image stall! */}
            <div
                ref={logoRef}
                className="relative z-20 flex h-24 w-24 items-center justify-center will-change-transform sm:h-28 sm:w-28"
                style={{
                    transition:
                        "transform 700ms cubic-bezier(0.76, 0, 0.24, 1)",
                    ...(phase === "slide" || phase === "fade" ? logoStyle : {}),
                }}
            >
                <div className="animate-logo-pop relative h-full w-full">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        ref={darkImgRef}
                        src="/logo-intro-dark.webp"
                        alt="JI REDOY Logo"
                        width={112}
                        height={112}
                        decoding="sync"
                        fetchPriority="high"
                        onLoad={() => setLogoReady(true)}
                        className="brand-logo-raw hero-img-dark h-full w-full object-contain"
                    />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src="/logo-intro-light.webp"
                        alt="JI REDOY Logo"
                        width={112}
                        height={112}
                        decoding="sync"
                        fetchPriority="high"
                        onLoad={() => setLogoReady(true)}
                        className="brand-logo-raw hero-img-light absolute inset-0 h-full w-full object-contain"
                    />
                </div>
            </div>

            {/* Editorial Philosophy Motto Beneath Logo */}
            <div
                className={`pointer-events-none absolute left-1/2 top-[calc(50%+82px)] z-10 flex w-full -translate-x-1/2 flex-col items-center gap-2 px-4 text-center transition-[transform,opacity] duration-300 ease-out sm:top-[calc(50%+92px)] ${
                    phase === "enter"
                        ? "translate-y-0 opacity-100"
                        : "-translate-y-2 opacity-0"
                }`}
            >
                <p className="font-serif-editorial text-2xl italic tracking-wide text-[var(--text-primary)] sm:text-3xl">
                    &ldquo;Think Before{" "}
                    <span className="text-accent">You Make.</span>&rdquo;
                </p>
                <span className="font-mono-code text-[10px] uppercase tracking-[0.32em] text-[var(--text-muted)]">
                    JI REDOY &middot; Full-Stack Portfolio
                </span>
            </div>
        </div>
    );
};

export default IntroLoader;
