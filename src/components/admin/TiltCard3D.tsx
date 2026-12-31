"use client";

import React, { useRef } from "react";

interface TiltCard3DProps {
    children: React.ReactNode;
    className?: string;
    maxTilt?: number;
    glare?: boolean;
}

/**
 * Lightweight GPU-only 3D perspective tilt surface for Studio CMS cards.
 * Zero React re-renders on pointer move; respects prefers-reduced-motion.
 */
export default function TiltCard3D({
    children,
    className = "",
    maxTilt = 6,
    glare = true,
}: TiltCard3DProps) {
    const cardRef = useRef<HTMLDivElement>(null);
    const glareRef = useRef<HTMLDivElement>(null);

    const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (e.pointerType !== "mouse") return;
        if (
            typeof window !== "undefined" &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
            return;
        }
        const el = cardRef.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        const rx = (0.5 - py) * maxTilt * 2;
        const ry = (px - 0.5) * maxTilt * 2;

        el.style.transform = `perspective(1100px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateZ(0)`;
        if (glareRef.current && glare) {
            glareRef.current.style.opacity = "1";
            glareRef.current.style.background = `radial-gradient(360px circle at ${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%, rgba(255,255,255,0.09), transparent 60%)`;
        }
    };

    const handleLeave = () => {
        const el = cardRef.current;
        if (el) {
            el.style.transform =
                "perspective(1100px) rotateX(0deg) rotateY(0deg) translateZ(0)";
        }
        if (glareRef.current) {
            glareRef.current.style.opacity = "0";
        }
    };

    return (
        <div
            ref={cardRef}
            onPointerMove={handleMove}
            onPointerLeave={handleLeave}
            className={`relative will-change-transform motion-reduce:transform-none ${className}`}
            style={{
                transform: "perspective(1100px) rotateX(0deg) rotateY(0deg) translateZ(0)",
                transition: "transform 280ms cubic-bezier(0.23, 1, 0.32, 1)",
                transformStyle: "preserve-3d",
            }}
        >
            {glare && (
                <div
                    ref={glareRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-20 rounded-[inherit] opacity-0 transition-opacity duration-300"
                />
            )}
            {children}
        </div>
    );
}
