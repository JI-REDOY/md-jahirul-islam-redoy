"use client";

import { useEffect, useState } from "react";

export interface VisualViewportState {
    /** Active visible viewport height in px (shrinks cleanly when mobile keyboard opens). */
    height: number | null;
    /** Vertical offset from layout viewport top (prevents iOS Safari keyboard pan clipping). */
    offsetTop: number;
    /** True when the on-screen keyboard appears open on a touch/narrow screen. */
    keyboardOpen: boolean;
    /** True when window width is below the given breakpoint (default 640px). */
    isNarrow: boolean;
}

export function useVisualViewport(breakpointPx = 640, active = true): VisualViewportState {
    const [state, setState] = useState<VisualViewportState>({
        height: null,
        offsetTop: 0,
        keyboardOpen: false,
        isNarrow: false,
    });

    useEffect(() => {
        if (!active || typeof window === "undefined") return;

        let baselineHeight = window.innerHeight;
        let lastWidth = window.innerWidth;
        let rafId = 0;

        const update = () => {
            cancelAnimationFrame(rafId);
            rafId = requestAnimationFrame(() => {
                const isNarrow = window.innerWidth < breakpointPx;
                if (Math.abs(window.innerWidth - lastWidth) > 100) {
                    lastWidth = window.innerWidth;
                    baselineHeight = window.innerHeight;
                }
                const vv = window.visualViewport;
                if (!vv || !isNarrow) {
                    baselineHeight = window.innerHeight;
                    setState((prev) =>
                        prev.height === null &&
                        prev.offsetTop === 0 &&
                        !prev.keyboardOpen &&
                        prev.isNarrow === isNarrow
                            ? prev
                            : { height: null, offsetTop: 0, keyboardOpen: false, isNarrow }
                    );
                    return;
                }

                // Track maximum height observed for this orientation as the keyboard-closed baseline
                if (vv.height > baselineHeight - 40) {
                    baselineHeight = Math.max(baselineHeight, vv.height);
                }
                const height = Math.round(vv.height);
                const offsetTop = Math.max(0, Math.round(vv.offsetTop));
                const keyboardOpen = baselineHeight - vv.height > 120;

                setState((prev) =>
                    prev.height === height &&
                    prev.offsetTop === offsetTop &&
                    prev.keyboardOpen === keyboardOpen &&
                    prev.isNarrow === isNarrow
                        ? prev
                        : { height, offsetTop, keyboardOpen, isNarrow }
                );
            });
        };

        update();
        const vv = window.visualViewport;
        vv?.addEventListener("resize", update);
        vv?.addEventListener("scroll", update);
        window.addEventListener("resize", update, { passive: true });
        window.addEventListener("orientationchange", update, { passive: true });

        return () => {
            cancelAnimationFrame(rafId);
            vv?.removeEventListener("resize", update);
            vv?.removeEventListener("scroll", update);
            window.removeEventListener("resize", update);
            window.removeEventListener("orientationchange", update);
        };
    }, [breakpointPx, active]);

    return state;
}
