"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";

const IntroLoader = () => {
    const [show, setShow] = useState(true);
    const [phase, setPhase] = useState<"enter" | "slide" | "fade">("enter");
    const [logoStyle, setLogoStyle] = useState<React.CSSProperties>({});

    const logoRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const prefersReduced = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;

        if (prefersReduced) {
            const raf = requestAnimationFrame(() => setShow(false));
            return () => cancelAnimationFrame(raf);
        }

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

                        setLogoStyle({
                            transform: `translate3d(${deltaX.toFixed(1)}px, ${deltaY.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`,
                            transformOrigin: "center center",
                        });
                    }
                }

                setPhase("slide");

                // Wait for the full 700ms flight to finish landing on the navbar logo
                // before dissolving the curtain to reveal the page!
                fadeTimer = setTimeout(() => {
                    setPhase("fade");
                }, 740);

                hideTimer = setTimeout(() => {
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
            onClick={() => setShow(false)}
            className={`fixed inset-0 z-[9999] flex items-center justify-center transition-opacity duration-300 ease-out ${
                phase === "fade"
                    ? "pointer-events-none opacity-0"
                    : "opacity-100"
            }`}
            aria-hidden="true"
        >
            {/* Solid Curtain Backdrop — covers page from frame 0, stays solid until logo lands */}
            <div
                className={`absolute inset-0 bg-[var(--bg-primary)] transition-opacity duration-300 ease-out ${
                    phase === "fade" ? "opacity-0" : "opacity-100"
                }`}
            />

            {/* Zero-cost radial-gradient spotlight (no GPU blur(130px) stall!) */}
            <div
                className={`pointer-events-none absolute h-[420px] w-[420px] rounded-full transition-[transform,opacity] duration-500 ease-out ${
                    phase === "enter"
                        ? "scale-100 opacity-100"
                        : "scale-75 opacity-0"
                }`}
                style={{
                    background:
                        "radial-gradient(circle at center, color-mix(in srgb, var(--accent) 22%, transparent) 0%, transparent 70%)",
                }}
            />

            {/* Dual-theme CSS logo (ZERO hydration swap flash between dark/light modes!) */}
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
                    <Image
                        src="/whiteLogo.png"
                        alt="JI REDOY Logo"
                        width={112}
                        height={112}
                        priority
                        className="brand-logo-raw hero-img-dark h-full w-full object-contain"
                    />
                    <Image
                        src="/blackLogo.jpg"
                        alt="JI REDOY Logo"
                        width={112}
                        height={112}
                        priority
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
