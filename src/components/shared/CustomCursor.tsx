"use client";

import React, { useEffect, useRef, useState } from "react";
import { useTheme } from "@/context/ThemeContext";

const SCOPED_CSS = `
.custom-cursor-active, .custom-cursor-active * { cursor: none !important; }
.custom-cursor-active input,
.custom-cursor-active textarea,
.custom-cursor-active select,
.custom-cursor-active [contenteditable="true"] { cursor: text !important; }
@media (prefers-reduced-motion: reduce) {
  .figma-cursor-arrow,
  .figma-cursor-dot,
  .figma-cursor-tag {
    transition-duration: 90ms !important;
  }
}
`;

function resolveHoverLabel(target: HTMLElement): {
    isInteractive: boolean;
    isTextField: boolean;
    tag: string;
} {
    if (target.closest('input, textarea, select, [contenteditable="true"]')) {
        return { isInteractive: false, isTextField: true, tag: "" };
    }

    const customZone = target.closest("[data-cursor]") as HTMLElement | null;
    const zoneVal = customZone?.getAttribute("data-cursor")?.trim() ?? "";
    if (zoneVal === "soft") {
        return { isInteractive: false, isTextField: false, tag: "" };
    }
    if (zoneVal) {
        return {
            isInteractive: true,
            isTextField: false,
            tag: zoneVal.slice(0, 14).toUpperCase(),
        };
    }

    const interactive = target.closest(
        'a, button, [role="button"], [role="tab"]'
    ) as HTMLElement | null;
    if (!interactive) {
        return { isInteractive: false, isTextField: false, tag: "" };
    }

    // Keep tiny navbar swatch dots & icon buttons clean so the tag never covers neighbors.
    if (interactive.closest("header")) {
        const text = (interactive.textContent || "").trim().toLowerCase();
        if (text === "contact" || text === "chat") {
            return { isInteractive: true, isTextField: false, tag: "CHAT ↗" };
        }
        return { isInteractive: true, isTextField: false, tag: "" };
    }

    const explicitTag = interactive.getAttribute("data-cursor-tag");
    if (explicitTag) {
        return { isInteractive: true, isTextField: false, tag: explicitTag };
    }

    if (interactive instanceof HTMLAnchorElement) {
        if (interactive.hasAttribute("download")) {
            return { isInteractive: true, isTextField: false, tag: "PDF ↓" };
        }
        const href = (interactive.getAttribute("href") || "").toLowerCase();
        const label = (interactive.textContent || "").trim().toLowerCase();
        if (href.includes("wa.me") || label.includes("whatsapp")) {
            return { isInteractive: true, isTextField: false, tag: "CHAT ↗" };
        }
        if (href.startsWith("mailto:") || label.includes("email")) {
            return { isInteractive: true, isTextField: false, tag: "MAIL ↗" };
        }
        if (href.includes("contact") || label.includes("hire")) {
            return { isInteractive: true, isTextField: false, tag: "HIRE ↗" };
        }
        if (interactive.target === "_blank") {
            return { isInteractive: true, isTextField: false, tag: "OPEN ↗" };
        }
        return { isInteractive: true, isTextField: false, tag: "VIEW ↗" };
    }

    const aria = (interactive.getAttribute("aria-label") || "").toLowerCase();
    if (aria.includes("drag") || aria.includes("globe")) {
        return { isInteractive: true, isTextField: false, tag: "DRAG" };
    }
    return { isInteractive: true, isTextField: false, tag: "" };
}

/**
 * Design #15 · Figma Tag Arrow (Exact Static Layout + Subtle Jelly Dot)
 * Arrow & hover tag pill stay at their exact static positions (0ms GPU-locked).
 * Trailing 7px dot rests at exact center (17.5, 18.5) — identical to left:14px top:15px —
 * with a gentle elastic spring + subtle squash & stretch while moving.
 */
const CustomCursor = () => {
    const { mode } = useTheme();
    const wrapRef = useRef<HTMLDivElement>(null);
    const dotWrapRef = useRef<HTMLDivElement>(null);
    const dotSquashRef = useRef<HTMLSpanElement>(null);
    const tagRef = useRef<HTMLSpanElement>(null);

    const [visible, setVisible] = useState(false);
    const [textField, setTextField] = useState(false);
    const [interactive, setInteractive] = useState(false);
    const [tag, setTag] = useState("");
    const [displayTag, setDisplayTag] = useState("");
    const [pressed, setPressed] = useState(false);

    useEffect(() => {
        const isFine = window.matchMedia("(pointer: fine)").matches;
        if (!isFine) return;
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        // Exact pixel center of left-[14px] top-[15px] h-[7px] w-[7px]
        const dotOffX = 17.5;
        const dotOffY = 18.5;
        // Subtle elastic jelly tuning (snappy, soft 1-bounce settle)
        const stiffness = 0.24;
        const damping = 0.72;

        let activated = false;
        let lastVisible = false;
        let lastTextField = false;
        let lastInteractive = false;
        let lastTag = "";
        let lastFlipX = false;
        let lastFlipY = false;
        let lastTarget: EventTarget | null = null;

        let targetX = -120;
        let targetY = -120;
        let dotX = -120;
        let dotY = -120;
        let vx = 0;
        let vy = 0;
        let springRaf = 0;
        let initializedDot = false;

        const paintDot = (x: number, y: number, stretch: number, squash: number, angleDeg: number) => {
            if (dotWrapRef.current) {
                dotWrapRef.current.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
            }
            if (dotSquashRef.current) {
                dotSquashRef.current.style.transform =
                    stretch > 1.005
                        ? `rotate(${angleDeg.toFixed(1)}deg) scale(${stretch.toFixed(3)}, ${squash.toFixed(3)})`
                        : "none";
            }
        };

        const stepJelly = () => {
            const dx = targetX - dotX;
            const dy = targetY - dotY;
            vx = (vx + dx * stiffness) * damping;
            vy = (vy + dy * stiffness) * damping;
            dotX += vx;
            dotY += vy;

            const speed = Math.hypot(vx, vy);
            const dist = Math.hypot(dx, dy);

            const stretch = Math.min(1.42, 1 + speed * 0.024);
            const squash = 1 / Math.sqrt(stretch);
            const angleDeg = speed > 0.25 ? (Math.atan2(vy, vx) * 180) / Math.PI : 0;

            paintDot(dotX, dotY, stretch, squash, angleDeg);

            if (speed > 0.05 || dist > 0.15) {
                springRaf = requestAnimationFrame(stepJelly);
            } else {
                dotX = targetX;
                dotY = targetY;
                vx = 0;
                vy = 0;
                paintDot(dotX, dotY, 1, 1, 0);
                springRaf = 0;
            }
        };

        const wakeJelly = () => {
            if (reduced) {
                paintDot(targetX, targetY, 1, 1, 0);
                return;
            }
            if (!springRaf) {
                springRaf = requestAnimationFrame(stepJelly);
            }
        };

        const handleMouseMove = (e: MouseEvent) => {
            if (!activated) {
                activated = true;
                document.documentElement.classList.add("custom-cursor-active");
            }

            if (wrapRef.current) {
                wrapRef.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
            }

            targetX = e.clientX + dotOffX;
            targetY = e.clientY + dotOffY;
            if (!initializedDot) {
                initializedDot = true;
                dotX = targetX;
                dotY = targetY;
                paintDot(dotX, dotY, 1, 1, 0);
            } else {
                wakeJelly();
            }

            if (tagRef.current) {
                const flipX = e.clientX > window.innerWidth - 104;
                const flipY = e.clientY > window.innerHeight - 46;
                if (flipX !== lastFlipX) {
                    lastFlipX = flipX;
                    tagRef.current.style.left = flipX ? "-58px" : "15px";
                }
                if (flipY !== lastFlipY) {
                    lastFlipY = flipY;
                    tagRef.current.style.top = flipY ? "-18px" : "16px";
                }
            }

            if (!lastVisible) {
                lastVisible = true;
                setVisible(true);
            }

            if (e.target === lastTarget) return;
            lastTarget = e.target;

            const target = e.target as HTMLElement | null;
            if (!target || typeof target.closest !== "function") return;

            const resolved = resolveHoverLabel(target);

            if (resolved.isTextField !== lastTextField) {
                lastTextField = resolved.isTextField;
                setTextField(resolved.isTextField);
            }
            if (resolved.isInteractive !== lastInteractive) {
                lastInteractive = resolved.isInteractive;
                setInteractive(resolved.isInteractive);
            }
            if (resolved.tag !== lastTag) {
                lastTag = resolved.tag;
                setTag(resolved.tag);
                if (resolved.tag) setDisplayTag(resolved.tag);
            }
        };

        const handleMouseDown = () => {
            setPressed(true);
            if (!reduced && initializedDot) {
                vy -= 3.2;
                wakeJelly();
            }
        };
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

        return () => {
            if (springRaf) cancelAnimationFrame(springRaf);
            document.documentElement.classList.remove("custom-cursor-active");
            document.removeEventListener("mousemove", handleMouseMove);
            document.removeEventListener("mousedown", handleMouseDown);
            document.removeEventListener("mouseup", handleMouseUp);
            document.removeEventListener("mouseleave", handleMouseLeave);
            document.removeEventListener("mouseenter", handleMouseEnter);
        };
    }, []);

    const isDark = mode === "dark";
    const showCursor = visible && !textField;
    const showTag = showCursor && tag.length > 0;
    const arrowFill = isDark ? "#F4F4F5" : "#140A0D";
    const arrowStroke = isDark ? "#140A0D" : "#F4F4F5";
    const arrowScale = pressed ? 0.88 : interactive ? 1.05 : 1;

    return (
        <>
            <style>{SCOPED_CSS}</style>

            {/* Subtle jelly trailing dot anchored at exact static center (17.5, 18.5) */}
            <div
                ref={dotWrapRef}
                data-dot-offset="17.5x18.5"
                aria-hidden="true"
                className="pointer-events-none fixed left-0 top-0 z-[9998] hidden will-change-transform lg:block"
                style={{
                    opacity: showCursor && !showTag ? 1 : 0,
                    transition: "opacity 110ms ease",
                }}
            >
                <span ref={dotSquashRef} className="block will-change-transform">
                    <span
                        className="figma-cursor-dot block h-[7px] w-[7px] rounded-full border-[1.5px]"
                        style={{
                            backgroundColor: "var(--accent)",
                            borderColor: "var(--bg-primary)",
                            transform: pressed
                                ? "scale(1.25)"
                                : interactive
                                  ? "scale(1.2)"
                                  : "scale(1)",
                            transition: "transform 140ms cubic-bezier(0.23, 1, 0.32, 1)",
                        }}
                    />
                </span>
            </div>

            <div
                ref={wrapRef}
                aria-hidden="true"
                className="pointer-events-none fixed left-0 top-0 z-[9999] hidden will-change-transform lg:block"
                style={{
                    opacity: showCursor ? 1 : 0,
                    transition: "opacity 100ms ease",
                }}
            >
                {/* Crisp sharp Figma-style arrow — exact click hotspot pinned to (0, 0) */}
                <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    className="figma-cursor-arrow block"
                    style={{
                        transform: `translate(-1.8px, -1.8px) scale(${arrowScale})`,
                        transformOrigin: "1.8px 1.8px",
                        transition: "transform 130ms cubic-bezier(0.23, 1, 0.32, 1)",
                    }}
                >
                    <path
                        d="M 2 2 L 20.5 10.6 L 12.2 12.7 L 9.5 21 Z"
                        fill={arrowFill}
                        stroke={arrowStroke}
                        strokeWidth="1.5"
                        strokeLinejoin="round"
                    />
                </svg>

                {/* Sleek Figma multiplayer tag pill trailing neatly beside tail on hover */}
                <span
                    ref={tagRef}
                    className="figma-cursor-tag absolute left-[15px] top-[16px] flex items-center whitespace-nowrap rounded-full px-2 py-[2.5px] font-mono-code text-[9px] font-bold uppercase leading-none tracking-[0.12em]"
                    style={{
                        backgroundColor: "var(--accent)",
                        color: "var(--accent-fg)",
                        border: "1px solid color-mix(in srgb, var(--bg-primary) 45%, transparent)",
                        opacity: showTag ? 1 : 0,
                        transform: showTag
                            ? pressed
                                ? "translate3d(0, 0, 0) scale(0.94)"
                                : "translate3d(0, 0, 0) scale(1)"
                            : "translate3d(-3px, -3px, 0) scale(0.84)",
                        transformOrigin: "top left",
                        transition:
                            "transform 160ms cubic-bezier(0.23, 1, 0.32, 1), opacity 120ms ease",
                    }}
                >
                    {displayTag}
                </span>
            </div>
        </>
    );
};

export default CustomCursor;
