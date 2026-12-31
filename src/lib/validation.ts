import { z } from "zod";
import { DARK_COLOR_IDS, LIGHT_COLOR_IDS } from "./theme-registry";

const safeUrl = z
    .string()
    .trim()
    .refine(
        (v) =>
            v === "" ||
            v.startsWith("/") ||
            v.startsWith("https://") ||
            v.startsWith("http://") ||
            v.startsWith("mailto:") ||
            v.startsWith("tel:"),
        { message: "URL must be relative or http(s)/mailto/tel" }
    );

export const projectSchema = z.object({
    id: z.number().int().positive(),
    title: z.string().trim().min(2).max(160),
    shortTitle: z.string().trim().max(40).optional(),
    displayTitle: z.tuple([z.string().trim().min(1).max(30), z.string().trim().min(1).max(30)]).optional(),
    category: z.string().trim().max(60).optional(),
    description: z.string().trim().min(5).max(800),
    image: safeUrl.nullable(),
    tabletImage: safeUrl.nullable().optional(),
    mobileImage: safeUrl.nullable().optional(),
    statusBarBg: z.string().trim().max(24).optional(),
    statusBarDarkText: z.boolean().optional(),
    tech: z.array(z.string().trim().min(1).max(40)).min(1).max(16),
    liveUrl: safeUrl.nullable(),
    githubUrl: safeUrl.nullable(),
    featured: z.boolean(),
    challenges: z.string().trim().max(1000).optional(),
    improvements: z.string().trim().max(1000).optional(),
    order: z.number().int().min(0).optional(),
});

export const skillSchema = z.object({
    name: z.string().trim().min(1).max(40),
    icon: z.string().trim().min(1).max(40),
    iconPath: z
        .string()
        .trim()
        .max(12000)
        .regex(/^[MmZzLlHhVvCcSsQqTtAa0-9\s.,eE+-]+$/, "Invalid SVG path data")
        .optional(),
    category: z.enum(["Frontend", "Backend", "Tools", "AI"]),
    level: z.number().int().min(1).max(100),
    color: z.string().trim().regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Invalid hex color"),
    order: z.number().int().min(0).optional(),
});

export const certificateSchema = z.object({
    id: z.number().int().positive(),
    title: z.string().trim().min(2).max(140),
    issuer: z.string().trim().min(2).max(100),
    category: z.enum(["Engineering", "Education", "AI", "Cloud", "Other"]),
    issueDate: z.string().trim().min(1).max(40),
    year: z.string().trim().min(4).max(10),
    credentialId: z.string().trim().max(80).optional(),
    description: z.string().trim().max(500),
    skills: z.array(z.string().trim().min(1).max(36)).max(10),
    imageUrl: safeUrl.nullable().optional(),
    verifyUrl: safeUrl.nullable().optional(),
    pdfUrl: safeUrl.nullable().optional(),
    verified: z.boolean(),
    featured: z.boolean(),
    order: z.number().int().min(0).optional(),
});

export const contactSchema = z.object({
    id: z.number().int().positive(),
    platform: z.string().trim().min(1).max(32),
    label: z.string().trim().min(1).max(40),
    value: z.string().trim().min(1).max(120),
    url: safeUrl,
    icon: z.string().trim().min(1).max(32),
    action: z.string().trim().min(1).max(24),
    order: z.number().int().min(0).optional(),
});

export const aboutSchema = z.object({
    bio1: z.string().trim().min(10).max(1000),
    bio2: z.string().trim().min(5).max(1000),
    outsideCoding: z.string().trim().max(800),
    interests: z.array(
        z.object({
            icon: z.string().trim().min(1).max(32),
            label: z.string().trim().min(1).max(40),
        })
    ),
    stats: z.array(
        z.object({
            value: z.string().trim().min(1).max(16),
            label: z.string().trim().min(1).max(40),
        })
    ),
    info: z.array(
        z.object({
            icon: z.string().trim().min(1).max(32),
            label: z.string().trim().min(1).max(40),
            value: z.string().trim().min(1).max(300),
        })
    ),
    education: z.array(
        z.object({
            degree: z.string().trim().min(2).max(140),
            institution: z.string().trim().min(2).max(140),
            period: z.string().trim().min(2).max(40),
            grade: z.string().trim().min(1).max(60),
            highlight: z.string().trim().max(300).optional(),
        })
    ),
    experience: z.array(
        z.object({
            role: z.string().trim().min(2).max(120),
            organization: z.string().trim().min(2).max(140),
            period: z.string().trim().min(2).max(40),
            bullets: z.array(z.string().trim().min(1).max(300)),
        })
    ),
    resumeUrl: safeUrl.nullable(),
    cvUrl: safeUrl.nullable().optional(),
    email: z.string().trim().email().max(120),
});

export const siteConfigSchema = z.object({
    brand: z.object({
        first: z.string().trim().min(1).max(16),
        last: z.string().trim().min(1).max(24),
        fullName: z.string().trim().min(2).max(80),
        initials: z.string().trim().min(1).max(6),
        motto: z.string().trim().min(2).max(100),
        edition: z.string().trim().min(1).max(20),
        heroWordmark: z.string().trim().max(20).optional(),
        logoDark: safeUrl.optional(),
        logoLight: safeUrl.optional(),
        faviconDark: safeUrl.optional(),
        faviconLight: safeUrl.optional(),
    }),
    profile: z.object({
        headlineRoles: z.array(z.string().trim().min(2).max(60)).min(1).max(10),
        summary: z.string().trim().min(5).max(200),
        locationLabel: z.string().trim().min(2).max(80),
        coordinates: z.string().trim().min(2).max(60),
        timezone: z.string().trim().min(2).max(40),
        availabilityText: z.string().trim().min(2).max(80),
        openToWork: z.boolean(),
        email: z.string().trim().email().max(120),
        phoneDisplay: z.string().trim().min(4).max(40),
        phoneHref: safeUrl,
        whatsappNumber: z.string().trim().min(4).max(24),
        resumeUrl: safeUrl,
        cvUrl: safeUrl.optional(),
        portraitDark: safeUrl,
        portraitLight: safeUrl,
        idCardPortrait: safeUrl.optional(),
    }),
    metrics: z.array(
        z.object({
            value: z.string().trim().min(1).max(16),
            label: z.string().trim().min(1).max(40),
        })
    ),
    highlights: z.array(
        z.object({
            index: z.string().trim().min(1).max(8),
            label: z.string().trim().min(1).max(24),
            value: z.string().trim().min(1).max(40),
        })
    ),
    themeDefaults: z.object({
        mode: z.enum(["dark", "light"]),
        darkColor: z.enum(DARK_COLOR_IDS),
        lightColor: z.enum(LIGHT_COLOR_IDS),
    }),
    sections: z
        .object({
            projects: z.boolean(),
            skills: z.boolean(),
            certificates: z.boolean(),
            about: z.boolean(),
            contact: z.boolean(),
            liveClock: z.boolean(),
            liveChat: z.boolean().optional(),
            engineerCat: z.boolean().optional(),
            catSleep: z.boolean().optional(),
            catGreet: z.boolean().optional(),
            catPlay: z.boolean().optional(),
        })
        .optional(),
    idCard: z
        .object({
            frontHeader: z.string().trim().max(48).optional(),
            roleLabel: z.string().trim().max(48).optional(),
            statusBadge: z.string().trim().max(24).optional(),
            frontSerial: z.string().trim().max(32).optional(),
            frontLocation: z.string().trim().max(32).optional(),
            backStripeText: z.string().trim().max(90).optional(),
            cardholderLabel: z.string().trim().max(40).optional(),
            backSubtitle: z.string().trim().max(64).optional(),
            secCode: z.string().trim().max(12).optional(),
            degree: z.string().trim().max(28).optional(),
            cgpa: z.string().trim().max(28).optional(),
            timezoneLabel: z.string().trim().max(20).optional(),
            stack: z.array(z.string().trim().min(1).max(24)).max(9).optional(),
            backSerial: z.string().trim().max(32).optional(),
            footerMotto: z.string().trim().max(48).optional(),
            signatureUrl: safeUrl.nullable().optional(),
            qrImageUrl: safeUrl.nullable().optional(),
            qrLinkUrl: safeUrl.nullable().optional(),
        })
        .optional(),
    seo: z.object({
        siteUrl: safeUrl,
        siteName: z.string().trim().min(2).max(80),
        ogImage: safeUrl,
    }),
});

export function detectImageMime(buf: Buffer): "png" | "jpeg" | "webp" | "pdf" | null {
    if (buf.length < 12) return null;
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47
    ) {
        return "png";
    }
    // JPEG: FF D8 FF
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
        return "jpeg";
    }
    // WebP: RIFF....WEBP
    if (
        buf.subarray(0, 4).toString("ascii") === "RIFF" &&
        buf.subarray(8, 12).toString("ascii") === "WEBP"
    ) {
        return "webp";
    }
    // PDF: %PDF
    if (buf.subarray(0, 4).toString("ascii") === "%PDF") {
        return "pdf";
    }
    return null;
}

export function extractSafeJsonObject<T = unknown>(text: string): T | null {
    const cleaned = text
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/```\s*$/i, "")
        .trim();
    try {
        return JSON.parse(cleaned) as T;
    } catch {
        const start = cleaned.indexOf("{");
        const end = cleaned.lastIndexOf("}");
        if (start >= 0 && end > start) {
            try {
                return JSON.parse(cleaned.slice(start, end + 1)) as T;
            } catch {
                return null;
            }
        }
        return null;
    }
}
