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
            className="pointer-events-none fixed inset-0 -z-20 overflow-hidden"
            aria-hidden="true"
        >
            {/* Primary Overhead Poster Key-Light */}
            <div
                className="absolute left-1/2 top-[-200px] h-[680px] w-[1240px] -translate-x-1/2 rounded-full blur-[165px] transition-colors duration-700"
                style={{
                    background:
                        "radial-gradient(ellipse at center, var(--accent) 0%, var(--accent-2) 52%, transparent 80%)",
                    opacity: 0.16,
                }}
            />

            {/* Warm / Cool Counter Rim Fill — Lower Right */}
            <div
                className="absolute bottom-[-240px] right-[-160px] h-[560px] w-[560px] rounded-full blur-[175px] transition-colors duration-700"
                style={{
                    backgroundColor: "var(--accent-2)",
                    opacity: 0.13,
                }}
            />

            {/* Secondary Ambient Rim — Mid Left */}
            <div
                className="absolute left-[-200px] top-[38%] h-[440px] w-[440px] rounded-full blur-[170px] transition-colors duration-700"
                style={{
                    backgroundColor: "var(--accent)",
                    opacity: 0.09,
                }}
            />

            {/* Full-screen ultra-fine static micro-dot magnetic repulsion field */}
            <InteractiveMicroDots />

            {/* Fine Photographic Print / Studio Film Grain */}
            <div
                className="absolute inset-0 opacity-[0.032]"
                style={{
                    backgroundImage:
                        "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
                }}
            />
        </div>
    );
};

export default StudioBackdrop;
