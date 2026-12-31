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
                "#projects, #skills, #about, #contact, footer"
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
            { threshold: 0.08, rootMargin: "0px 0px -40px 0px" }
        );

        targets.forEach((el) => {
            const rect = el.getBoundingClientRect();
            if (rect.top < vh * 0.95) {
                el.dataset.flowState = "visible";
            } else {
                el.dataset.flowState = "pending";
                io.observe(el);
            }
        });

        return () => io.disconnect();
    }, []);

    return null;
}
