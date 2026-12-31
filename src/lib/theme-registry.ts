export type ThemeMode = "dark" | "light";

export type DarkColor =
    | "burgundy"
    | "matcha"
    | "sky"
    | "yellow"
    | "purple"
    | "titanium"
    | "lime"
    | "emerald"
    | "copper";

export type LightColor =
    | "burgundy"
    | "matcha"
    | "sky"
    | "yellow"
    | "purple"
    | "obsidian"
    | "emerald"
    | "copper";

export type ThemeColor = DarkColor | LightColor;

export interface ThemeDefaults {
    mode: ThemeMode;
    darkColor: DarkColor;
    lightColor: LightColor;
}

export interface ThemeSwatch<T extends string = string> {
    value: T;
    label: string;
    short: string;
    color: string;
    color2: string;
    duotone?: boolean;
}

export const DARK_THEME_SWATCHES: readonly ThemeSwatch<DarkColor>[] = [
    { value: "burgundy", label: "iPhone Burgundy", short: "Burgundy", color: "#D9526F", color2: "#4D1821" },
    { value: "matcha", label: "Matcha Cream", short: "Matcha", color: "#9DC47E", color2: "#F2EAD7", duotone: true },
    { value: "sky", label: "Sky Blue", short: "Sky", color: "#38BDF8", color2: "#0284C7" },
    { value: "yellow", label: "Solar Yellow", short: "Yellow", color: "#FACC15", color2: "#CA8A04" },
    { value: "purple", label: "Royal Amethyst", short: "Purple", color: "#A855F7", color2: "#6D28D9" },
    { value: "titanium", label: "Titanium Noir", short: "Titanium", color: "#F4F4F5", color2: "#A1A1AA" },
    { value: "lime", label: "Neon Lime", short: "Lime", color: "#C8F528", color2: "#84CC16" },
    { value: "emerald", label: "Racing Emerald", short: "Emerald", color: "#2DD49A", color2: "#059669" },
    { value: "copper", label: "Anodized Copper", short: "Copper", color: "#E07B47", color2: "#9A3412" },
];

export const LIGHT_THEME_SWATCHES: readonly ThemeSwatch<LightColor>[] = [
    { value: "burgundy", label: "iPhone Burgundy", short: "Burgundy", color: "#4D1821", color2: "#7A2332" },
    { value: "matcha", label: "Matcha Cream", short: "Matcha", color: "#4F7539", color2: "#F2EAD7", duotone: true },
    { value: "sky", label: "Sky Blue", short: "Sky", color: "#0284C7", color2: "#0369A1" },
    { value: "yellow", label: "Solar Gold", short: "Yellow", color: "#CA8A04", color2: "#A16207" },
    { value: "purple", label: "Royal Amethyst", short: "Purple", color: "#6D28D9", color2: "#9333EA" },
    { value: "obsidian", label: "Gallery Ink", short: "Ink", color: "#111113", color2: "#3F3F46" },
    { value: "emerald", label: "Botanical Pine", short: "Pine", color: "#065F46", color2: "#047857" },
    { value: "copper", label: "Burnt Sienna", short: "Sienna", color: "#9A3412", color2: "#C2410C" },
];

export const DARK_COLOR_IDS = [
    "burgundy",
    "matcha",
    "sky",
    "yellow",
    "purple",
    "titanium",
    "lime",
    "emerald",
    "copper",
] as const;

export const LIGHT_COLOR_IDS = [
    "burgundy",
    "matcha",
    "sky",
    "yellow",
    "purple",
    "obsidian",
    "emerald",
    "copper",
] as const;

export const DEFAULT_THEME_MODE: ThemeMode = "dark";
export const DEFAULT_DARK_COLOR: DarkColor = "burgundy";
export const DEFAULT_LIGHT_COLOR: LightColor = "burgundy";

export const THEME_STORAGE_KEYS = {
    mode: "jiredoy-v4-mode",
    dark: "jiredoy-v4-dark-color",
    light: "jiredoy-v4-light-color",
} as const;

export const THEME_DEFAULT_KEYS = {
    mode: "jiredoy-v4-def-mode",
    dark: "jiredoy-v4-def-dark",
    light: "jiredoy-v4-def-light",
} as const;

const DARK_SET = new Set<string>(DARK_COLOR_IDS);
const LIGHT_SET = new Set<string>(LIGHT_COLOR_IDS);

export function sanitizeDarkColor(
    raw: unknown,
    fallback: DarkColor = DEFAULT_DARK_COLOR
): DarkColor {
    if (typeof raw === "string") {
        if (DARK_SET.has(raw)) return raw as DarkColor;
        if (raw === "amber") return "copper";
        if (raw === "violet") return "purple";
    }
    return fallback;
}

export function sanitizeLightColor(
    raw: unknown,
    fallback: LightColor = DEFAULT_LIGHT_COLOR
): LightColor {
    if (typeof raw === "string") {
        if (LIGHT_SET.has(raw)) return raw as LightColor;
        if (raw === "crimson") return "burgundy";
        if (raw === "violet") return "purple";
    }
    return fallback;
}

export function sanitizeThemeDefaults(raw?: {
    mode?: string;
    darkColor?: string;
    lightColor?: string;
} | null): {
    mode: ThemeMode;
    darkColor: DarkColor;
    lightColor: LightColor;
} {
    return {
        mode: raw?.mode === "light" ? "light" : DEFAULT_THEME_MODE,
        darkColor: sanitizeDarkColor(raw?.darkColor, DEFAULT_DARK_COLOR),
        lightColor: sanitizeLightColor(raw?.lightColor, DEFAULT_LIGHT_COLOR),
    };
}

export function getSwatchBackground(sw: Pick<ThemeSwatch, "color" | "color2" | "duotone">): string {
    return sw.duotone
        ? `linear-gradient(135deg, ${sw.color} 50%, ${sw.color2} 50%)`
        : sw.color;
}
