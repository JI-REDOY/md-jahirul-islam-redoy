import React from "react";
import InteractiveMicroDots from "./InteractiveMicroDots";

/**
 * Editorial Poster Studio Backdrop
 * Rich theme-reactive photographic spotlight sweep + fine matte paper grain.
 * Changes poster atmosphere seamlessly across all 7 curated color editions.
 */
const StudioBackdrop = () => {
    return (
        <div
            className="pointer-events-none fixed inset-0 -z-20 overflow-hidden contain-strict"
            aria-hidden="true"
        >
            {/* Primary Overhead Poster Key-Light (pure radial-gradient — zero GPU blur filter cost) */}
            <div
                className="absolute left-1/2 top-[-220px] h-[760px] w-[1440px] -translate-x-1/2 rounded-full transition-opacity duration-700"
                style={{
                    background:
                        "radial-gradient(ellipse at center, color-mix(in srgb, var(--accent) 18%, transparent) 0%, color-mix(in srgb, var(--accent-2) 10%, transparent) 42%, transparent 72%)",
                }}
            />

            {/* Warm / Cool Counter Rim Fill — Lower Right */}
            <div
                className="absolute bottom-[-280px] right-[-200px] h-[720px] w-[720px] rounded-full transition-opacity duration-700"
                style={{
                    background:
                        "radial-gradient(circle at center, color-mix(in srgb, var(--accent-2) 15%, transparent) 0%, transparent 68%)",
                }}
            />

            {/* Secondary Ambient Rim — Mid Left */}
            <div
                className="absolute left-[-240px] top-[34%] h-[600px] w-[600px] rounded-full transition-opacity duration-700"
                style={{
                    background:
                        "radial-gradient(circle at center, color-mix(in srgb, var(--accent) 10%, transparent) 0%, transparent 68%)",
                }}
            />

            {/* Full-screen ultra-fine static micro-dot hydrodynamic field (offscreen-cached 60fps!) */}
            <InteractiveMicroDots />
        </div>
    );
};

export default StudioBackdrop;
