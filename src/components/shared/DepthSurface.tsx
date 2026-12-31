"use client";

import React, { useRef } from "react";

interface DepthSurfaceProps {
    children: React.ReactNode;
    className?: string;
    lift?: "none" | "subtle" | "true";
    glowColor?: string;
}

/**
 * Tactile Studio Depth Wrapper
 * Casts a smooth overhead studio light sheen across child `.depth-card`
 * surfaces on pointer move — delivering physical 3D material mood without
 * wobbly 3D card tilting or text distortion.
 */
const DepthSurface = ({
    children,
    className = "",
    lift = "true",
    glowColor,
}: DepthSurfaceProps) => {
    const ref = useRef<HTMLDivElement>(null);

    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
        const el = ref.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const px = ((e.clientX - rect.left) / rect.width) * 100;
        const py = ((e.clientY - rect.top) / rect.height) * 100;

        el.style.setProperty("--mx", `${px.toFixed(1)}%`);
        el.style.setProperty("--my", `${py.toFixed(1)}%`);
        el.style.setProperty("--spotlight-opacity", "1");
    };

    const handleMouseLeave = () => {
        const el = ref.current;
        if (!el) return;
        el.style.setProperty("--spotlight-opacity", "0");
    };

    return (
        <div
            ref={ref}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            data-lift={lift}
            className={`depth-surface relative ${className}`}
            style={
                glowColor
                    ? ({ "--card-glow": glowColor } as React.CSSProperties)
                    : undefined
            }
        >
            {children}
        </div>
    );
};

export default DepthSurface;
