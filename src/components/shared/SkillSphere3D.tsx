"use client";

import React, { useEffect, useRef, useState } from "react";
import { Skill } from "@/types/skill.types";
import { iconPaths } from "./SkillIconSVG";

interface SkillSphere3DProps {
    skills: Skill[];
    activeSkill: Skill;
    onSelectSkill: (skill: Skill) => void;
    compact?: boolean;
}

interface SpherePoint {
    x: number;
    y: number;
    z: number;
}

function buildFibonacciSphere(n: number): SpherePoint[] {
    const pts: SpherePoint[] = [];
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < n; i++) {
        const y = 1 - (i / Math.max(1, n - 1)) * 2;
        const radius = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = goldenAngle * i;
        pts.push({
            x: Math.cos(theta) * radius,
            y,
            z: Math.sin(theta) * radius,
        });
    }
    return pts;
}

const SkillSphere3D = ({
    skills,
    activeSkill,
    onSelectSkill,
    compact = false,
}: SkillSphere3DProps) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const pointsRef = useRef<SpherePoint[]>(buildFibonacciSphere(skills.length));
    const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
    const dragRef = useRef({
        isDragging: false,
        lastX: 0,
        lastY: 0,
        velX: 0.0044,
        velY: 0.0014,
    });
    const [isDragging, setIsDragging] = useState(false);

    useEffect(() => {
        pointsRef.current = buildFibonacciSphere(skills.length);
    }, [skills.length]);

    useEffect(() => {
        const reduced =
            typeof window !== "undefined" &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        let rafId = 0;
        const baseVelX = reduced ? 0 : 0.0044;
        const baseVelY = reduced ? 0 : 0.0014;

        const positionNodes = () => {
            const pts = pointsRef.current;
            const d = dragRef.current;

            if (!d.isDragging) {
                d.velX += (baseVelX - d.velX) * 0.03;
                d.velY += (baseVelY - d.velY) * 0.03;
            }

            const cosY = Math.cos(d.velX);
            const sinY = Math.sin(d.velX);
            const cosX = Math.cos(d.velY);
            const sinX = Math.sin(d.velY);

            const el = containerRef.current;
            const radius = el
                ? Math.min(el.clientWidth, el.clientHeight) * 0.41
                : compact
                  ? 84
                  : 108;

            for (let i = 0; i < pts.length; i++) {
                const p = pts[i];
                const x1 = p.x * cosY - p.z * sinY;
                const z1 = p.x * sinY + p.z * cosY;
                const y2 = p.y * cosX - z1 * sinX;
                const z2 = p.y * sinX + z1 * cosX;

                p.x = x1;
                p.y = y2;
                p.z = z2;

                const btn = itemRefs.current[i];
                if (!btn) continue;

                const depth = (z2 + 1.55) / 2.55;
                const scale = (compact ? 0.56 : 0.6) + depth * 0.42;
                const opacity = 0.24 + depth * 0.76;
                const px = x1 * radius;
                const py = y2 * radius;

                btn.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(3)})`;
                btn.style.opacity = opacity.toFixed(3);
                btn.style.zIndex = String(Math.round(depth * 100));
            }
        };

        positionNodes();
        if (reduced) return;

        const step = () => {
            positionNodes();
            rafId = requestAnimationFrame(step);
        };
        rafId = requestAnimationFrame(step);
        return () => cancelAnimationFrame(rafId);
    }, [compact]);

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        dragRef.current.isDragging = true;
        dragRef.current.lastX = e.clientX;
        dragRef.current.lastY = e.clientY;
        setIsDragging(true);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!dragRef.current.isDragging) return;
        const dx = e.clientX - dragRef.current.lastX;
        const dy = e.clientY - dragRef.current.lastY;
        dragRef.current.lastX = e.clientX;
        dragRef.current.lastY = e.clientY;
        dragRef.current.velX = Math.max(-0.075, Math.min(0.075, dx * 0.006));
        dragRef.current.velY = Math.max(-0.075, Math.min(0.075, -dy * 0.006));
    };

    const handlePointerUp = () => {
        dragRef.current.isDragging = false;
        setIsDragging(false);
    };

    return (
        <div
            ref={containerRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className={`relative flex aspect-square w-full select-none items-center justify-center touch-none ${
                isDragging ? "cursor-grabbing" : "cursor-grab"
            }`}
            aria-label="Interactive 3D Tech Stack Globe"
        >
            {/* Open-air translucent glass sphere core — zero boxy frame, zero DRAG badge */}
            <div
                aria-hidden="true"
                className="skills-globe-sphere pointer-events-none absolute inset-[9%] rounded-full"
            >
                <svg
                    viewBox="0 0 200 200"
                    className="h-full w-full opacity-40"
                    aria-hidden="true"
                >
                    <ellipse
                        cx="100"
                        cy="100"
                        rx="94"
                        ry="30"
                        fill="none"
                        stroke="var(--accent)"
                        strokeWidth="0.9"
                    />
                    <ellipse
                        cx="100"
                        cy="100"
                        rx="94"
                        ry="62"
                        fill="none"
                        stroke="var(--accent)"
                        strokeWidth="0.6"
                        strokeDasharray="3 5"
                    />
                    <ellipse
                        cx="100"
                        cy="100"
                        rx="34"
                        ry="94"
                        fill="none"
                        stroke="var(--accent)"
                        strokeWidth="0.9"
                    />
                    <ellipse
                        cx="100"
                        cy="100"
                        rx="72"
                        ry="94"
                        fill="none"
                        stroke="var(--accent)"
                        strokeWidth="0.65"
                        transform="rotate(24 100 100)"
                    />
                    <line
                        x1="6"
                        y1="100"
                        x2="194"
                        y2="100"
                        stroke="var(--accent)"
                        strokeWidth="0.6"
                    />
                </svg>
            </div>

            {/* Soft luminous inner aura */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-[22%] rounded-full blur-[42px]"
                style={{ backgroundColor: "var(--accent)", opacity: 0.2 }}
            />

            {/* 3D Orbiting Vector Tech Nodes */}
            <div className="relative h-full w-full">
                {skills.map((skill, index) => {
                    const path = iconPaths[skill.icon];
                    const isSelected = activeSkill.name === skill.name;
                    const isWhite =
                        skill.color.toUpperCase() === "#FFFFFF" ||
                        skill.color.toUpperCase() === "#FFF";

                    return (
                        <button
                            key={skill.name}
                            type="button"
                            ref={(el) => {
                                itemRefs.current[index] = el;
                            }}
                            onClick={(e) => {
                                e.stopPropagation();
                                onSelectSkill(skill);
                            }}
                            aria-label={`Inspect ${skill.name}`}
                            className={`absolute left-1/2 top-1/2 flex items-center gap-1 rounded-full border backdrop-blur-md transition-colors duration-200 ${
                                compact ? "px-2 py-1" : "px-2.5 py-1"
                            } ${
                                isSelected
                                    ? "border-[var(--accent)] bg-[var(--bg-card-solid)] shadow-[0_0_18px_var(--accent-glow)]"
                                    : "border-[var(--border-hover)] bg-[var(--bg-card-solid)]/92 hover:border-[var(--accent)]"
                            }`}
                        >
                            {path ? (
                                <svg
                                    width={compact ? 11 : 13}
                                    height={compact ? 11 : 13}
                                    viewBox="0 0 24 24"
                                    style={{
                                        fill: isWhite
                                            ? "var(--text-primary)"
                                            : skill.color,
                                        flexShrink: 0,
                                    }}
                                >
                                    <path d={path} />
                                </svg>
                            ) : (
                                <span className="text-[10px]">⚡</span>
                            )}
                            <span className="whitespace-nowrap font-mono-code text-[9.5px] font-semibold text-[var(--text-primary)]">
                                {skill.name === "Tailwind CSS" ? "Tailwind" : skill.name}
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

export default SkillSphere3D;
