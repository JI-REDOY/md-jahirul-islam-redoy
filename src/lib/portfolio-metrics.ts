import type { SiteConfig } from "@/data/siteConfig";
import type { AboutData } from "@/types/about.types";
import type { Project } from "@/types/project.types";
import type { Skill } from "@/types/skill.types";

export interface ComputedMetric {
    value: string;
    label: string;
}

export interface ComputedPortfolioMetrics {
    liveAppsCount: number;
    hasLiveUrls: boolean;
    skillsCount: number;
    degreeShort: string;
    degreeField: string;
    shortLocation: string;
    institutionAbbr: string;
    heroMetrics: ComputedMetric[];
    aboutStats: ComputedMetric[];
}

const COUNTRY_CODES: Record<string, string> = {
    bangladesh: "BD",
    "united states": "US",
    usa: "US",
    "united kingdom": "UK",
    uk: "UK",
    india: "IN",
    canada: "CA",
    germany: "DE",
    japan: "JP",
    australia: "AU",
    singapore: "SG",
    malaysia: "MY",
    "united arab emirates": "UAE",
    uae: "UAE",
};

const ACRONYM_STOPWORDS = new Set(["of", "the", "and", "in", "for", "at", "&"]);

function extractShortDegree(rawDegree?: string, fallback?: string): string {
    const clean = (rawDegree || "").trim();
    if (clean) {
        const match = clean.match(
            /\b(B\.?\s?Sc|M\.?\s?Sc|B\.?\s?Eng|M\.?\s?Eng|B\.?\s?Tech|M\.?\s?Tech|BBA|MBA|BCA|MCA|Ph\.?\s?D|HSC|SSC|Diploma)\b/i
        );
        if (match?.[1]) {
            return match[1].replace(/[.\s]+/g, "");
        }
        const firstToken = clean.split(/\s+/)[0] || "";
        if (firstToken && firstToken.length <= 8) return firstToken;
    }
    const cardToken = (fallback || "").trim().split(/\s+/)[0];
    return cardToken || "BSc";
}

function extractDegreeField(rawDegree?: string): string {
    const clean = (rawDegree || "").trim();
    if (!clean) return "";
    const paren = clean.match(/\(([A-Za-z]{2,8})\)/);
    if (paren?.[1]) return paren[1].toUpperCase();
    if (/computer\s+science/i.test(clean)) return "CSE";
    if (/software\s+engineering/i.test(clean)) return "SWE";
    if (/electrical\s+&\s+electronic/i.test(clean)) return "EEE";
    return "";
}

function formatShortLocation(rawLocation?: string): string {
    const clean = (rawLocation || "").trim();
    if (!clean) return "";
    const parts = clean
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean);
    if (parts.length >= 2) {
        const city = parts[0];
        const country = parts[parts.length - 1];
        const code = COUNTRY_CODES[country.toLowerCase()];
        return code ? `${city}, ${code}` : `${city}, ${country}`;
    }
    return clean;
}

function formatInstitutionAbbr(rawInstitution?: string): string {
    const clean = (rawInstitution || "").split(",")[0]?.trim() || "";
    if (!clean) return "";
    const words = clean
        .split(/\s+/)
        .map((w) => w.replace(/[^A-Za-z0-9]/g, ""))
        .filter((w) => w.length > 0 && !ACRONYM_STOPWORDS.has(w.toLowerCase()));
    if (words.length >= 2 && words.length <= 4) {
        return words.map((w) => w[0].toUpperCase()).join("");
    }
    return clean.length <= 12 ? clean : clean.slice(0, 10).trim();
}

/**
 * Single source of truth for real, backend-driven portfolio metrics.
 * Automatically updates whenever projects, skills, education, or location change in MongoDB.
 */
export function computePortfolioMetrics(input: {
    projects: Project[];
    skills: Skill[];
    aboutData: AboutData;
    siteConfig: SiteConfig;
}): ComputedPortfolioMetrics {
    const liveWithUrl = input.projects.filter((p) =>
        Boolean(p.liveUrl && p.liveUrl.trim())
    ).length;
    const hasLiveUrls = liveWithUrl > 0;
    const liveAppsCount = hasLiveUrls ? liveWithUrl : input.projects.length;
    const skillsCount = input.skills.length;

    const primaryEdu = input.aboutData.education?.[0];
    const degreeShort = extractShortDegree(
        primaryEdu?.degree,
        input.siteConfig.idCard?.degree
    );
    const degreeField = extractDegreeField(primaryEdu?.degree);
    const shortLocation = formatShortLocation(input.siteConfig.profile?.locationLabel);
    const institutionAbbr = formatInstitutionAbbr(primaryEdu?.institution);

    const heroEduLabel = [degreeField, shortLocation].filter(Boolean).join(" · ") || "Education";
    const aboutEduLabel =
        [degreeField, institutionAbbr].filter(Boolean).join(" · ") || shortLocation || "Education";

    return {
        liveAppsCount,
        hasLiveUrls,
        skillsCount,
        degreeShort,
        degreeField,
        shortLocation,
        institutionAbbr,
        heroMetrics: [
            {
                value: `${liveAppsCount}+`,
                label: hasLiveUrls ? "Shipped Live Apps" : "Shipped Projects",
            },
            {
                value: `${skillsCount}+`,
                label: "Core Technologies",
            },
            {
                value: degreeShort,
                label: heroEduLabel,
            },
        ],
        aboutStats: [
            {
                value: `${liveAppsCount}+`,
                label: hasLiveUrls ? "Live Apps" : "Projects",
            },
            {
                value: `${skillsCount}+`,
                label: "Core Tech",
            },
            {
                value: degreeShort,
                label: aboutEduLabel,
            },
        ],
    };
}
