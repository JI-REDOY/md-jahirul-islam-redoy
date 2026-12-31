import { GoogleGenAI } from "@google/genai";
import { PortfolioBundle } from "./portfolio-data";
import { buildPortfolioSystemPrompt } from "./portfolio-knowledge";
import { extractSafeJsonObject } from "./validation";
import { getDhakaYear } from "./date-utils";
import { resolveBrandIcon } from "./icon-fetcher";
import { DARK_COLOR_IDS, LIGHT_COLOR_IDS, sanitizeDarkColor, sanitizeLightColor } from "./theme-registry";
import { Skill } from "@/types/skill.types";

const FAST_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_MODEL = "gemini-3.1-flash-lite";

function getClient(): GoogleGenAI | null {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) return null;
    return new GoogleGenAI({ apiKey, httpOptions: { timeout: 12000 } });
}

async function runFastInteraction(
    ai: GoogleGenAI,
    input: Parameters<GoogleGenAI["interactions"]["create"]>[0]["input"]
): Promise<string> {
    try {
        const res = await ai.interactions.create({
            model: FAST_MODEL,
            store: false,
            generation_config: { thinking_level: "minimal" },
            input,
        });
        return res.output_text || "";
    } catch {
        // Fast backup model in case primary is momentarily congested
        const res = await ai.interactions.create({
            model: FALLBACK_MODEL,
            store: false,
            input,
        });
        return res.output_text || "";
    }
}

export interface ImportedProjectDraft {
    title: string;
    shortTitle: string;
    displayTitle: [string, string];
    category: string;
    description: string;
    tech: string[];
    liveUrl: string | null;
    githubUrl: string | null;
    featured: boolean;
    challenges: string;
    improvements: string;
    readmeImages: string[];
    usedAi: boolean;
    note?: string;
}

function parseGithubRepo(url: string): { owner: string; repo: string } | null {
    try {
        const u = new URL(url.trim());
        if (u.hostname !== "github.com" && u.hostname !== "www.github.com") return null;
        const parts = u.pathname.split("/").filter(Boolean);
        if (parts.length < 2) return null;
        return {
            owner: parts[0].replace(/[^a-zA-Z0-9-_.]/g, ""),
            repo: parts[1].replace(/\.git$/i, "").replace(/[^a-zA-Z0-9-_.]/g, ""),
        };
    } catch {
        return null;
    }
}

function extractReadmeImages(markdown: string, owner?: string, repo?: string, branch = "main"): string[] {
    const urls: string[] = [];
    const mdRe = /!\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
    const htmlRe = /<img[^>]+src=["']([^"']+)["']/gi;
    const push = (raw: string) => {
        const s = raw.trim();
        if (!s || s.includes("shields.io") || s.includes("badge") || s.endsWith(".svg")) return;
        if (s.startsWith("https://")) {
            urls.push(s);
        } else if (owner && repo && !s.startsWith("data:")) {
            const clean = s.replace(/^\.?\//, "");
            urls.push(`https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${clean}`);
        }
    };
    for (const m of markdown.matchAll(mdRe)) push(m[1]);
    for (const m of markdown.matchAll(htmlRe)) push(m[1]);
    return Array.from(new Set(urls)).slice(0, 6);
}

function heuristicProjectDraft(
    readme: string,
    repoUrl: string,
    meta?: { name?: string; description?: string; homepage?: string; topics?: string[] },
    pkgDeps: string[] = [],
    images: string[] = []
): ImportedProjectDraft {
    const titleLine = readme.match(/^#\s+(.+)$/m)?.[1]?.replace(/[*_`]/g, "").trim();
    const rawName = titleLine || meta?.name || "New Project";
    const shortTitle = rawName.split(/[—–-]/)[0]?.trim().slice(0, 22) || "Project";
    const words = shortTitle.split(/\s+/);
    const displayTitle: [string, string] =
        words.length >= 2 ? [words[0], `${words.slice(1).join(" ")}.`] : [shortTitle, "App."];

    const firstPara = readme
        .replace(/^#.*$/gm, "")
        .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .split(/\n{2,}/)
        .map((p) => p.replace(/[#*_`>]/g, "").trim())
        .find((p) => p.length > 30);

    const tech = Array.from(new Set([...(meta?.topics ?? []), ...pkgDeps])).slice(0, 8);
    if (tech.length === 0) tech.push("Next.js", "TypeScript", "Tailwind CSS");

    return {
        title: rawName.slice(0, 120),
        shortTitle,
        displayTitle,
        category: "Full-Stack Web App",
        description: (meta?.description || firstPara || "Full-stack web application built with modern technologies.").slice(0, 260),
        tech,
        liveUrl: meta?.homepage || null,
        githubUrl: repoUrl || null,
        featured: true,
        challenges: "Architecting responsive UI flows and reliable data persistence across desktop, tablet, and mobile devices.",
        improvements: "Expanding automated test coverage, analytics, and performance optimizations.",
        readmeImages: images,
        usedAi: false,
    };
}

export async function generateProjectFromGithubOrReadme(params: {
    githubUrl?: string;
    readmeText?: string;
}): Promise<ImportedProjectDraft> {
    const githubUrl = (params.githubUrl || "").trim();
    let readme = (params.readmeText || "").trim();
    let meta: { name?: string; description?: string; homepage?: string; topics?: string[]; default_branch?: string } | undefined;
    let pkgDeps: string[] = [];
    let readmeImages: string[] = [];

    const parsed = githubUrl ? parseGithubRepo(githubUrl) : null;
    if (parsed) {
        const headers: Record<string, string> = {
            Accept: "application/vnd.github+json",
            "User-Agent": "ji-redoy-portfolio-cms",
        };
        const [metaRes, readmeRes] = await Promise.all([
            fetch(`https://api.github.com/repos/${parsed.owner}/${parsed.repo}`, { headers, cache: "no-store" }).catch(() => null),
            fetch(`https://api.github.com/repos/${parsed.owner}/${parsed.repo}/readme`, {
                headers: { ...headers, Accept: "application/vnd.github.raw+json" },
                cache: "no-store",
            }).catch(() => null),
        ]);

        if (metaRes?.ok) {
            meta = (await metaRes.json()) as typeof meta;
        }
        if (!readme && readmeRes?.ok) {
            readme = await readmeRes.text();
        }
        const branch = meta?.default_branch || "main";
        const pkgRes = await fetch(
            `https://raw.githubusercontent.com/${parsed.owner}/${parsed.repo}/${branch}/package.json`,
            { cache: "no-store" }
        ).catch(() => null);
        if (pkgRes?.ok) {
            try {
                const pkg = (await pkgRes.json()) as {
                    dependencies?: Record<string, string>;
                    devDependencies?: Record<string, string>;
                };
                const all = Object.keys({ ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) });
                const map: [string, string][] = [
                    ["next", "Next.js"],
                    ["react", "React"],
                    ["typescript", "TypeScript"],
                    ["tailwindcss", "Tailwind CSS"],
                    ["mongodb", "MongoDB"],
                    ["mongoose", "MongoDB"],
                    ["express", "Express.js"],
                    ["firebase", "Firebase"],
                    ["better-auth", "BetterAuth"],
                    ["prisma", "Prisma"],
                    ["zod", "Zod"],
                    ["framer-motion", "Framer Motion"],
                ];
                pkgDeps = map
                    .filter(([k]) => all.some((d) => d.toLowerCase() === k))
                    .map(([, label]) => label);
            } catch {
                // ignore malformed package.json
            }
        }
        readmeImages = extractReadmeImages(readme, parsed.owner, parsed.repo, branch);
    } else if (readme) {
        readmeImages = extractReadmeImages(readme);
    }

    const fallback = heuristicProjectDraft(readme, githubUrl, meta, pkgDeps, readmeImages);
    const ai = getClient();
    if (!ai) {
        return { ...fallback, note: "GEMINI_API_KEY missing — used smart README parser." };
    }

    try {
        const prompt = `You are a senior portfolio editor helping a Full Stack Developer (MD JAHIRUL ISLAM REDOY).
Extract a clean, punchy, recruiter-ready JSON project entry from the repository info below.
Return ONLY valid JSON (no markdown fences) with exact keys:
{
  "title": "Short Name — 2-4 word role",
  "shortTitle": "1-2 word name max 16 chars",
  "displayTitle": ["FirstWord", "SecondWord."],
  "category": "2-3 word category label",
  "description": "1-2 crisp sentences under 220 chars",
  "tech": ["max 6 real stack names"],
  "liveUrl": "https://... or null",
  "githubUrl": "https://... or null",
  "challenges": "1 sharp engineering sentence",
  "improvements": "1 sharp roadmap sentence"
}

REPO_URL: ${githubUrl || "N/A"}
REPO_META: ${JSON.stringify(meta || {})}
PACKAGE_DEPS: ${JSON.stringify(pkgDeps)}
README_EXCERPT:
${readme.slice(0, 7500)}`;

        const rawText = await runFastInteraction(ai, prompt);
        const obj = extractSafeJsonObject<Partial<ImportedProjectDraft>>(rawText);
        if (!obj || !obj.title || !obj.description) {
            return { ...fallback, note: "AI returned incomplete JSON — used smart README parser." };
        }

        const dt =
            Array.isArray(obj.displayTitle) && obj.displayTitle.length === 2
                ? ([String(obj.displayTitle[0]), String(obj.displayTitle[1])] as [string, string])
                : fallback.displayTitle;

        return {
            title: String(obj.title).slice(0, 140),
            shortTitle: String(obj.shortTitle || fallback.shortTitle).slice(0, 28),
            displayTitle: dt,
            category: String(obj.category || fallback.category).slice(0, 48),
            description: String(obj.description).slice(0, 320),
            tech: Array.isArray(obj.tech) && obj.tech.length > 0
                ? obj.tech.slice(0, 8).map((t) => String(t).slice(0, 36))
                : fallback.tech,
            liveUrl: typeof obj.liveUrl === "string" && obj.liveUrl.startsWith("http") ? obj.liveUrl : fallback.liveUrl,
            githubUrl: typeof obj.githubUrl === "string" && obj.githubUrl.startsWith("http") ? obj.githubUrl : fallback.githubUrl,
            featured: true,
            challenges: String(obj.challenges || fallback.challenges).slice(0, 400),
            improvements: String(obj.improvements || fallback.improvements).slice(0, 400),
            readmeImages,
            usedAi: true,
        };
    } catch (err) {
        console.error("[ai/import-readme] Gemini fallback:", err);
        return {
            ...fallback,
            note: "AI temporarily unavailable — generated draft with local README parser.",
        };
    }
}

export async function classifyScreenshotWithVision(
    base64: string,
    mimeType: "image/png" | "image/jpeg" | "image/webp",
    aspectDevice: "desktop" | "tablet" | "mobile",
    pixelBgHex: string,
    pixelDarkText: boolean
): Promise<{
    device: "desktop" | "tablet" | "mobile";
    statusBarBg: string;
    statusBarDarkText: boolean;
    summary: string;
    usedAi: boolean;
}> {
    const ai = getClient();
    if (!ai) {
        return {
            device: aspectDevice,
            statusBarBg: pixelBgHex,
            statusBarDarkText: pixelDarkText,
            summary: `Classified as ${aspectDevice} from dimensions.`,
            usedAi: false,
        };
    }

    try {
        const outText = await runFastInteraction(ai, [
            {
                type: "text",
                text: `Inspect this website/app screenshot. Aspect-ratio guess: "${aspectDevice}". Sampled top-edge color: "${pixelBgHex}".
Return ONLY valid JSON:
{
  "device": "desktop" | "tablet" | "mobile",
  "statusBarBg": "#rrggbb exact top navbar/header background",
  "statusBarDarkText": true if top bg is light else false,
  "summary": "short 8-word description"
}`,
            },
            {
                type: "image",
                data: base64,
                mime_type: mimeType,
            },
        ]);
        const obj = extractSafeJsonObject<{
            device?: string;
            statusBarBg?: string;
            statusBarDarkText?: boolean;
            summary?: string;
        }>(outText);

        const validDevice =
            obj?.device === "desktop" || obj?.device === "tablet" || obj?.device === "mobile"
                ? obj.device
                : aspectDevice;
        const validHex =
            typeof obj?.statusBarBg === "string" && /^#[0-9a-fA-F]{6}$/.test(obj.statusBarBg)
                ? obj.statusBarBg
                : pixelBgHex;

        return {
            device: validDevice,
            statusBarBg: validHex,
            statusBarDarkText:
                typeof obj?.statusBarDarkText === "boolean" ? obj.statusBarDarkText : pixelDarkText,
            summary: obj?.summary ? String(obj.summary).slice(0, 120) : `Classified as ${validDevice}.`,
            usedAi: true,
        };
    } catch (err) {
        console.error("[ai/analyze-image] Vision fallback:", err);
        return {
            device: aspectDevice,
            statusBarBg: pixelBgHex,
            statusBarDarkText: pixelDarkText,
            summary: `Auto-classified as ${aspectDevice} via dimensions + top-bar sampling.`,
            usedAi: false,
        };
    }
}

export interface AssistantResponse {
    reply: string;
    actionType:
        | "none"
        | "update_bio"
        | "add_skill"
        | "add_skills"
        | "update_skill"
        | "remove_skill"
        | "add_project"
        | "update_project"
        | "update_brand"
        | "update_theme"
        | "add_experience"
        | "add_education"
        | "add_contact";
    draft: Record<string, unknown> | null;
    usedAi: boolean;
}

export interface ChatTurnInput {
    role: "user" | "assistant";
    text: string;
}

export async function extractCertificateWithVision(
    base64: string,
    mimeType: "image/png" | "image/jpeg" | "image/webp"
): Promise<{
    title: string;
    issuer: string;
    category: "Engineering" | "Education" | "AI" | "Cloud" | "Other";
    issueDate: string;
    year: string;
    credentialId: string;
    description: string;
    skills: string[];
    usedAi: boolean;
}> {
    const fallback = {
        title: "New Certificate",
        issuer: "Issuer Name",
        category: "Engineering" as const,
        issueDate: String(new Date().getFullYear()),
        year: String(new Date().getFullYear()),
        credentialId: "",
        description: "Verified credential earned through formal coursework or assessment.",
        skills: ["Web Development"],
        usedAi: false,
    };

    const ai = getClient();
    if (!ai) return fallback;

    try {
        const out = await runFastInteraction(ai, [
            {
                type: "text",
                text: `Read this certificate/diploma image carefully and extract accurate details.
Return ONLY valid JSON:
{
  "title": "Exact course/degree/certificate title",
  "issuer": "Issuing organization",
  "category": "Engineering" | "Education" | "AI" | "Cloud" | "Other",
  "issueDate": "e.g. Mar ${getDhakaYear()} or 2022 - ${getDhakaYear()}",
  "year": "4-digit year e.g. ${getDhakaYear()}",
  "credentialId": "exact ID/GPA if visible, else empty string",
  "description": "1 crisp sentence summarizing the achievement",
  "skills": ["2 to 5 relevant skills shown or implied"]
}`,
            },
            {
                type: "image",
                data: base64,
                mime_type: mimeType,
            },
        ]);

        const obj = extractSafeJsonObject<Record<string, unknown>>(out);
        if (!obj || !obj.title) return fallback;

        const cat =
            obj.category === "Engineering" ||
            obj.category === "Education" ||
            obj.category === "AI" ||
            obj.category === "Cloud"
                ? obj.category
                : "Other";

        const yrRaw = String(obj.year || "").match(/\d{4}/)?.[0] || String(new Date().getFullYear());

        return {
            title: String(obj.title).slice(0, 120),
            issuer: String(obj.issuer || fallback.issuer).slice(0, 90),
            category: cat,
            issueDate: String(obj.issueDate || yrRaw).slice(0, 36),
            year: yrRaw,
            credentialId: String(obj.credentialId || "").slice(0, 72),
            description: String(obj.description || fallback.description).slice(0, 320),
            skills: Array.isArray(obj.skills)
                ? obj.skills.slice(0, 6).map((x) => String(x).slice(0, 30))
                : fallback.skills,
            usedAi: true,
        };
    } catch (err) {
        console.error("[ai/extract-certificate] fallback:", err);
        return fallback;
    }
}

export async function runSkillMagic(
    prompt: string,
    categoryHint?: string
): Promise<{ skills: Skill[]; usedAi: boolean; note?: string }> {
    const validCat = (raw: unknown): Skill["category"] => {
        if (raw === "Frontend" || raw === "Backend" || raw === "Tools" || raw === "AI") {
            return raw;
        }
        if (
            categoryHint === "Frontend" ||
            categoryHint === "Backend" ||
            categoryHint === "Tools" ||
            categoryHint === "AI"
        ) {
            return categoryHint;
        }
        return "Tools";
    };

    // Smart local comma/and parser if Gemini is unavailable
    const parseLocal = (): { name: string; category: Skill["category"]; level: number; icon?: string; color?: string }[] => {
        const cleaned = prompt
            .replace(/\b(add|koro|kore|dew|dao|please|pls|skill|skills|er|ar|and|with|icon|soho)\b/gi, ",")
            .replace(/[;&]/g, ",");
        return cleaned
            .split(",")
            .map((part) => part.trim())
            .filter((part) => part.length >= 2 && part.length <= 36)
            .slice(0, 10)
            .map((part) => {
                const lvlMatch = part.match(/(\d{1,3})\s*%?/);
                const level = lvlMatch
                    ? Math.max(20, Math.min(100, Number(lvlMatch[1])))
                    : 78;
                const name = part.replace(/\d{1,3}\s*%?/g, "").trim();
                const lower = name.toLowerCase();
                let category = validCat(undefined);
                if (/(gemini|chatgpt|gpt|claude|copilot|cursor|v0|perplexity|midjourney|n8n|openai|llm|ai)/.test(lower)) {
                    category = "AI";
                } else if (/(postgres|mysql|mongo|redis|prisma|supabase|firebase|graphql|python|node|express|nest|django|php|stripe|sql)/.test(lower)) {
                    category = "Backend";
                } else if (/(react|next|vue|svelte|angular|astro|tailwind|css|html|framer|redux|shadcn|typescript|javascript|sass)/.test(lower)) {
                    category = "Frontend";
                }
                return { name, category, level };
            })
            .filter((x) => x.name.length >= 1);
    };

    let rawItems: {
        name: string;
        category: Skill["category"];
        level: number;
        icon?: string;
        color?: string;
    }[] = [];
    let usedAi = false;

    const ai = getClient();
    if (ai) {
        try {
            const skillOut = await runFastInteraction(
                ai,
                `Extract EVERY technology, framework, database, dev tool, or AI tool mentioned in the user's request (Bangla/Banglish or English).
If the user asks for a category of tools (e.g. "add 4 popular backend tools"), pick real relevant tools.
Return ONLY valid JSON:
{
  "skills": [
    {
      "name": "Docker",
      "icon": "docker",
      "category": "Frontend" | "Backend" | "Tools" | "AI",
      "level": 75,
      "color": "#2496ED"
    }
  ]
}
Use authentic SimpleIcons slugs for "icon" (lowercase, e.g. postgresql, docker, figma, supabase, framer, cursor, openai, anthropic, googlegemini, nodedotjs, nextdotjs, tailwindcss).
Max 8 skills. Category hint: ${categoryHint || "auto"}.

USER_PROMPT: ${prompt.slice(0, 600)}`
            );
            const parsed = extractSafeJsonObject<{ skills?: unknown[] }>(skillOut);
            if (Array.isArray(parsed?.skills) && parsed.skills.length > 0) {
                rawItems = parsed.skills
                    .slice(0, 8)
                    .map((item) => {
                        const o = item as Record<string, unknown>;
                        return {
                            name: String(o.name || "").trim().slice(0, 40),
                            category: validCat(o.category),
                            level: Math.max(10, Math.min(100, Number(o.level) || 78)),
                            icon: typeof o.icon === "string" ? o.icon : undefined,
                            color: typeof o.color === "string" ? o.color : undefined,
                        };
                    })
                    .filter((x) => x.name.length > 0);
                usedAi = rawItems.length > 0;
            }
        } catch (err) {
            console.error("[ai/skill-magic] Gemini fallback:", err);
        }
    }

    if (rawItems.length === 0) {
        rawItems = parseLocal();
    }

    // Resolve REAL official SVG vector paths in parallel!
    const enriched: Skill[] = await Promise.all(
        rawItems.map(async (item) => {
            const resolved = await resolveBrandIcon(item.name, item.icon, item.color);
            return {
                name: item.name,
                icon: resolved.slug,
                ...(resolved.iconPath ? { iconPath: resolved.iconPath } : {}),
                category: item.category,
                level: Math.round(item.level),
                color: resolved.color,
            };
        })
    );

    return {
        skills: enriched,
        usedAi,
        note: usedAi ? undefined : "Parsed locally & auto-fetched icons.",
    };
}

export type EnhanceTarget =
    | "brand"
    | "bio"
    | "experience"
    | "education"
    | "project_details"
    | "project_story"
    | "contacts";

export async function runSectionEnhance(
    target: EnhanceTarget,
    instruction: string,
    context: Record<string, unknown>
): Promise<{ patch: Record<string, unknown>; summary: string; usedAi: boolean }> {
    const ai = getClient();
    if (!ai) {
        throw new Error("GEMINI_API_KEY missing.");
    }

    const schemaMap: Record<EnhanceTarget, string> = {
        brand: `{ "summary": "short note", "patch": { "motto"?: "short tagline", "heroWordmark"?: "1 uppercase word e.g. ENGINEER", "summaryLine"?: "concise hero subtitle", "headlineRoles"?: ["Role 1", "Role 2", "Role 3"], "locationLabel"?: "Dhaka, Bangladesh" } }`,
        bio: `{ "summary": "short note", "patch": { "bio1"?: "2 punchy sentences", "bio2"?: "2 punchy sentences", "outsideCoding"?: "1-2 sentences" } }`,
        experience: `{ "summary": "short note", "patch": { "role": "...", "organization": "...", "period": "...", "bullets": ["impact bullet 1", "impact bullet 2", "impact bullet 3"] } }`,
        education: `{ "summary": "short note", "patch": { "degree": "...", "institution": "...", "period": "...", "grade": "..." } }`,
        project_details: `{ "summary": "short note", "patch": { "title"?: "...", "shortTitle"?: "max 20 chars", "category"?: "2-3 words", "tech"?: ["max 8 stack items"] } }`,
        project_story: `{ "summary": "short note", "patch": { "description": "1-2 crisp sentences", "challenges": "1-2 sharp engineering sentences", "improvements": "1-2 sharp roadmap sentences" } }`,
        contacts: `{ "summary": "short note", "patch": { "platform": "lowercase slug", "label": "Display Name", "value": "@handle or email or URL", "url": "https://... or mailto:... or tel:...", "icon": "github|linkedin|mail|phone|facebook|whatsapp", "action": "Open|Email|Call|Follow|Chat" } }`,
    };

    const enhanceOut = await runFastInteraction(
        ai,
        `You are a senior portfolio editor for MD JAHIRUL ISLAM REDOY (Full Stack Developer).
Apply the user's instruction accurately to the "${target}" section. Keep copy crisp, confident, recruiter-ready, and authentic (no buzzword fluff).
Return ONLY valid JSON matching:
${schemaMap[target]}

CURRENT_DATA:
${JSON.stringify(context).slice(0, 3200)}

USER_INSTRUCTION:
${instruction.slice(0, 900)}`
    );

    const parsed = extractSafeJsonObject<{
        summary?: string;
        patch?: Record<string, unknown>;
    }>(enhanceOut);

    if (!parsed?.patch || typeof parsed.patch !== "object") {
        throw new Error("AI did not return a valid update patch.");
    }

    return {
        patch: parsed.patch,
        summary: String(parsed.summary || "Draft ready!").slice(0, 180),
        usedAi: true,
    };
}

export interface AssistantImageInput {
    base64: string;
    mimeType: "image/png" | "image/jpeg" | "image/webp";
    name?: string;
}

export async function runPortfolioAssistant(
    message: string,
    bundle: PortfolioBundle,
    history: ChatTurnInput[] = [],
    image?: AssistantImageInput | null
): Promise<AssistantResponse> {
    const ai = getClient();
    if (!ai) {
        return {
            reply: "GEMINI_API_KEY পাওয়া যায়নি বা কনফিগার করা হয়নি। Settings-এ key চেক করো।",
            actionType: "none",
            draft: null,
            usedAi: false,
        };
    }

    const knowledge = buildPortfolioSystemPrompt(bundle);
    const recentChat = history
        .slice(-6)
        .map((h) => `${h.role === "user" ? "USER" : "NIMO"}: ${h.text.slice(0, 260)}`)
        .join("\n");

    const promptText = `${knowledge}

RESPONSE FORMAT — Return ONLY valid JSON:
{
  "reply": "helpful crisp answer as Nimo (NEVER mention the words JSON, JSON file, JSON draft, or JSON format!)",
  "actionType": "none" | "update_bio" | "add_skills" | "update_skill" | "remove_skill" | "add_project" | "update_project" | "update_brand" | "update_theme" | "add_experience" | "add_education" | "add_contact",
  "draft": null OR:
    - update_bio: { "bio1"?: "...", "bio2"?: "...", "outsideCoding"?: "..." }
    - add_skills: { "skills": [{ "name": "Docker", "icon": "docker", "category": "Tools", "level": 75, "color": "#2496ED" }] }
    - update_skill: { "name": "Express", "level"?: 75, "category"?: "Backend", "color"?: "#FFFFFF" }
    - remove_skill: { "name": "OldSkill" }
    - add_project: { "title": "Bechedaw — Marketplace App", "shortTitle": "Bechedaw", "displayTitle": ["Beche", "daw."], "category": "Marketplace App", "description": "1-2 crisp sentences", "tech": ["Next.js", "TypeScript", "MongoDB"], "liveUrl": "https://... or null", "githubUrl": "https://... or null", "featured": true, "challenges": "1 sharp engineering sentence", "improvements": "1 sharp roadmap sentence" }
    - update_project: { "id": 1, "title"?: "...", "shortTitle"?: "...", "description"?: "...", "challenges"?: "...", "improvements"?: "...", "tech"?: ["..."] }
    - update_brand: { "motto"?: "...", "heroWordmark"?: "ENGINEER", "summary"?: "...", "headlineRoles"?: ["..."], "availabilityText"?: "..." }
    - update_theme: { "mode"?: "dark" | "light", "darkColor"?: "${DARK_COLOR_IDS.join('" | "')}", "lightColor"?: "${LIGHT_COLOR_IDS.join('" | "')}" }
    - add_experience: { "role": "...", "organization": "...", "period": "...", "bullets": ["..."] }
    - add_education: { "degree": "...", "institution": "...", "period": "...", "grade": "..." }
    - add_contact: { "platform": "x", "label": "X / Twitter", "value": "@...", "url": "https://x.com/...", "icon": "github", "action": "Follow" }
}

CRITICAL RULES:
- For any NEW project not in LIVE PORTFOLIO DATA, ALWAYS set actionType to "add_project" (NEVER "update_project" with a guessed ID like 6!).
- In "reply", speak naturally as Nimo. Refer to the card button ("Add & save project" or "Apply draft"). NEVER say "JSON".${image ? `\n- The user attached an image${image.name ? ` ("${image.name.slice(0, 60)}")` : ""}. Inspect the image carefully and answer their request accurately based on what you see.` : ""}

${recentChat ? `RECENT_CHAT:\n${recentChat}\n\n` : ""}USER_MESSAGE:
${message.slice(0, 1200)}`;

    try {
        const inputPayload: Parameters<GoogleGenAI["interactions"]["create"]>[0]["input"] = image
            ? [
                  { type: "text", text: promptText },
                  { type: "image", data: image.base64, mime_type: image.mimeType },
              ]
            : promptText;

        const assistantOut = await runFastInteraction(ai, inputPayload);

        const parsed = extractSafeJsonObject<{
            reply?: string;
            actionType?: AssistantResponse["actionType"];
            draft?: Record<string, unknown> | null;
        }>(assistantOut);

        if (!parsed?.reply) {
            return {
                reply: (assistantOut || "Sorry, couldn't generate a structured reply.").slice(0, 1200),
                actionType: "none",
                draft: null,
                usedAi: true,
            };
        }

        const allowed = new Set<AssistantResponse["actionType"]>([
            "update_bio",
            "add_skill",
            "add_skills",
            "update_skill",
            "remove_skill",
            "add_project",
            "update_project",
            "update_brand",
            "update_theme",
            "add_experience",
            "add_education",
            "add_contact",
        ]);
        const validAction =
            parsed.actionType && allowed.has(parsed.actionType)
                ? parsed.actionType
                : "none";

        let draft = parsed.draft && typeof parsed.draft === "object" ? parsed.draft : null;

        // Guard against legacy model slip: if Gemini uses update_project with a non-existent ID,
        // automatically promote it to add_project so chat-based project creation ALWAYS works!
        if (validAction === "update_project" && draft) {
            const targetId = Number(draft.id);
            const exists = bundle.projects.some((p) => p.id === targetId);
            if (!exists && (draft.title || draft.shortTitle || draft.description)) {
                const rawName = String(draft.title || draft.shortTitle || "New Project").trim();
                const shortTitle = String(draft.shortTitle || rawName.split(/[—–-]/)[0]).trim().slice(0, 28) || "Project";
                const words = shortTitle.split(/\s+/);
                const displayTitle: [string, string] =
                    Array.isArray(draft.displayTitle) && draft.displayTitle.length === 2
                        ? [String(draft.displayTitle[0]), String(draft.displayTitle[1])]
                        : words.length >= 2
                          ? [words[0], `${words.slice(1).join(" ")}.`]
                          : [shortTitle, "App."];
                return {
                    reply: String(parsed.reply).slice(0, 1400),
                    actionType: "add_project",
                    draft: {
                        title: rawName.slice(0, 140),
                        shortTitle,
                        displayTitle,
                        category: String(draft.category || "Full-Stack Web App").slice(0, 48),
                        description: String(draft.description || "Web application built with modern technologies.").slice(0, 320),
                        tech:
                            Array.isArray(draft.tech) && draft.tech.length > 0
                                ? draft.tech.slice(0, 10).map((t) => String(t).slice(0, 36))
                                : ["Next.js", "TypeScript", "Tailwind CSS"],
                        liveUrl: typeof draft.liveUrl === "string" && draft.liveUrl.startsWith("http") ? draft.liveUrl : null,
                        githubUrl: typeof draft.githubUrl === "string" && draft.githubUrl.startsWith("http") ? draft.githubUrl : null,
                        featured: typeof draft.featured === "boolean" ? draft.featured : true,
                        challenges: String(draft.challenges || "Architecting responsive UI flows and clean state management.").slice(0, 400),
                        improvements: String(draft.improvements || "Expanding features, analytics, and automated testing.").slice(0, 400),
                    },
                    usedAi: true,
                };
            }
        }

        if (validAction === "add_project" && draft) {
            const rawName = String(draft.title || draft.shortTitle || "New Project").trim();
            const shortTitle = String(draft.shortTitle || rawName.split(/[—–-]/)[0]).trim().slice(0, 28) || "Project";
            const words = shortTitle.split(/\s+/);
            const displayTitle: [string, string] =
                Array.isArray(draft.displayTitle) && draft.displayTitle.length === 2
                    ? [String(draft.displayTitle[0]), String(draft.displayTitle[1])]
                    : words.length >= 2
                      ? [words[0], `${words.slice(1).join(" ")}.`]
                      : [shortTitle, "App."];
            return {
                reply: String(parsed.reply).slice(0, 1400),
                actionType: "add_project",
                draft: {
                    title: rawName.slice(0, 140),
                    shortTitle,
                    displayTitle,
                    category: String(draft.category || "Full-Stack Web App").slice(0, 48),
                    description: String(draft.description || "Web application built with modern technologies.").slice(0, 320),
                    tech:
                        Array.isArray(draft.tech) && draft.tech.length > 0
                            ? draft.tech.slice(0, 10).map((t) => String(t).slice(0, 36))
                            : ["Next.js", "TypeScript", "Tailwind CSS"],
                    liveUrl: typeof draft.liveUrl === "string" && draft.liveUrl.startsWith("http") ? draft.liveUrl : null,
                    githubUrl: typeof draft.githubUrl === "string" && draft.githubUrl.startsWith("http") ? draft.githubUrl : null,
                    featured: typeof draft.featured === "boolean" ? draft.featured : true,
                    challenges: String(draft.challenges || "Architecting responsive UI flows and clean state management.").slice(0, 400),
                    improvements: String(draft.improvements || "Expanding features, analytics, and automated testing.").slice(0, 400),
                },
                usedAi: true,
            };
        }

        if (validAction === "update_theme" && draft) {
            const nextThemeDraft: Record<string, unknown> = {};
            if (draft.mode === "dark" || draft.mode === "light") {
                nextThemeDraft.mode = draft.mode;
            }
            if (typeof draft.darkColor === "string") {
                nextThemeDraft.darkColor = sanitizeDarkColor(
                    draft.darkColor,
                    sanitizeDarkColor(bundle.siteConfig.themeDefaults?.darkColor)
                );
            }
            if (typeof draft.lightColor === "string") {
                nextThemeDraft.lightColor = sanitizeLightColor(
                    draft.lightColor,
                    sanitizeLightColor(bundle.siteConfig.themeDefaults?.lightColor)
                );
            }
            return {
                reply: String(parsed.reply).slice(0, 1400),
                actionType: "update_theme",
                draft: nextThemeDraft,
                usedAi: true,
            };
        }

        // Auto-resolve REAL SimpleIcons vector SVG paths whenever AI proposes skill(s)!
        if ((validAction === "add_skills" || validAction === "add_skill") && draft) {
            const list =
                validAction === "add_skills" && Array.isArray(draft.skills)
                    ? draft.skills
                    : [draft];
            const enrichedSkills: Skill[] = await Promise.all(
                list.slice(0, 8).map(async (entry) => {
                    const o = entry as Record<string, unknown>;
                    const name = String(o.name || "New Skill").trim().slice(0, 40);
                    const resolved = await resolveBrandIcon(
                        name,
                        typeof o.icon === "string" ? o.icon : undefined,
                        typeof o.color === "string" ? o.color : undefined
                    );
                    const cat =
                        o.category === "Frontend" ||
                        o.category === "Backend" ||
                        o.category === "Tools" ||
                        o.category === "AI"
                            ? o.category
                            : "Tools";
                    return {
                        name,
                        icon: resolved.slug,
                        ...(resolved.iconPath ? { iconPath: resolved.iconPath } : {}),
                        category: cat,
                        level: Math.max(1, Math.min(100, Math.round(Number(o.level) || 78))),
                        color: resolved.color,
                    };
                })
            );
            draft = { skills: enrichedSkills };
            return {
                reply: String(parsed.reply).slice(0, 1400),
                actionType: "add_skills",
                draft,
                usedAi: true,
            };
        }

        return {
            reply: String(parsed.reply).slice(0, 1400),
            actionType: validAction,
            draft,
            usedAi: true,
        };
    } catch (err) {
        console.error("[ai/assistant] Error:", err);
        return {
            reply: "AI Assistant এখন সাড়া দিতে পারেনি (API key / quota চেক করো)। কিছুক্ষণ পর আবার চেষ্টা করো।",
            actionType: "none",
            draft: null,
            usedAi: false,
        };
    }
}
