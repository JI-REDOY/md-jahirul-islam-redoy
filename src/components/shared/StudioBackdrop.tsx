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
            {/* Primary Overhead Studio Key-Light (rich in Light, whisper-subtle in Dark) */}
            <div
                className="studio-ambient-wash absolute left-1/2 top-[-220px] h-[760px] w-[1440px] -translate-x-1/2 rounded-full transition-opacity duration-300"
                style={{
                    background:
                        "radial-gradient(ellipse at center, color-mix(in srgb, var(--accent) 18%, transparent) 0%, color-mix(in srgb, var(--accent-2) 10%, transparent) 42%, transparent 72%)",
                }}
            />

            {/* Lower-Right Counter Rim Fill */}
            <div
                className="studio-ambient-wash absolute bottom-[-280px] right-[-200px] h-[720px] w-[720px] rounded-full transition-opacity duration-300"
                style={{
                    background:
                        "radial-gradient(circle at center, color-mix(in srgb, var(--accent-2) 15%, transparent) 0%, transparent 68%)",
                }}
            />

            {/* Mid-Left Secondary Ambient Fill */}
            <div
                className="studio-ambient-wash absolute left-[-240px] top-[34%] h-[600px] w-[600px] rounded-full transition-opacity duration-300"
                style={{
                    background:
                        "radial-gradient(circle at center, color-mix(in srgb, var(--accent) 10%, transparent) 0%, transparent 68%)",
                }}
            />

            {/* Full-screen ultra-fine static micro-dot hydrodynamic field */}
            <InteractiveMicroDots />
        </div>
    );
};

export default StudioBackdrop;
