import React from "react";

const marqueeItems = [
    "THINK BEFORE YOU MAKE",
    "NEXT.JS 16",
    "REACT 19",
    "TYPESCRIPT",
    "NODE.JS & EXPRESS",
    "MONGODB ATLAS",
    "TAILWIND CSS",
    "FULL-STACK ARCHITECTURE",
    "PRODUCTION READY",
];

const TechMarquee = () => {
    const loop = [...marqueeItems, ...marqueeItems];

    return (
        <div
            id="tech-marquee"
            aria-hidden="true"
            className="relative overflow-hidden border-y border-[var(--border-color)] bg-[var(--bg-glass)] py-2.5 backdrop-blur-sm"
        >
            {/* Edge Fades */}
            <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-[var(--bg-primary)] to-transparent sm:w-28" />
            <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-[var(--bg-primary)] to-transparent sm:w-28" />

            <div className="animate-marquee flex items-center gap-8">
                {loop.map((item, idx) => (
                    <div
                        key={`${item}-${idx}`}
                        className="flex shrink-0 items-center gap-8"
                    >
                        <span className="font-mono-code text-[11px] font-semibold tracking-[0.24em] text-[var(--text-secondary)] sm:text-xs">
                            {item}
                        </span>
                        <span className="text-accent text-[10px]">✦</span>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default TechMarquee;
