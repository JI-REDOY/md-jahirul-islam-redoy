"use client";

import React from "react";
import Image from "next/image";
import { Project } from "@/types/project.types";
import DepthSurface from "../shared/DepthSurface";

interface ProjectCardProps {
    project: Project;
    index: number;
    isSelected: boolean;
    accentColor: string;
    onSelect: () => void;
}

const ProjectCard = ({
    project,
    index,
    isSelected,
    accentColor,
    onSelect,
}: ProjectCardProps) => {
    const idxLabel = String(index + 1).padStart(2, "0");
    const shortTitle = project.title.split("—")[0]?.trim() || project.title;

    return (
        <DepthSurface
            lift="true"
            glowColor={accentColor}
            className="h-full rounded-2xl"
        >
            <button
                type="button"
                onClick={onSelect}
                aria-pressed={isSelected}
                className={`depth-card group relative flex h-full w-full flex-col overflow-hidden rounded-2xl p-2.5 text-left transition-all duration-300 ${
                    isSelected ? "opacity-100" : "opacity-75 hover:opacity-100"
                }`}
                style={
                    isSelected
                        ? {
                              borderColor: accentColor,
                              boxShadow: `0 16px 34px -16px ${accentColor}66`,
                          }
                        : undefined
                }
            >
                {/* Crisp Thumbnail */}
                <div className="relative z-10 aspect-[16/10] w-full overflow-hidden rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)]">
                    {project.image ? (
                        <Image
                            src={project.image}
                            alt={project.title}
                            fill
                            sizes="(max-width: 640px) 48vw, (max-width: 1024px) 30vw, 18vw"
                            className="object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                    ) : (
                        <div className="flex h-full w-full items-center justify-center text-[10px] text-[var(--text-muted)]">
                            Preview
                        </div>
                    )}
                    <span
                        className="absolute left-2 top-2 rounded-md border border-white/10 bg-black/75 px-1.5 py-0.5 font-mono-code text-[10px] font-bold backdrop-blur-sm"
                        style={{ color: isSelected ? accentColor : "#ffffff" }}
                    >
                        {idxLabel}
                    </span>
                </div>

                {/* Label */}
                <div className="relative z-10 mt-2.5 flex flex-col gap-0.5 px-1">
                    <span className="truncate font-heading text-xs font-bold text-[var(--text-primary)] sm:text-[13px]">
                        {shortTitle}
                    </span>
                    <span className="truncate font-mono-code text-[10px] text-[var(--text-secondary)]">
                        {project.tech.slice(0, 2).join(" · ")}
                    </span>
                </div>

                {/* Active Rail */}
                <div
                    className="relative z-10 mt-2.5 h-[3px] w-full rounded-full transition-all duration-300"
                    style={{
                        backgroundColor: isSelected
                            ? accentColor
                            : "var(--border-color)",
                        boxShadow: isSelected ? `0 0 10px ${accentColor}` : "none",
                    }}
                />
            </button>
        </DepthSurface>
    );
};

export default ProjectCard;
