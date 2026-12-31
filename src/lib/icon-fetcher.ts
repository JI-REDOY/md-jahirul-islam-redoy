/**
 * Real brand SVG vector resolver (SimpleIcons CDN + local verified slugs).
 * Extracts a single safe <path d="..."> string so newly added skills get
 * authentic, crisp vector icons on both Studio CMS and the public 3D Globe.
 */

const SAFE_PATH_RE = /^[MmZzLlHhVvCcSsQqTtAa0-9\s.,eE+-]+$/;

const SLUG_ALIASES: Record<string, string> = {
    "next.js": "nextdotjs",
    nextjs: "nextdotjs",
    "node.js": "nodedotjs",
    nodejs: "nodedotjs",
    "express.js": "express",
    expressjs: "express",
    "tailwind css": "tailwindcss",
    tailwind: "tailwindcss",
    "vs code": "visualstudiocode",
    vscode: "visualstudiocode",
    "google gemini": "googlegemini",
    gemini: "googlegemini",
    chatgpt: "openai",
    gpt: "openai",
    openai: "openai",
    claude: "anthropic",
    anthropic: "anthropic",
    copilot: "githubcopilot",
    "github copilot": "githubcopilot",
    "framer motion": "framer",
    "c++": "cplusplus",
    "c#": "csharp",
    ".net": "dotnet",
    "vue.js": "vuedotjs",
    vuejs: "vuedotjs",
    "nuxt.js": "nuxtdotjs",
    "three.js": "threedotjs",
    aws: "amazonwebservices",
    "amazon aws": "amazonwebservices",
    gcp: "googlecloud",
    "google cloud": "googlecloud",
    postgres: "postgresql",
    mongo: "mongodb",
    ts: "typescript",
    js: "javascript",
    html: "html5",
    css: "css3",
    scss: "sass",
    redux: "redux",
    "rest api": "postman",
    "react native": "react",
    "socket.io": "socketdotio",
    "shadcn/ui": "shadcnui",
    shadcn: "shadcnui",
    v0: "v0",
    "better-auth": "betterauth",
    "next-auth": "nextdotjs",
    twitter: "x",
    "twitter / x": "x",
    x: "x",
    linkedin: "linkedin",
    discord: "discord",
    telegram: "telegram",
    whatsapp: "whatsapp",
    youtube: "youtube",
    instagram: "instagram",
    facebook: "facebook",
    github: "github",
    gitlab: "gitlab",
    medium: "medium",
    behance: "behance",
    dribbble: "dribbble",
    email: "gmail",
    gmail: "gmail",
};

const KNOWN_HEX: Record<string, string> = {
    react: "#61DAFB",
    nextdotjs: "#FFFFFF",
    typescript: "#3178C6",
    javascript: "#F7DF1E",
    html5: "#E34F26",
    css3: "#1572B6",
    tailwindcss: "#06B6D4",
    nodedotjs: "#339933",
    mongodb: "#47A248",
    express: "#FFFFFF",
    git: "#F05032",
    github: "#FFFFFF",
    visualstudiocode: "#007ACC",
    vercel: "#FFFFFF",
    googlegemini: "#4E82EE",
    openai: "#10A37F",
    anthropic: "#D97757",
    githubcopilot: "#FFFFFF",
    docker: "#2496ED",
    postgresql: "#4169E1",
    prisma: "#5A67D8",
    supabase: "#3ECF8E",
    firebase: "#FFCA28",
    redis: "#DC382D",
    graphql: "#E10098",
    python: "#3776AB",
    figma: "#F24E1E",
    postman: "#FF6C37",
    linux: "#FCC624",
    framer: "#0055FF",
    stripe: "#635BFF",
    cloudflare: "#F38020",
    redux: "#764ABC",
    cursor: "#FFFFFF",
    perplexity: "#20B2AA",
    n8n: "#EA4B71",
    v0: "#FFFFFF",
    amazonwebservices: "#FF9900",
    kubernetes: "#326CE5",
    rust: "#FFFFFF",
    go: "#00ADD8",
    cplusplus: "#00599C",
    java: "#ED8B00",
    mysql: "#4479A1",
    sass: "#CC6699",
    vuedotjs: "#4FC08D",
    svelte: "#FF3E00",
    angular: "#DD0031",
    astro: "#FF5D01",
    nestjs: "#E0234E",
    bun: "#FBF0DF",
    deno: "#FFFFFF",
    jest: "#C21325",
    cypress: "#69D3A7",
    playwright: "#2EAD33",
    notion: "#FFFFFF",
    linear: "#5E6AD2",
    cloudinary: "#3448C5",
    nginx: "#009639",
    netlify: "#00C7B7",
};

export function normalizeIconSlug(rawName: string, rawHint?: string): string {
    const check = (val?: string) => {
        if (!val) return "";
        const k = val.trim().toLowerCase();
        if (SLUG_ALIASES[k]) return SLUG_ALIASES[k];
        return k
            .replace(/\./g, "dot")
            .replace(/\+/g, "plus")
            .replace(/#/g, "sharp")
            .replace(/[^a-z0-9]/g, "");
    };

    const aliasFromName = SLUG_ALIASES[rawName.trim().toLowerCase()];
    if (aliasFromName) return aliasFromName;
    if (rawHint && rawHint !== "monogram") {
        const cleaned = check(rawHint);
        if (cleaned) return cleaned;
    }
    return check(rawName) || "monogram";
}

export interface ResolvedIcon {
    slug: string;
    iconPath?: string;
    color: string;
    source: "cdn" | "fallback";
}

const iconCache = new Map<string, ResolvedIcon>();

export async function resolveBrandIcon(
    name: string,
    hintSlug?: string,
    preferredColor?: string
): Promise<ResolvedIcon> {
    const slug = normalizeIconSlug(name, hintSlug);
    const fallbackColor =
        preferredColor && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(preferredColor)
            ? preferredColor
            : KNOWN_HEX[slug] || "#d9526f";

    if (!slug || slug === "monogram" || slug.length > 40) {
        return { slug: "monogram", color: fallbackColor, source: "fallback" };
    }

    const cached = iconCache.get(slug);
    if (cached) {
        return {
            ...cached,
            color: preferredColor && /^#[0-9a-fA-F]{6}$/.test(preferredColor)
                ? preferredColor
                : cached.color,
        };
    }

    try {
        // SimpleIcons CDN returns a minimal clean <svg><path d="..."/></svg>
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 2200);
        const res = await fetch(`https://cdn.simpleicons.org/${encodeURIComponent(slug)}`, {
            signal: controller.signal,
            headers: { "User-Agent": "ji-redoy-portfolio-cms" },
            next: { revalidate: 86400 },
        }).finally(() => clearTimeout(timer));

        if (res.ok) {
            const svg = await res.text();
            // Combine all <path d="..."> segments (most SimpleIcons have exactly 1)
            const paths = Array.from(svg.matchAll(/\sd="([^"]+)"/g)).map((m) => m[1].trim());
            const combined = paths.join(" ").trim();
            if (combined && combined.length < 11500 && SAFE_PATH_RE.test(combined)) {
                const resolved: ResolvedIcon = {
                    slug,
                    iconPath: combined,
                    color: KNOWN_HEX[slug] || fallbackColor,
                    source: "cdn",
                };
                iconCache.set(slug, resolved);
                return resolved;
            }
        }
    } catch {
        // Network blocked or unknown icon — gracefully fall back to monogram
    }

    const miss: ResolvedIcon = {
        slug,
        color: fallbackColor,
        source: "fallback",
    };
    return miss;
}
