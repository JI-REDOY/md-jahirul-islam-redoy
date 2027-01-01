"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Skill } from "@/types/skill.types";
import { Project } from "@/types/project.types";
import { iconPaths } from "./SkillIconSVG";

interface AdvancedTechGlobeProps {
    skills: Skill[];
    projects: Project[];
    activeSkill: Skill;
    filterCategory: "All" | Skill["category"];
    onSelectSkill: (skill: Skill) => void;
    compact?: boolean;
}

interface Vec3 {
    x: number;
    y: number;
    z: number;
}

interface Edge {
    a: number;
    b: number;
}

interface RGB {
    r: number;
    g: number;
    b: number;
}

function parseColorToRGB(raw: string, fallback: RGB): RGB {
    const str = raw.trim();
    if (!str) return fallback;
    if (str.startsWith("#")) {
        const hex = str.slice(1);
        const full =
            hex.length === 3
                ? hex
                      .split("")
                      .map((c) => c + c)
                      .join("")
                : hex.slice(0, 6);
        const num = Number.parseInt(full, 16);
        if (!Number.isNaN(num)) {
            return {
                r: (num >> 16) & 255,
                g: (num >> 8) & 255,
                b: num & 255,
            };
        }
    }
    const m = str.match(/rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
    if (m) {
        return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]) };
    }
    return fallback;
}

function rgba(c: RGB, a: number): string {
    return `rgba(${c.r}, ${c.g}, ${c.b}, ${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}

// Structured architectural latitude/longitude dot sphere
function buildStructuredGridDots(): { v: Vec3; isMajor: boolean }[] {
    const dots: { v: Vec3; isMajor: boolean }[] = [];
    const latSteps = 14;
    for (let li = 1; li < latSteps; li++) {
        const lat = -Math.PI * 0.45 + (li / latSteps) * (Math.PI * 0.9);
        const cosLat = Math.cos(lat);
        const sinLat = Math.sin(lat);
        const isEq = Math.abs(sinLat) < 0.14;
        const lonSteps = Math.max(10, Math.round(32 * cosLat));
        for (let lo = 0; lo < lonSteps; lo++) {
            const lon = (lo / lonSteps) * Math.PI * 2;
            dots.push({
                v: {
                    x: cosLat * Math.cos(lon),
                    y: sinLat,
                    z: cosLat * Math.sin(lon),
                },
                isMajor: isEq || (li % 3 === 0 && lo % 4 === 0),
            });
        }
    }
    return dots;
}

// Balanced 3-ring distribution (14 or 18 crisp non-overlapping orbital nodes)
function buildBalancedOrbitalPositions(count: number): Vec3[] {
    if (count !== 14 && count !== 18) {
        const pts: Vec3[] = [];
        const ga = Math.PI * (3 - Math.sqrt(5));
        for (let i = 0; i < count; i++) {
            const t = count > 1 ? i / (count - 1) : 0.5;
            const y = 0.6 - t * 1.2;
            const r = Math.sqrt(Math.max(0, 1 - y * y));
            const a = ga * i;
            pts.push({ x: Math.cos(a) * r, y, z: Math.sin(a) * r });
        }
        return pts;
    }

    const tiers: { y: number; n: number; offset: number }[] =
        count === 18
            ? [
                  { y: 0.57, n: 5, offset: 0.18 },
                  { y: 0.0, n: 8, offset: 0.39 },
                  { y: -0.57, n: 5, offset: 0.86 },
              ]
            : [
                  { y: 0.56, n: 4, offset: 0.2 },
                  { y: 0.0, n: 6, offset: 0.52 },
                  { y: -0.56, n: 4, offset: 0.98 },
              ];
    const pts: Vec3[] = [];
    tiers.forEach((tier) => {
        const r = Math.sqrt(Math.max(0, 1 - tier.y * tier.y));
        for (let i = 0; i < tier.n; i++) {
            const a = (i / tier.n) * Math.PI * 2 + tier.offset;
            pts.push({
                x: Math.cos(a) * r,
                y: tier.y,
                z: Math.sin(a) * r,
            });
        }
    });
    return pts;
}

function rotatePoint(p: Vec3, yaw: number, pitch: number): Vec3 {
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const x1 = p.x * cy + p.z * sy;
    const z1 = -p.x * sy + p.z * cy;

    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const y2 = p.y * cp - z1 * sp;
    const z2 = p.y * sp + z1 * cp;

    return { x: x1, y: y2, z: z2 };
}

// Rotates a tilted orbital ring point (gimbal tracks outside the sphere)
function ringPoint(
    angle: number,
    scale: number,
    tiltX: number,
    tiltZ: number
): Vec3 {
    const x0 = Math.cos(angle) * scale;
    const z0 = Math.sin(angle) * scale;
    // Tilt around X
    const y1 = -z0 * Math.sin(tiltX);
    const z1 = z0 * Math.cos(tiltX);
    // Tilt around Z
    const x2 = x0 * Math.cos(tiltZ) - y1 * Math.sin(tiltZ);
    const y2 = x0 * Math.sin(tiltZ) + y1 * Math.cos(tiltZ);
    return { x: x2, y: y2, z: z1 };
}

function shortestAngleDiff(current: number, target: number): number {
    let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
}

function slerpVec(a: Vec3, b: Vec3, t: number): Vec3 {
    const dot = Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z));
    const omega = Math.acos(dot);
    if (omega < 0.001) {
        return {
            x: a.x + (b.x - a.x) * t,
            y: a.y + (b.y - a.y) * t,
            z: a.z + (b.z - a.z) * t,
        };
    }
    const sinO = Math.sin(omega);
    const w0 = Math.sin((1 - t) * omega) / sinO;
    const w1 = Math.sin(t * omega) / sinO;
    return {
        x: w0 * a.x + w1 * b.x,
        y: w0 * a.y + w1 * b.y,
        z: w0 * a.z + w1 * b.z,
    };
}

function skillMatchesProject(skill: Skill, project: Project): boolean {
    const key = skill.name.toLowerCase().replace(".js", "").trim();
    if (
        key === "git" ||
        key === "github" ||
        key === "vs code" ||
        key === "vercel" ||
        key === "html5" ||
        key === "css3" ||
        key === "gemini" ||
        key === "chatgpt" ||
        key === "claude" ||
        key === "copilot"
    ) {
        return true;
    }
    return project.tech.join(" ").toLowerCase().includes(key);
}

function buildConstellationEdges(skills: Skill[], projects: Project[]): Edge[] {
    const sets = skills.map(
        (s) => new Set(projects.filter((p) => skillMatchesProject(s, p)).map((p) => p.id))
    );
    const edges: Edge[] = [];
    const counts = new Array(skills.length).fill(0);

    const pairs: [string, string][] = [
        ["Next.js", "TypeScript"],
        ["Next.js", "Tailwind CSS"],
        ["Next.js", "MongoDB"],
        ["Next.js", "Vercel"],
        ["React", "JavaScript"],
        ["React", "Node.js"],
        ["Node.js", "Express"],
        ["Node.js", "MongoDB"],
        ["TypeScript", "JavaScript"],
        ["HTML5", "CSS3"],
        ["CSS3", "Tailwind CSS"],
        ["Git", "GitHub"],
        ["GitHub", "Vercel"],
        ["VS Code", "Git"],
        ["Gemini", "Next.js"],
        ["Gemini", "TypeScript"],
        ["ChatGPT", "TypeScript"],
        ["Claude", "React"],
        ["Copilot", "VS Code"],
        ["Gemini", "ChatGPT"],
        ["ChatGPT", "Claude"],
    ];

    const add = (a: number, b: number) => {
        if (a < 0 || b < 0 || a === b) return;
        if (edges.some((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a))) return;
        edges.push({ a, b });
        counts[a] += 1;
        counts[b] += 1;
    };

    pairs.forEach(([x, y]) =>
        add(
            skills.findIndex((s) => s.name === x),
            skills.findIndex((s) => s.name === y)
        )
    );

    for (let i = 0; i < skills.length; i++) {
        if (counts[i] >= 2) continue;
        const ranked = skills
            .map((_, j) => {
                if (i === j) return { j, shared: 0 };
                let shared = 0;
                sets[i].forEach((id) => {
                    if (sets[j].has(id)) shared += 1;
                });
                return { j, shared };
            })
            .filter((item) => item.shared > 0)
            .sort((a, b) => b.shared - a.shared);
        for (const r of ranked) {
            if (counts[i] >= 2) break;
            add(i, r.j);
        }
    }
    return edges;
}

const GRID_DOTS = buildStructuredGridDots();
const MERIDIAN_COUNT = 6;
const PARALLELS = [-0.55, 0, 0.55];
const SEGMENTS = 72;
const VERNIER_TICKS = 72;

const GIMBAL_TRACKS = [
    { scale: 1.135, tiltX: 0.44, tiltZ: -0.34, speed: 0.24, dash: [] as number[], alpha: 0.28 },
    { scale: 1.185, tiltX: -0.52, tiltZ: 0.42, speed: -0.18, dash: [3, 6], alpha: 0.2 },
];

const AdvancedTechGlobe = ({
    skills,
    projects,
    activeSkill,
    filterCategory,
    onSelectSkill,
    compact = false,
}: AdvancedTechGlobeProps) => {
    const wrapperRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const touchZoneRef = useRef<HTMLDivElement>(null);
    const nodeRefs = useRef<(HTMLButtonElement | null)[]>([]);
    const bearingRef = useRef<HTMLSpanElement>(null);
    const statusTextRef = useRef<HTMLSpanElement>(null);

    const positions = useMemo(
        () => buildBalancedOrbitalPositions(skills.length),
        [skills.length]
    );
    const edges = useMemo(
        () => buildConstellationEdges(skills, projects),
        [skills, projects]
    );

    const filteredSkills = useMemo(
        () =>
            filterCategory === "All"
                ? skills
                : skills.filter((s) => s.category === filterCategory),
        [skills, filterCategory]
    );

    const activeIndex = useMemo(
        () => Math.max(0, skills.findIndex((s) => s.name === activeSkill.name)),
        [skills, activeSkill.name]
    );

    const connectedIndices = useMemo(() => {
        const set = new Set<number>();
        edges.forEach((e) => {
            if (e.a === activeIndex) set.add(e.b);
            if (e.b === activeIndex) set.add(e.a);
        });
        return set;
    }, [edges, activeIndex]);

    const connectedRef = useRef<Set<number>>(connectedIndices);
    useEffect(() => {
        connectedRef.current = connectedIndices;
    }, [connectedIndices]);

    const connectedSkills = useMemo(
        () => Array.from(connectedIndices).map((i) => skills[i]).filter(Boolean),
        [connectedIndices, skills]
    );

    const [isDragging, setIsDragging] = useState(false);
    const [paused, setPaused] = useState(false);
    const [fastSpin, setFastSpin] = useState(false);

    const stateRef = useRef({
        yaw: 0.35,
        pitch: 0.16,
        velYaw: 0,
        velPitch: 0,
        targetYaw: null as number | null,
        targetPitch: null as number | null,
        pointerId: null as number | null,
        pointerDown: false,
        dragging: false,
        dragStartX: 0,
        dragStartY: 0,
        suppressClickUntil: 0,
        hoveringNode: false,
        hoverEdgeIndex: null as number | null,
        paused: false,
        fastSpin: false,
        lastX: 0,
        lastY: 0,
        lastInteract: 0,
        lastHudWrite: 0,
        inView: true,
        activeIndex,
        filterCategory,
    });

    const themeRef = useRef<{
        isLight: boolean;
        accent: RGB;
        ink: RGB;
        muted: RGB;
        surface: RGB;
        bg: RGB;
    }>({
        isLight: false,
        accent: { r: 244, g: 244, b: 245 },
        ink: { r: 244, g: 244, b: 245 },
        muted: { r: 152, g: 152, b: 162 },
        surface: { r: 20, g: 20, b: 23 },
        bg: { r: 9, g: 9, b: 11 },
    });

    const focusNode = useCallback(
        (idx: number) => {
            const p = positions[idx];
            if (!p) return;
            const targetYaw = -Math.atan2(p.x, p.z);
            const horiz = Math.hypot(p.x, p.z);
            const targetPitch = Math.max(-0.42, Math.min(0.42, Math.atan2(p.y, horiz) * 0.55));
            stateRef.current.targetYaw = targetYaw;
            stateRef.current.targetPitch = targetPitch;
            stateRef.current.velYaw = 0;
            stateRef.current.velPitch = 0;
        },
        [positions]
    );

    useEffect(() => {
        stateRef.current.activeIndex = activeIndex;
        focusNode(activeIndex);
    }, [activeIndex, focusNode]);

    useEffect(() => {
        stateRef.current.filterCategory = filterCategory;
    }, [filterCategory]);

    useEffect(() => {
        stateRef.current.paused = paused;
    }, [paused]);

    useEffect(() => {
        stateRef.current.fastSpin = fastSpin;
    }, [fastSpin]);

    const handleStep = useCallback(
        (dir: -1 | 1) => {
            const pool = filteredSkills.length ? filteredSkills : skills;
            const cur = pool.findIndex((s) => s.name === activeSkill.name);
            const nextIdx = (cur + dir + pool.length) % pool.length;
            const next = pool[nextIdx];
            if (next) onSelectSkill(next);
        },
        [activeSkill.name, filteredSkills, onSelectSkill, skills]
    );

    const handleReset = useCallback(() => {
        setPaused(false);
        focusNode(activeIndex);
        stateRef.current.lastInteract = performance.now();
    }, [activeIndex, focusNode]);

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        if ((e.target as HTMLElement).closest("button")) return;
        if (e.key === "ArrowRight") {
            e.preventDefault();
            handleStep(1);
        } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            handleStep(-1);
        } else if (e.key === " ") {
            e.preventDefault();
            setPaused((prev) => !prev);
        } else if (e.key.toLowerCase() === "r") {
            e.preventDefault();
            handleReset();
        }
    };

    useEffect(() => {
        const readTokens = () => {
            const root = document.documentElement;
            const cs = getComputedStyle(root);
            const attr = root.getAttribute("data-theme") ?? "dark-titanium";
            themeRef.current = {
                isLight: attr.startsWith("light"),
                accent: parseColorToRGB(cs.getPropertyValue("--accent"), {
                    r: 244,
                    g: 244,
                    b: 245,
                }),
                ink: parseColorToRGB(cs.getPropertyValue("--text-primary"), {
                    r: 244,
                    g: 244,
                    b: 245,
                }),
                muted: parseColorToRGB(cs.getPropertyValue("--text-muted"), {
                    r: 152,
                    g: 152,
                    b: 162,
                }),
                surface: parseColorToRGB(cs.getPropertyValue("--bg-card-solid"), {
                    r: 20,
                    g: 20,
                    b: 23,
                }),
                bg: parseColorToRGB(cs.getPropertyValue("--bg-primary"), {
                    r: 9,
                    g: 9,
                    b: 11,
                }),
            };
        };

        readTokens();
        const mo = new MutationObserver(readTokens);
        mo.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ["data-theme"],
        });
        return () => mo.disconnect();
    }, []);

    useEffect(() => {
        const el = wrapperRef.current;
        if (!el || typeof IntersectionObserver === "undefined") return;
        const io = new IntersectionObserver(
            ([entry]) => {
                stateRef.current.inView = entry.isIntersecting;
            },
            { threshold: 0.05 }
        );
        io.observe(el);
        return () => io.disconnect();
    }, []);

    useEffect(() => {
        const wrapper = wrapperRef.current;
        const canvas = canvasRef.current;
        if (!wrapper || !canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        let width = 0;
        let height = 0;
        let dpr = 1;
        let rafId = 0;
        const startTime = performance.now();

        // Preload transparent brand mark once + cache theme-tinted offscreen bitmap
        const logoImg = new Image();
        logoImg.src = "/whiteLogo.png";
        let logoLoaded = false;
        const tintCanvas = document.createElement("canvas");
        let lastTintKey = "";

        logoImg.onload = () => {
            logoLoaded = true;
            lastTintKey = "";
            if (width > 1 && height > 1) drawFrame(performance.now());
        };

        const getTintedLogo = (theme: typeof themeRef.current): HTMLCanvasElement | null => {
            if (!logoLoaded || logoImg.naturalWidth === 0) return null;
            const key = `${theme.isLight ? "L" : "D"}-${theme.accent.r},${theme.accent.g},${theme.accent.b}-${theme.ink.r},${theme.ink.g},${theme.ink.b}`;
            if (key === lastTintKey && tintCanvas.width > 0) return tintCanvas;

            const cw = 220;
            const ch = Math.max(1, Math.round((cw * logoImg.naturalHeight) / logoImg.naturalWidth));
            tintCanvas.width = cw;
            tintCanvas.height = ch;
            const tctx = tintCanvas.getContext("2d");
            if (!tctx) return null;

            tctx.clearRect(0, 0, cw, ch);
            tctx.globalCompositeOperation = "source-over";
            tctx.drawImage(logoImg, 0, 0, cw, ch);
            tctx.globalCompositeOperation = "source-in";
            const grad = tctx.createLinearGradient(0, 0, cw * 0.25, ch);
            if (theme.isLight) {
                grad.addColorStop(0, rgba(theme.ink, 0.94));
                grad.addColorStop(1, rgba(theme.accent, 0.94));
            } else {
                grad.addColorStop(0, rgba(theme.ink, 0.96));
                grad.addColorStop(0.58, rgba(theme.ink, 0.85));
                grad.addColorStop(1, rgba(theme.accent, 0.96));
            }
            tctx.fillStyle = grad;
            tctx.fillRect(0, 0, cw, ch);
            tctx.globalCompositeOperation = "source-over";
            lastTintKey = key;
            return tintCanvas;
        };

        const syncSize = (): boolean => {
            const rect = wrapper.getBoundingClientRect();
            const nw = Math.max(1, Math.round(rect.width));
            const nh = Math.max(1, Math.round(rect.height));
            const nd = nw < 480 ? Math.min(1.5, window.devicePixelRatio || 1) : Math.min(2, window.devicePixelRatio || 1);
            if (nw === width && nh === height && nd === dpr) return false;
            width = nw;
            height = nh;
            dpr = nd;
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);

            // Sync invisible circular touch-capture overlay to match the exact rendered globe sphere
            const tz = touchZoneRef.current;
            if (tz) {
                const isSmall = width < 480;
                const cx = width / 2;
                const cy = height / 2 - (isSmall ? 30 : 22);
                const r = isSmall
                    ? Math.min(width * 0.365, height * 0.305)
                    : Math.min(width, height) * (compact ? 0.335 : 0.35);
                tz.style.left = `${(cx - r).toFixed(1)}px`;
                tz.style.top = `${(cy - r).toFixed(1)}px`;
                tz.style.width = `${(r * 2).toFixed(1)}px`;
                tz.style.height = `${(r * 2).toFixed(1)}px`;
            }
            return true;
        };

        const nodeCache: { op: string; z: string; pe: string }[] = [];

        const drawGimbalPass = (
            pass: "back" | "front",
            cx: number,
            cy: number,
            radius: number,
            elapsed: number,
            theme: typeof themeRef.current,
            yawDrift: number
        ) => {
            GIMBAL_TRACKS.forEach((tr, ti) => {
                const segs = 96;
                ctx.save();
                ctx.strokeStyle = rgba(
                    theme.accent,
                    theme.isLight ? tr.alpha * 0.9 : tr.alpha * (pass === "front" ? 1.0 : 0.42)
                );
                ctx.lineWidth = pass === "front" ? 0.95 : 0.7;
                if (tr.dash.length) ctx.setLineDash(tr.dash);
                ctx.beginPath();
                let pen = false;
                for (let s = 0; s <= segs; s++) {
                    const a = (s / segs) * Math.PI * 2;
                    const pt = ringPoint(
                        a,
                        tr.scale * radius,
                        tr.tiltX + Math.sin(yawDrift * 0.4) * 0.08,
                        tr.tiltZ
                    );
                    const match = pass === "back" ? pt.z <= 0 : pt.z >= 0;
                    if (!match) {
                        pen = false;
                        continue;
                    }
                    const sx = cx + pt.x;
                    const sy = cy - pt.y;
                    if (!pen) {
                        ctx.moveTo(sx, sy);
                        pen = true;
                    } else {
                        ctx.lineTo(sx, sy);
                    }
                }
                ctx.stroke();
                ctx.restore();

                // Orbiting luminous satellite photon bead
                if (!reduced) {
                    const beadAngle = elapsed * tr.speed * (stateRef.current.fastSpin ? 2.1 : 1) + ti * 2.4;
                    const bp = ringPoint(
                        beadAngle,
                        tr.scale * radius,
                        tr.tiltX + Math.sin(yawDrift * 0.4) * 0.08,
                        tr.tiltZ
                    );
                    const match = pass === "back" ? bp.z <= 0 : bp.z >= 0;
                    if (match) {
                        const sx = cx + bp.x;
                        const sy = cy - bp.y;
                        const glowR = pass === "front" ? 6.5 : 4.2;
                        const bg = ctx.createRadialGradient(sx, sy, 0.5, sx, sy, glowR);
                        bg.addColorStop(0, rgba(theme.accent, pass === "front" ? 0.85 : 0.35));
                        bg.addColorStop(1, rgba(theme.accent, 0));
                        ctx.fillStyle = bg;
                        ctx.beginPath();
                        ctx.arc(sx, sy, glowR, 0, Math.PI * 2);
                        ctx.fill();

                        ctx.fillStyle = theme.isLight
                            ? rgba(theme.accent, 0.95)
                            : pass === "front"
                              ? "#ffffff"
                              : rgba(theme.ink, 0.65);
                        ctx.beginPath();
                        ctx.arc(sx, sy, pass === "front" ? 1.8 : 1.2, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
            });
        };

        const drawFrame = (now: number) => {
            if (width <= 1 || height <= 1) return;
            const st = stateRef.current;
            const theme = themeRef.current;
            const elapsed = (now - startTime) * 0.001;

            if (!st.dragging) {
                if (st.targetYaw !== null && st.targetPitch !== null) {
                    const dy = shortestAngleDiff(st.yaw, st.targetYaw);
                    const dp = st.targetPitch - st.pitch;
                    if (reduced) {
                        st.yaw = st.targetYaw;
                        st.pitch = st.targetPitch;
                        st.targetYaw = null;
                        st.targetPitch = null;
                    } else {
                        st.yaw += dy * 0.09;
                        st.pitch += dp * 0.09;
                        if (Math.abs(dy) < 0.004 && Math.abs(dp) < 0.004) {
                            st.targetYaw = null;
                            st.targetPitch = null;
                        }
                    }
                } else {
                    const isMobileDrag = width < 480;
                    st.yaw += st.velYaw;
                    st.pitch = Math.max(-0.55, Math.min(0.55, st.pitch + st.velPitch));
                    st.velYaw *= isMobileDrag ? 0.955 : 0.93;
                    st.velPitch *= isMobileDrag ? 0.945 : 0.92;
                    if (
                        !reduced &&
                        !st.paused &&
                        !st.hoveringNode &&
                        st.hoverEdgeIndex === null &&
                        now - st.lastInteract > 800
                    ) {
                        st.yaw += st.fastSpin ? 0.0135 : 0.0068;
                    }
                }
            }

            // Throttled live HUD telemetry update (zero React re-renders!)
            if (now - st.lastHudWrite > 110) {
                st.lastHudWrite = now;
                if (bearingRef.current) {
                    const degY = (((-st.yaw * 180) / Math.PI) % 360 + 360) % 360;
                    const degP = (st.pitch * 180) / Math.PI;
                    const pSign = degP >= 0 ? "+" : "";
                    bearingRef.current.textContent = `${String(Math.round(degY)).padStart(3, "0")}° · ${pSign}${Math.round(degP)}°`;
                }
                if (statusTextRef.current) {
                    statusTextRef.current.textContent = st.dragging
                        ? "Dragging"
                        : st.paused
                          ? "Paused"
                          : st.hoveringNode || st.hoverEdgeIndex !== null
                            ? "Locked"
                            : st.fastSpin
                              ? "Turbo 2×"
                              : "Orbiting";
                }
            }

            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, width, height);

            const isSmall = width < 480;
            const segs = isSmall ? 36 : SEGMENTS;
            const arcSteps = isSmall ? 16 : 28;
            const cx = width / 2;
            const cy = height / 2 - (isSmall ? 30 : 22);
            const radius = isSmall
                ? Math.min(width * 0.365, height * 0.305)
                : Math.min(width, height) * (compact ? 0.335 : 0.35);

            const ortho = (v: Vec3, scaleR = radius) => ({
                x: cx + v.x * scaleR,
                y: cy - v.y * scaleR,
                z: v.z,
            });

            // 1. Soft atmospheric optical halo behind sphere
            const ambient = ctx.createRadialGradient(cx, cy, radius * 0.72, cx, cy, radius * 1.42);
            ambient.addColorStop(0, rgba(theme.accent, theme.isLight ? 0.08 : 0.16));
            ambient.addColorStop(0.55, rgba(theme.accent, theme.isLight ? 0.03 : 0.05));
            ambient.addColorStop(1, rgba(theme.accent, 0));
            ctx.fillStyle = ambient;
            ctx.beginPath();
            ctx.arc(cx, cy, radius * 1.42, 0, Math.PI * 2);
            ctx.fill();

            // 1.2. CNC Astrolabe Vernier Dial Ring (rotates subtly with drag!)
            const dialR = radius * 1.19;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(st.yaw * 0.32);

            ctx.strokeStyle = rgba(theme.ink, theme.isLight ? 0.1 : 0.09);
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.arc(0, 0, dialR, 0, Math.PI * 2);
            ctx.stroke();

            for (let i = 0; i < VERNIER_TICKS; i++) {
                const a = (i / VERNIER_TICKS) * Math.PI * 2;
                const isCard = i % 18 === 0;
                const isMaj = i % 6 === 0;
                const inner = dialR - (isCard ? 8 : isMaj ? 5 : 2.5);
                ctx.strokeStyle = isCard
                    ? rgba(theme.accent, theme.isLight ? 0.65 : 0.7)
                    : isMaj
                      ? rgba(theme.accent, theme.isLight ? 0.28 : 0.3)
                      : rgba(theme.ink, theme.isLight ? 0.12 : 0.12);
                ctx.lineWidth = isCard ? 1.35 : isMaj ? 0.9 : 0.6;
                ctx.beginPath();
                ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
                ctx.lineTo(Math.cos(a) * (dialR + (isCard ? 3 : 0)), Math.sin(a) * (dialR + (isCard ? 3 : 0)));
                ctx.stroke();
            }
            ctx.restore();

            // Back half of tilted orbital gimbal tracks
            drawGimbalPass("back", cx, cy, radius, elapsed, theme, st.yaw);

            // 2. Machined Optical Sapphire Sphere Core
            ctx.save();
            ctx.beginPath();
            ctx.arc(cx, cy, radius, 0, Math.PI * 2);
            ctx.clip();

            const core = ctx.createRadialGradient(
                cx - radius * 0.24,
                cy - radius * 0.3,
                radius * 0.04,
                cx,
                cy,
                radius
            );
            if (theme.isLight) {
                core.addColorStop(0, "rgba(255, 255, 255, 0.98)");
                core.addColorStop(0.68, "rgba(241, 240, 235, 0.96)");
                core.addColorStop(1, rgba(theme.accent, 0.17));
            } else {
                core.addColorStop(0, rgba(theme.surface, 0.92));
                core.addColorStop(0.66, rgba(theme.bg, 0.97));
                core.addColorStop(1, rgba(theme.accent, 0.14));
            }
            ctx.fillStyle = core;
            ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

            // Soft back-hemisphere meridians (ghosted smoked-glass 3D depth!)
            for (let m = 0; m < MERIDIAN_COUNT; m++) {
                const lon = (m / MERIDIAN_COUNT) * Math.PI;
                ctx.beginPath();
                let pen = false;
                for (let s = 0; s <= segs; s++) {
                    const lat = (s / segs) * Math.PI * 2;
                    const r = rotatePoint(
                        {
                            x: Math.cos(lat) * Math.cos(lon),
                            y: Math.sin(lat),
                            z: Math.cos(lat) * Math.sin(lon),
                        },
                        st.yaw,
                        st.pitch
                    );
                    if (r.z > 0) {
                        pen = false;
                        continue;
                    }
                    const p = ortho(r);
                    if (!pen) {
                        ctx.moveTo(p.x, p.y);
                        pen = true;
                    } else ctx.lineTo(p.x, p.y);
                }
                ctx.strokeStyle = rgba(theme.accent, theme.isLight ? 0.05 : 0.055);
                ctx.lineWidth = 0.65;
                ctx.stroke();
            }

            // 2.5. Recessed Floating Brand Logo Inside Glass Core
            const tintedLogo = getTintedLogo(theme);
            if (tintedLogo) {
                const bob = reduced ? 0 : Math.sin(elapsed * 1.45) * radius * 0.022;
                const swayX = Math.sin(st.yaw * 0.5) * radius * 0.022;
                const swayY = Math.sin(st.pitch) * radius * 0.028;
                const lx = cx + swayX;
                const ly = cy + bob + swayY;

                const logoH = radius * (compact ? 0.27 : 0.305);
                const logoW = logoH * (tintedLogo.width / tintedLogo.height);

                // Inner core energy halo behind mark
                const auraR = radius * 0.38;
                const aura = ctx.createRadialGradient(lx, ly, radius * 0.02, lx, ly, auraR);
                aura.addColorStop(0, rgba(theme.accent, theme.isLight ? 0.12 : 0.19));
                aura.addColorStop(0.55, rgba(theme.accent, theme.isLight ? 0.03 : 0.045));
                aura.addColorStop(1, rgba(theme.accent, 0));
                ctx.fillStyle = aura;
                ctx.beginPath();
                ctx.arc(lx, ly, auraR, 0, Math.PI * 2);
                ctx.fill();

                // Whisper-subtle core pulse ring around emblem
                if (!reduced) {
                    const pulseT = (elapsed * 0.42) % 1;
                    ctx.strokeStyle = rgba(theme.accent, (1 - pulseT) * (theme.isLight ? 0.14 : 0.18));
                    ctx.lineWidth = 0.75;
                    ctx.beginPath();
                    ctx.arc(lx, ly, logoH * 0.55 + pulseT * radius * 0.28, 0, Math.PI * 2);
                    ctx.stroke();
                }

                // Levitation shadow ellipse beneath mark
                const shadowY = cy + logoH * 0.72 + swayY * 0.35;
                const pulseScale = reduced ? 1 : 0.94 + Math.sin(elapsed * 1.45 + Math.PI) * 0.07;
                ctx.save();
                ctx.strokeStyle = rgba(theme.accent, theme.isLight ? 0.14 : 0.19);
                ctx.lineWidth = 0.85;
                ctx.beginPath();
                ctx.ellipse(
                    lx,
                    shadowY,
                    logoW * 0.62 * pulseScale,
                    logoW * 0.14 * pulseScale,
                    0,
                    0,
                    Math.PI * 2
                );
                ctx.stroke();
                ctx.restore();

                // Recessed low-opacity emblem
                ctx.save();
                ctx.globalAlpha = theme.isLight ? 0.28 : 0.34;
                if (!theme.isLight && !isSmall) {
                    ctx.shadowColor = rgba(theme.accent, 0.38);
                    ctx.shadowBlur = 16;
                }
                const breathX = reduced ? 1 : 0.96 + Math.cos(elapsed * 1.05) * 0.04;
                ctx.translate(lx, ly);
                ctx.scale(breathX, 1);
                ctx.drawImage(tintedLogo, -logoW / 2, -logoH / 2, logoW, logoH);
                ctx.restore();

                // Soft optical glass veil over emblem so front shell sits clearly ahead
                const veil = ctx.createRadialGradient(
                    cx - radius * 0.14,
                    cy - radius * 0.18,
                    radius * 0.02,
                    cx,
                    cy,
                    radius * 0.45
                );
                if (theme.isLight) {
                    veil.addColorStop(0, "rgba(255, 255, 255, 0.28)");
                    veil.addColorStop(1, "rgba(255, 255, 255, 0)");
                } else {
                    veil.addColorStop(0, rgba(theme.surface, 0.22));
                    veil.addColorStop(0.55, rgba(theme.bg, 0.11));
                    veil.addColorStop(1, rgba(theme.bg, 0));
                }
                ctx.fillStyle = veil;
                ctx.beginPath();
                ctx.arc(cx, cy, radius * 0.45, 0, Math.PI * 2);
                ctx.fill();
            }

            // 3. Crisp front-hemisphere meridian & parallel ribs
            for (let m = 0; m < MERIDIAN_COUNT; m++) {
                const lon = (m / MERIDIAN_COUNT) * Math.PI;
                ctx.beginPath();
                let pen = false;
                for (let s = 0; s <= segs; s++) {
                    const lat = (s / segs) * Math.PI * 2;
                    const r = rotatePoint(
                        {
                            x: Math.cos(lat) * Math.cos(lon),
                            y: Math.sin(lat),
                            z: Math.cos(lat) * Math.sin(lon),
                        },
                        st.yaw,
                        st.pitch
                    );
                    if (r.z < 0) {
                        pen = false;
                        continue;
                    }
                    const p = ortho(r);
                    if (!pen) {
                        ctx.moveTo(p.x, p.y);
                        pen = true;
                    } else ctx.lineTo(p.x, p.y);
                }
                ctx.strokeStyle = rgba(theme.accent, theme.isLight ? 0.16 : 0.145);
                ctx.lineWidth = 0.78;
                ctx.stroke();
            }

            PARALLELS.forEach((latY) => {
                const lr = Math.sqrt(Math.max(0, 1 - latY * latY));
                ctx.beginPath();
                let pen = false;
                for (let s = 0; s <= segs; s++) {
                    const a = (s / segs) * Math.PI * 2;
                    const r = rotatePoint(
                        { x: Math.cos(a) * lr, y: latY, z: Math.sin(a) * lr },
                        st.yaw,
                        st.pitch
                    );
                    if (r.z < 0) {
                        pen = false;
                        continue;
                    }
                    const p = ortho(r);
                    if (!pen) {
                        ctx.moveTo(p.x, p.y);
                        pen = true;
                    } else ctx.lineTo(p.x, p.y);
                }
                const eq = latY === 0;
                ctx.strokeStyle = rgba(theme.accent, eq ? 0.38 : 0.14);
                ctx.lineWidth = eq ? 1.05 : 0.75;
                ctx.stroke();
            });

            // 4. Structured latitude/longitude dot matrix
            for (let i = 0; i < GRID_DOTS.length; i++) {
                const d = GRID_DOTS[i];
                const r = rotatePoint(d.v, st.yaw, st.pitch);
                if (r.z < -0.25) continue;
                const p = ortho(r);
                const depth = Math.max(0, (r.z + 0.25) / 1.25);

                if (r.z < 0) {
                    ctx.fillStyle = rgba(theme.muted, theme.isLight ? 0.12 : 0.1);
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, 0.85, 0, Math.PI * 2);
                    ctx.fill();
                } else if (d.isMajor) {
                    ctx.fillStyle = rgba(theme.accent, 0.32 + depth * 0.54);
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, 1.35 + depth * 0.55, 0, Math.PI * 2);
                    ctx.fill();
                } else {
                    ctx.fillStyle = rgba(
                        theme.isLight ? theme.accent : theme.ink,
                        0.12 + depth * (theme.isLight ? 0.24 : 0.3)
                    );
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, 0.9 + depth * 0.4, 0, Math.PI * 2);
                    ctx.fill();
                }
            }

            // 5. Dual-layer Glowing Great-Circle Geodesic Arcs + Hover Spotlight!
            const rotatedSkills = positions.map((pos) => rotatePoint(pos, st.yaw, st.pitch));
            const activeIdx = st.activeIndex;
            const hoverIdx = st.hoverEdgeIndex;

            edges.forEach((edge, eIdx) => {
                const pA = rotatedSkills[edge.a];
                const pB = rotatedSkills[edge.b];
                if (!pA || !pB) return;

                const isHighlighted = edge.a === activeIdx || edge.b === activeIdx;
                const isHoverBeam =
                    hoverIdx !== null &&
                    isHighlighted &&
                    (edge.a === hoverIdx || edge.b === hoverIdx);

                if (!isHighlighted && pA.z < -0.2 && pB.z < -0.2) return;

                const traceArc = () => {
                    ctx.beginPath();
                    let pen = false;
                    for (let s = 0; s <= arcSteps; s++) {
                        const pt = slerpVec(pA, pB, s / arcSteps);
                        if (pt.z < -0.05) {
                            pen = false;
                            continue;
                        }
                        const p = ortho(pt);
                        if (!pen) {
                            ctx.moveTo(p.x, p.y);
                            pen = true;
                        } else ctx.lineTo(p.x, p.y);
                    }
                };

                if (isHighlighted) {
                    const dimOther = hoverIdx !== null && !isHoverBeam;
                    // Outer soft optical bloom stroke
                    traceArc();
                    ctx.strokeStyle = rgba(
                        theme.accent,
                        dimOther ? 0.14 : isHoverBeam ? 0.48 : 0.28
                    );
                    ctx.lineWidth = isHoverBeam ? 6.5 : 4.2;
                    ctx.stroke();

                    // Razor crisp core geodesic stroke
                    traceArc();
                    ctx.strokeStyle = rgba(
                        theme.accent,
                        dimOther ? 0.35 : isHoverBeam ? 1 : theme.isLight ? 0.88 : 0.94
                    );
                    ctx.lineWidth = isHoverBeam ? 2.2 : 1.5;
                    ctx.stroke();

                    if (!reduced && !dimOther) {
                        const speedMul = isHoverBeam ? 0.72 : 0.46;
                        const t = (elapsed * speedMul + eIdx * 0.19) % 1;
                        const pt = slerpVec(pA, pB, t);
                        if (pt.z > 0) {
                            const p = ortho(pt);
                            ctx.fillStyle = rgba(theme.accent, 0.38);
                            ctx.beginPath();
                            ctx.arc(p.x, p.y, isHoverBeam ? 7.5 : 5.5, 0, Math.PI * 2);
                            ctx.fill();
                            ctx.fillStyle = theme.isLight ? "#ffffff" : "#f8fafc";
                            ctx.beginPath();
                            ctx.arc(p.x, p.y, isHoverBeam ? 2.5 : 2, 0, Math.PI * 2);
                            ctx.fill();
                        }
                    }
                } else {
                    traceArc();
                    ctx.strokeStyle = rgba(theme.ink, theme.isLight ? 0.085 : 0.075);
                    ctx.lineWidth = 0.75;
                    ctx.stroke();
                }
            });

            // Surface anchor pins beneath each tech node (O(1) Set lookup!)
            const connSet = connectedRef.current;
            rotatedSkills.forEach((r, idx) => {
                if (r.z < -0.05) return;
                const p = ortho(r);
                const isActive = idx === activeIdx;
                const isConn = connSet.has(idx);
                ctx.fillStyle = isActive
                    ? rgba(theme.accent, 1)
                    : isConn
                      ? rgba(theme.accent, 0.85)
                      : rgba(theme.ink, 0.42);
                ctx.beginPath();
                ctx.arc(p.x, p.y, isActive ? 3.8 : isConn ? 2.5 : 1.7, 0, Math.PI * 2);
                ctx.fill();
            });

            // Crisp Fresnel top-left rim sheen for machined crystal glass feel
            const rimSheen = ctx.createRadialGradient(
                cx - radius * 0.42,
                cy - radius * 0.42,
                radius * 0.08,
                cx - radius * 0.25,
                cy - radius * 0.25,
                radius * 0.92
            );
            rimSheen.addColorStop(0, theme.isLight ? "rgba(255,255,255,0.42)" : "rgba(255,255,255,0.11)");
            rimSheen.addColorStop(0.35, "rgba(255,255,255,0)");
            ctx.fillStyle = rimSheen;
            ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

            ctx.restore(); // END sphere clip

            // 6. Double-machined sapphire sphere circumference rim
            ctx.strokeStyle = rgba(theme.accent, theme.isLight ? 0.44 : 0.5);
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.arc(cx, cy, radius, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = rgba(theme.ink, theme.isLight ? 0.14 : 0.12);
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.arc(cx, cy, radius - 3, 0, Math.PI * 2);
            ctx.stroke();

            // Front half of tilted orbital gimbal tracks + photon beads
            drawGimbalPass("front", cx, cy, radius, elapsed, theme, st.yaw);

            // Radar pulse on active anchor (outside clip)
            const activeRot = rotatedSkills[activeIdx];
            if (activeRot && activeRot.z > 0 && !reduced) {
                const ap = ortho(activeRot);
                const phase = (elapsed * 0.9) % 1;
                ctx.strokeStyle = rgba(theme.accent, (1 - phase) * 0.58);
                ctx.lineWidth = 1.3;
                ctx.beginPath();
                ctx.arc(ap.x, ap.y, 7 + phase * 20, 0, Math.PI * 2);
                ctx.stroke();
            }

            // 7. GPU-positioned real-brand orbital skill pills
            rotatedSkills.forEach((r, idx) => {
                const btn = nodeRefs.current[idx];
                if (!btn) return;
                const p = ortho(r, radius * 1.0);
                const isActive = idx === activeIdx;
                const isHoverEdge = hoverIdx === idx;
                const matchesCat =
                    st.filterCategory === "All" || skills[idx]?.category === st.filterCategory;

                const depth = (r.z + 1) * 0.5;
                const scale = isActive
                    ? isSmall ? 1.04 : 1.07
                    : isHoverEdge
                      ? 1.05
                      : (isSmall ? 0.72 : 0.72) + depth * (isSmall ? 0.24 : 0.28);
                let opacity = isActive || isHoverEdge
                    ? 1
                    : isSmall
                      ? r.z < -0.04
                          ? 0
                          : 0.45 + r.z * 0.55
                      : r.z < -0.15
                        ? 0.08 + depth * 0.16
                        : 0.42 + depth * 0.58;
                if (!matchesCat && !isActive && !isHoverEdge) opacity *= isSmall ? 0.14 : 0.24;

                btn.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(2)})`;
                const nextOp = opacity.toFixed(2);
                const nextZ = String(
                    isActive ? 220 : isHoverEdge ? 210 : Math.round(depth * 100)
                );
                const nextPe =
                    isActive || (isSmall ? r.z >= -0.02 : r.z > -0.15)
                        ? "auto"
                        : "none";
                const prev = nodeCache[idx];
                if (!prev || prev.op !== nextOp) btn.style.opacity = nextOp;
                if (!prev || prev.z !== nextZ) btn.style.zIndex = nextZ;
                if (!prev || prev.pe !== nextPe) btn.style.pointerEvents = nextPe;
                nodeCache[idx] = { op: nextOp, z: nextZ, pe: nextPe };
            });
        };

        const resizeHandler = () => {
            if (syncSize()) drawFrame(performance.now());
        };

        syncSize();
        drawFrame(performance.now());

        const ro =
            typeof ResizeObserver !== "undefined" ? new ResizeObserver(resizeHandler) : null;
        ro?.observe(wrapper);

        const tick = (now: number) => {
            if (stateRef.current.inView) drawFrame(now);
            rafId = requestAnimationFrame(tick);
        };

        if (!reduced) rafId = requestAnimationFrame(tick);

        return () => {
            cancelAnimationFrame(rafId);
            ro?.disconnect();
        };
    }, [compact, edges, positions, skills]);

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        if ((e.target as HTMLElement).closest("[data-globe-dock]")) return;

        // On touch devices, ONLY spin the globe when touching inside the circular sphere!
        // Swipes anywhere in the empty space around the sphere scroll the page naturally.
        if (e.pointerType === "touch" && !(e.target as HTMLElement).closest("button")) {
            const rect = e.currentTarget.getBoundingClientRect();
            const isSmall = rect.width < 480;
            const cx = rect.width / 2;
            const cy = rect.height / 2 - (isSmall ? 30 : 22);
            const r = isSmall
                ? Math.min(rect.width * 0.365, rect.height * 0.305)
                : Math.min(rect.width, rect.height) * (compact ? 0.335 : 0.35);
            const dist = Math.hypot(e.clientX - rect.left - cx, e.clientY - rect.top - cy);
            if (dist > r * 1.04) return;
        }

        const st = stateRef.current;
        if (st.pointerId !== null && st.pointerId !== e.pointerId) return;
        st.pointerId = e.pointerId;
        st.pointerDown = true;
        st.dragging = false;
        st.dragStartX = e.clientX;
        st.dragStartY = e.clientY;
        st.lastX = e.clientX;
        st.lastY = e.clientY;
        st.lastInteract = performance.now();
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        const st = stateRef.current;
        if (!st.pointerDown || st.pointerId !== e.pointerId) return;

        const dx = e.clientX - st.lastX;
        const dy = e.clientY - st.lastY;

        if (!st.dragging) {
            const moved = Math.hypot(
                e.clientX - st.dragStartX,
                e.clientY - st.dragStartY
            );
            if (moved < 6) return;
            st.dragging = true;
            st.targetYaw = null;
            st.targetPitch = null;
            st.suppressClickUntil = performance.now() + 300;
            try {
                e.currentTarget.setPointerCapture?.(e.pointerId);
            } catch {
                // pointer capture optional
            }
            setIsDragging(true);
        }

        const isTouch = e.pointerType === "touch";
        const sensY = isTouch ? 0.013 : 0.0085;
        const sensP = isTouch ? 0.01 : 0.0068;
        st.lastX = e.clientX;
        st.lastY = e.clientY;
        st.yaw += dx * sensY;
        st.pitch = Math.max(-0.55, Math.min(0.55, st.pitch + dy * sensP));
        st.velYaw = Math.max(-0.11, Math.min(0.11, dx * (isTouch ? 0.0085 : 0.0052)));
        st.velPitch = Math.max(-0.07, Math.min(0.07, dy * (isTouch ? 0.006 : 0.004)));
        st.lastInteract = performance.now();
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
        const st = stateRef.current;
        if (st.pointerId !== null && st.pointerId !== e.pointerId) return;
        if (st.dragging) {
            st.suppressClickUntil = performance.now() + 260;
            try {
                e.currentTarget.releasePointerCapture?.(e.pointerId);
            } catch {
                // ignore
            }
            setIsDragging(false);
        }
        st.pointerId = null;
        st.pointerDown = false;
        st.dragging = false;
        st.lastInteract = performance.now();
    };

    const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
        if ((e.target as HTMLElement).closest("button")) return;
        setPaused((prev) => !prev);
    };

    return (
        <div
            ref={wrapperRef}
            tabIndex={0}
            onKeyDown={handleKeyDown}
            onDoubleClick={handleDoubleClick}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`relative w-full select-none outline-none touch-pan-y focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-4 focus-visible:ring-offset-[var(--bg-primary)] ${
                compact ? "h-[380px] sm:h-[415px]" : "h-[430px] sm:h-[455px] lg:h-[492px]"
            } ${isDragging ? "cursor-grabbing" : "cursor-grab"}`}
            style={{ touchAction: "pan-y", WebkitUserSelect: "none" }}
            aria-label="Interactive 3D Tech Globe. Drag to rotate, use Left or Right arrow keys to step skills, Space to pause."
        >
            <canvas
                ref={canvasRef}
                className="pointer-events-none absolute inset-0 block h-full w-full touch-pan-y"
                style={{ touchAction: "pan-y" }}
            />

            {/* Exact circular touch-lock zone over the sphere only — empty margin scrolls page normally! */}
            <div
                ref={touchZoneRef}
                aria-hidden="true"
                className="absolute rounded-full touch-none"
                style={{ touchAction: "none" }}
            />

            {/* Top Left Live Orbit Status Telemetry */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1 top-1 flex items-center gap-2 font-mono-code text-[9px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)] sm:text-[9.5px]"
            >
                <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{
                        backgroundColor: paused ? "var(--text-muted)" : "var(--accent)",
                        boxShadow: paused ? "none" : "0 0 8px var(--accent-glow)",
                    }}
                />
                <span ref={statusTextRef} className="text-[var(--text-secondary)]">
                    Orbiting
                </span>
                <span className="opacity-45">&middot;</span>
                <span>{filteredSkills.length} Nodes</span>
            </div>

            {/* Top Right Live Spherical Bearing Readout */}
            <span
                ref={bearingRef}
                aria-hidden="true"
                className="pointer-events-none absolute right-1 top-1 font-mono-code text-[9px] font-semibold tabular-nums tracking-[0.14em] text-[var(--text-muted)] sm:text-[9.5px]"
            >
                340° · +9°
            </span>

            {/* Crisp GPU-positioned real-brand orbital skill badges */}
            <div className="pointer-events-none absolute inset-0 overflow-visible">
                {skills.map((skill, idx) => {
                    const path = skill.iconPath || iconPaths[skill.icon];
                    const isActive = idx === activeIndex;
                    const isConnected = connectedIndices.has(idx);
                    const isWhite =
                        skill.color.toUpperCase() === "#FFFFFF" ||
                        skill.color.toUpperCase() === "#FFF";
                    const shortName =
                        skill.name === "Tailwind CSS" ? "Tailwind" : skill.name;

                    return (
                        <button
                            key={skill.name}
                            type="button"
                            ref={(el) => {
                                nodeRefs.current[idx] = el;
                            }}
                            onMouseEnter={() => {
                                stateRef.current.hoveringNode = true;
                                stateRef.current.hoverEdgeIndex = idx;
                            }}
                            onMouseLeave={() => {
                                stateRef.current.hoveringNode = false;
                                stateRef.current.hoverEdgeIndex = null;
                            }}
                            onClick={(e) => {
                                e.stopPropagation();
                                if (performance.now() < stateRef.current.suppressClickUntil) {
                                    return;
                                }
                                onSelectSkill(skill);
                            }}
                            aria-label={`Inspect ${skill.name} (${skill.level}%)`}
                            aria-pressed={isActive}
                            className="absolute left-0 top-0 flex touch-none select-none items-center gap-1 rounded-full border px-2 py-0.5 transition-[border-color] duration-150 sm:gap-1.5 sm:px-2.5 sm:py-1"
                            style={{
                                touchAction: "none",
                                WebkitUserSelect: "none",
                                backgroundColor: "var(--bg-card-solid)",
                                borderColor: isActive
                                    ? "var(--accent)"
                                    : isConnected
                                      ? "color-mix(in srgb, var(--accent) 55%, var(--border-hover))"
                                      : "var(--border-hover)",
                                boxShadow: isActive
                                    ? "0 0 0 1px color-mix(in srgb, var(--accent) 44%, transparent), 0 0 18px -5px var(--accent-glow)"
                                    : "none",
                            }}
                        >
                            {path ? (
                                <svg
                                    width={compact ? 11 : 12.5}
                                    height={compact ? 11 : 12.5}
                                    viewBox="0 0 24 24"
                                    className="shrink-0"
                                    style={{
                                        fill: isWhite
                                            ? "var(--text-primary)"
                                            : skill.color,
                                    }}
                                    aria-hidden="true"
                                >
                                    <path d={path} />
                                </svg>
                            ) : (
                                <span
                                    className="h-2 w-2 shrink-0 rounded-full"
                                    style={{
                                        backgroundColor: isWhite
                                            ? "var(--text-primary)"
                                            : skill.color,
                                    }}
                                    aria-hidden="true"
                                />
                            )}
                            <span className="whitespace-nowrap font-heading text-[9.5px] font-bold tracking-tight text-[var(--text-primary)] sm:text-[10.5px]">
                                {shortName}
                            </span>
                            {isActive && (
                                <span
                                    className="ml-0.5 rounded-full px-1.5 py-px font-mono-code text-[8px] font-bold tabular-nums leading-none"
                                    style={{
                                        backgroundColor: "var(--accent-soft)",
                                        color: "var(--accent)",
                                    }}
                                >
                                    {skill.level}%
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>

            {/* Bottom Interactive Console Dock + Connected Geodesic Quick-Jump */}
            <div
                data-globe-dock="true"
                className="pointer-events-auto absolute bottom-0 left-0 right-0 flex flex-col items-center gap-2"
            >
                {/* Tactile Orbit Console Controls (solid on mobile -> zero live canvas blur cost!) */}
                <div
                    role="group"
                    aria-label="Globe orbit controls"
                    className="inline-flex items-center gap-0.5 rounded-full border border-[var(--border-hover)] bg-[var(--bg-card-solid)]/95 p-1 sm:backdrop-blur-sm"
                >
                    <button
                        type="button"
                        onClick={() => handleStep(-1)}
                        aria-label="Previous skill"
                        title="Previous skill (←)"
                        className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-accent"
                    >
                        <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <polyline points="15 18 9 12 15 6" />
                        </svg>
                    </button>

                    <button
                        type="button"
                        onClick={() => setPaused((p) => !p)}
                        aria-pressed={paused}
                        aria-label={paused ? "Resume rotation" : "Pause rotation"}
                        title={paused ? "Resume (Space)" : "Pause (Space)"}
                        className="flex h-7 items-center gap-1 rounded-full px-2.5 font-mono-code text-[9px] font-bold uppercase tracking-[0.12em] transition-colors"
                        style={{
                            backgroundColor: paused ? "var(--accent-soft)" : "transparent",
                            color: paused ? "var(--accent)" : "var(--text-secondary)",
                        }}
                    >
                        {paused ? (
                            <svg width={10} height={10} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                <polygon points="6 4 20 12 6 20 6 4" />
                            </svg>
                        ) : (
                            <svg width={10} height={10} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                <rect x="6" y="4" width="4" height="16" rx="1" />
                                <rect x="14" y="4" width="4" height="16" rx="1" />
                            </svg>
                        )}
                        <span className="hidden sm:inline">{paused ? "Play" : "Pause"}</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setFastSpin((f) => !f)}
                        aria-pressed={fastSpin}
                        aria-label="Toggle 2x orbit speed"
                        title="Orbit speed"
                        className="flex h-7 items-center rounded-full px-2 font-mono-code text-[9px] font-bold uppercase tabular-nums tracking-[0.08em] transition-colors"
                        style={{
                            backgroundColor: fastSpin ? "var(--accent-soft)" : "transparent",
                            color: fastSpin ? "var(--accent)" : "var(--text-muted)",
                        }}
                    >
                        {fastSpin ? "2×" : "1×"}
                    </button>

                    <button
                        type="button"
                        onClick={handleReset}
                        aria-label="Recenter active skill"
                        title="Center active skill (R)"
                        className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-accent"
                    >
                        <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <circle cx="12" cy="12" r="3" />
                            <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
                        </svg>
                    </button>

                    <button
                        type="button"
                        onClick={() => handleStep(1)}
                        aria-label="Next skill"
                        title="Next skill (→)"
                        className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-accent"
                    >
                        <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <polyline points="9 18 15 12 9 6" />
                        </svg>
                    </button>
                </div>

                {/* Connected geodesic links (single crisp unclipped line on mobile!) */}
                <div className="scrollbar-hide flex max-w-full flex-nowrap items-center justify-center gap-1 overflow-x-auto px-0.5 sm:flex-wrap sm:gap-1.5 sm:px-1">
                    <span className="mr-0.5 hidden shrink-0 font-mono-code text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)] sm:inline">
                        Connected:
                    </span>
                    {connectedSkills.slice(0, compact ? 4 : 5).map((cs) => {
                        const csIdx = skills.findIndex((s) => s.name === cs.name);
                        return (
                            <button
                                key={cs.name}
                                type="button"
                                onMouseEnter={() => {
                                    stateRef.current.hoverEdgeIndex = csIdx;
                                }}
                                onMouseLeave={() => {
                                    stateRef.current.hoverEdgeIndex = null;
                                }}
                                onClick={() => onSelectSkill(cs)}
                                className="shrink-0 whitespace-nowrap rounded-full border border-[var(--border-hover)] bg-[var(--bg-card-solid)]/95 px-2 py-0.5 font-mono-code text-[8.5px] font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-accent sm:px-2.5 sm:text-[9.5px]"
                            >
                                {cs.name === "Tailwind CSS" ? "Tailwind" : cs.name}
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

export default AdvancedTechGlobe;
