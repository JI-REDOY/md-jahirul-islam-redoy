"use client";

import React, { useId } from "react";

export type NimoMood =
    | "idle"
    | "happy"
    | "wink"
    | "thinking"
    | "listening"
    | "pulled";

interface NimoRobotProps {
    size?: number;
    mood?: NimoMood;
    jelly?: boolean;
    className?: string;
}

/**
 * 09 · Jelly Blob Nimo Mascot (shared between Admin & Public site).
 * Frameless 3D-shaded squishy mochi companion with theme-adaptive accent tint,
 * glossy obsidian bean eyes, soft peach blush, and expressive animations.
 * Zero creepy red eyes; unique per-instance gradient IDs via React useId().
 */
export default function NimoRobot({
    size = 36,
    mood = "idle",
    jelly = true,
    className = "",
}: NimoRobotProps) {
    const rawId = useId();
    const uid = rawId.replace(/[^a-zA-Z0-9]/g, "");

    const bodyBaseId = `nimoBase-${uid}`;
    const bodyTintId = `nimoTint-${uid}`;
    const domeGlowId = `nimoDome-${uid}`;
    const cheekId = `nimoCheek-${uid}`;
    const eyeId = `nimoEye-${uid}`;
    const rimShadeId = `nimoRim-${uid}`;

    const isThinking = mood === "thinking";
    const isListening = mood === "listening";
    const isWink = mood === "wink";
    const isHappy = mood === "happy";
    const isPulled = mood === "pulled";

    // Soft organic mochi/drop silhouette — slightly squished when pulled/happy
    const blobPath = isPulled
        ? "M24 6.5 C34.5 6.5, 42.5 18.2, 43.2 29.2 C43.8 38.4, 36.6 42.2, 24 42.2 C11.4 42.2, 4.2 38.4, 4.8 29.2 C5.5 18.2, 13.5 6.5, 24 6.5 Z"
        : "M24 7.5 C33.8 7.5, 41.2 17.6, 42.6 28.4 C43.9 37.9, 36.8 41.8, 24 41.8 C11.2 41.8, 4.1 37.9, 5.4 28.4 C6.8 17.6, 14.2 7.5, 24 7.5 Z";

    return (
        <span
            aria-hidden="true"
            className={`inline-flex shrink-0 items-center justify-center ${
                jelly ? "nimo-jelly" : ""
            } ${className}`}
            style={{ width: size, height: size }}
        >
            <svg
                viewBox="0 0 48 48"
                width={size}
                height={size}
                fill="none"
                className="overflow-visible"
            >
                <defs>
                    {/* Creamy porcelain mochi base */}
                    <radialGradient id={bodyBaseId} cx="42%" cy="28%" r="72%">
                        <stop offset="0%" stopColor="#ffffff" />
                        <stop offset="52%" stopColor="#f5f6eb" />
                        <stop offset="100%" stopColor="#dde3cf" />
                    </radialGradient>

                    {/* Soft bottom-edge theme-accent glow (adapts cleanly to every theme!) */}
                    <linearGradient id={bodyTintId} x1="0.5" y1="0.22" x2="0.5" y2="1">
                        <stop offset="0%" stopColor="var(--accent)" stopOpacity="0" />
                        <stop offset="58%" stopColor="var(--accent)" stopOpacity="0.22" />
                        <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.62" />
                    </linearGradient>

                    {/* Gentle top-rim ambient shading for plump 3D depth */}
                    <radialGradient id={rimShadeId} cx="50%" cy="62%" r="55%">
                        <stop offset="72%" stopColor="#0f1712" stopOpacity="0" />
                        <stop offset="100%" stopColor="#0f1712" stopOpacity="0.16" />
                    </radialGradient>

                    {/* Glossy jelly dome specular sheen */}
                    <radialGradient id={domeGlowId} cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
                        <stop offset="65%" stopColor="#ffffff" stopOpacity="0.32" />
                        <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                    </radialGradient>

                    {/* Soft diffused rosy peach blush */}
                    <radialGradient id={cheekId} cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#f49386" stopOpacity={isPulled ? "0.78" : isHappy || isWink ? "0.68" : "0.5"} />
                        <stop offset="100%" stopColor="#f49386" stopOpacity="0" />
                    </radialGradient>

                    {/* Warm glossy espresso-obsidian bean eyes */}
                    <radialGradient id={eyeId} cx="38%" cy="32%" r="68%">
                        <stop offset="0%" stopColor="#5b4338" />
                        <stop offset="55%" stopColor="#261c17" />
                        <stop offset="100%" stopColor="#120d0a" />
                    </radialGradient>
                </defs>

                {/* Cute soft floating sound arcs when listening (friendly, zero red eyes!) */}
                {isListening && (
                    <g opacity="0.9">
                        <path
                            d="M2.2 21.5 Q0.2 26 2.2 30.5"
                            stroke="var(--accent)"
                            strokeWidth="2"
                            strokeLinecap="round"
                            className="animate-pulse"
                        />
                        <path
                            d="M45.8 21.5 Q47.8 26 45.8 30.5"
                            stroke="var(--accent)"
                            strokeWidth="2"
                            strokeLinecap="round"
                            className="animate-pulse"
                        />
                    </g>
                )}

                {/* Tiny floating thinking dots cleanly above the mochi dome */}
                {isThinking && (
                    <g>
                        <circle
                            cx="18"
                            cy="3.2"
                            r="1.9"
                            fill="var(--accent)"
                            className="studio-typing-dot"
                            style={{ animationDelay: "0ms" }}
                        />
                        <circle
                            cx="24"
                            cy="1.8"
                            r="2.2"
                            fill="var(--accent)"
                            className="studio-typing-dot"
                            style={{ animationDelay: "140ms" }}
                        />
                        <circle
                            cx="30"
                            cy="3.2"
                            r="1.9"
                            fill="var(--accent)"
                            className="studio-typing-dot"
                            style={{ animationDelay: "280ms" }}
                        />
                    </g>
                )}

                {/* Soft plump mochi body layers */}
                <path d={blobPath} fill={`url(#${bodyBaseId})`} />
                <path d={blobPath} fill={`url(#${bodyTintId})`} />
                <path
                    d={blobPath}
                    fill={`url(#${rimShadeId})`}
                    stroke="rgba(24, 34, 28, 0.14)"
                    strokeWidth="0.8"
                />

                {/* Glossy jelly top-left specular highlight */}
                <ellipse
                    cx="19.5"
                    cy="14.2"
                    rx="7.5"
                    ry="3.6"
                    transform="rotate(-18 19.5 14.2)"
                    fill={`url(#${domeGlowId})`}
                />
                <ellipse
                    cx="26.2"
                    cy="11.4"
                    rx="2.3"
                    ry="1.2"
                    transform="rotate(-10 26.2 11.4)"
                    fill="#ffffff"
                    opacity="0.72"
                />

                {/* Soft diffused rosy peach cheeks */}
                <ellipse cx="12.2" cy="30.6" rx="4.4" ry="3.2" fill={`url(#${cheekId})`} />
                <ellipse cx="35.8" cy="30.6" rx="4.4" ry="3.2" fill={`url(#${cheekId})`} />

                {/* Expressive Eyes */}
                {isPulled ? (
                    <>
                        {/* Cute surprised little brows */}
                        <path
                            d="M13.2 21 Q15.9 18.8 18.7 20.6"
                            stroke="#4f3d34"
                            strokeWidth="1.35"
                            strokeLinecap="round"
                        />
                        <path
                            d="M29.3 20.6 Q32.1 18.8 34.8 21"
                            stroke="#4f3d34"
                            strokeWidth="1.35"
                            strokeLinecap="round"
                        />
                        {/* Wide surprised sparkling eyes */}
                        <ellipse cx="16.2" cy="26.4" rx="3.4" ry="3.9" fill={`url(#${eyeId})`} />
                        <ellipse cx="31.8" cy="26.4" rx="3.4" ry="3.9" fill={`url(#${eyeId})`} />
                        <circle cx="15" cy="24.9" r="1.45" fill="#ffffff" />
                        <circle cx="17.2" cy="27.8" r="0.6" fill="#ffffff" opacity="0.78" />
                        <circle cx="30.6" cy="24.9" r="1.45" fill="#ffffff" />
                        <circle cx="32.8" cy="27.8" r="0.6" fill="#ffffff" opacity="0.78" />
                        {/* Tiny sky-blue effort sweat drop */}
                        <path
                            d="M36.6 17.6 C38 20.2 38 22.1 36.6 22.1 C35.2 22.1 35.2 20.2 36.6 17.6Z"
                            fill="#7dd3fc"
                            opacity="0.95"
                        />
                    </>
                ) : isHappy ? (
                    <>
                        <path
                            d="M13.2 27.6 Q16.4 23.2 19.6 27.6"
                            stroke="#2b201b"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                        />
                        <path
                            d="M28.4 27.6 Q31.6 23.2 34.8 27.6"
                            stroke="#2b201b"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                        />
                    </>
                ) : isWink ? (
                    <>
                        {/* Playful left wink arc */}
                        <path
                            d="M13.2 27.4 Q16.4 23.4 19.6 27.4"
                            stroke="#2b201b"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                        />
                        {/* Sparkling glossy right bean eye */}
                        <circle cx="31.4" cy="26.5" r="3.45" fill={`url(#${eyeId})`} />
                        <circle cx="30.2" cy="25.1" r="1.4" fill="#ffffff" />
                        <circle cx="32.5" cy="27.9" r="0.6" fill="#ffffff" opacity="0.75" />
                    </>
                ) : isThinking ? (
                    <>
                        {/* Curious eyes glancing up-right */}
                        <circle cx="17.2" cy="25.4" r="3.05" fill={`url(#${eyeId})`} />
                        <circle cx="32.2" cy="25.4" r="3.05" fill={`url(#${eyeId})`} />
                        <circle cx="16.4" cy="24.2" r="1.2" fill="#ffffff" />
                        <circle cx="31.4" cy="24.2" r="1.2" fill="#ffffff" />
                    </>
                ) : isListening ? (
                    <>
                        {/* Bright attentive sparkling eyes (warm & adorable, NOT red!) */}
                        <ellipse cx="16.4" cy="26.2" rx="3.4" ry="3.7" fill={`url(#${eyeId})`} />
                        <ellipse cx="31.6" cy="26.2" rx="3.4" ry="3.7" fill={`url(#${eyeId})`} />
                        <circle cx="15.2" cy="24.7" r="1.45" fill="#ffffff" />
                        <circle cx="17.5" cy="27.6" r="0.62" fill="#ffffff" opacity="0.82" />
                        <circle cx="30.4" cy="24.7" r="1.45" fill="#ffffff" />
                        <circle cx="32.7" cy="27.6" r="0.62" fill="#ffffff" opacity="0.82" />
                    </>
                ) : (
                    <g className="nimo-blink">
                        <circle cx="16.4" cy="26.6" r="3.35" fill={`url(#${eyeId})`} />
                        <circle cx="31.6" cy="26.6" r="3.35" fill={`url(#${eyeId})`} />
                        <circle cx="15.2" cy="25.2" r="1.38" fill="#ffffff" />
                        <circle cx="17.5" cy="28" r="0.58" fill="#ffffff" opacity="0.72" />
                        <circle cx="30.4" cy="25.2" r="1.38" fill="#ffffff" />
                        <circle cx="32.7" cy="28" r="0.58" fill="#ffffff" opacity="0.72" />
                    </g>
                )}

                {/* Sweet minimal mouth */}
                {isPulled ? (
                    <ellipse cx="24" cy="32.2" rx="2.1" ry="2.4" fill="#3a2720" />
                ) : isThinking ? (
                    <circle cx="24" cy="31.6" r="1.45" fill="#3a2720" opacity="0.85" />
                ) : isListening ? (
                    <path
                        d="M21.2 31 Q24 33.4 26.8 31"
                        stroke="#2b201b"
                        strokeWidth="1.95"
                        strokeLinecap="round"
                    />
                ) : (
                    <path
                        d={
                            isHappy || isWink
                                ? "M20.6 30.2 Q24 33.7 27.4 30.2"
                                : "M21.4 30.5 Q24 33.1 26.6 30.5"
                        }
                        stroke="#2b201b"
                        strokeWidth="2"
                        strokeLinecap="round"
                    />
                )}
            </svg>
        </span>
    );
}
