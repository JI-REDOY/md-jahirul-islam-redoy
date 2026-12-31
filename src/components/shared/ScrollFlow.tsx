"use client";

import { useEffect } from "react";

/**
 * Progressive-enhancement smooth scroll flow across major sections.
 * - Elements already visible on initial load stay opaque (zero flash/blank screen).
 * - Below-the-fold sections gently glide up & settle once when scrolled into view.
 * - Strictly respects prefers-reduced-motion.
 */
export default function ScrollFlow() {
    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const targets = Array.from(
            document.querySelectorAll<HTMLElement>(
                "#projects, #skills, #certificates, #about, #contact, footer"
            )
        );
        if (targets.length === 0) return;

        const vh = window.innerHeight;
        const io = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        const el = entry.target as HTMLElement;
                        el.dataset.flowState = "visible";
                        io.unobserve(el);
                    }
                });
            },
            { threshold: 0.04, rootMargin: "0px 0px -18px 0px" }
        );

        targets.forEach((el) => {
            const rect = el.getBoundingClientRect();
            if (rect.top < vh * 0.98) {
                el.dataset.flowState = "visible";
            } else {
                el.dataset.flowState = "pending";
                io.observe(el);
            }
        });

        // Safety net: ensure no tall section stays hidden on unusual browser zoom
        const safety = window.setTimeout(() => {
            targets.forEach((el) => {
                if (el.dataset.flowState === "pending") {
                    const rect = el.getBoundingClientRect();
                    if (rect.top < window.innerHeight * 1.15) {
                        el.dataset.flowState = "visible";
                    }
                }
            });
        }, 900);

        return () => {
            window.clearTimeout(safety);
            io.disconnect();
        };
    }, []);

    return null;
}
