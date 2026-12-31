/**
 * Centralized CMS-ready Portfolio Configuration.
 * Future backend integration: replace this static export with a DB/API fetch
 * (e.g., MongoDB / Prisma / Sanity) so profile name, bio, theme defaults,
 * resume URL, social links, and featured projects can all be updated from an Admin panel.
 */

import type { DarkColor, LightColor, ThemeMode } from "@/lib/theme-registry";

export interface SiteConfig {
    brand: {
        first: string;
        last: string;
        fullName: string;
        initials: string;
        motto: string;
        edition: string;
        heroWordmark?: string;
        logoDark?: string;
        logoLight?: string;
        faviconDark?: string;
        faviconLight?: string;
    };
    profile: {
        headlineRoles: string[];
        summary: string;
        locationLabel: string;
        coordinates: string;
        timezone: string;
        availabilityText: string;
        openToWork: boolean;
        email: string;
        phoneDisplay: string;
        phoneHref: string;
        whatsappNumber: string;
        resumeUrl: string;
        cvUrl?: string;
        portraitDark: string;
        portraitLight: string;
        idCardPortrait?: string;
    };
    metrics: { value: string; label: string }[];
    highlights: { index: string; label: string; value: string }[];
    themeDefaults: {
        mode: ThemeMode;
        darkColor: DarkColor;
        lightColor: LightColor;
    };
    sections: {
        projects: boolean;
        skills: boolean;
        certificates: boolean;
        about: boolean;
        contact: boolean;
        liveClock: boolean;
        liveChat?: boolean;
        engineerCat?: boolean;
        catSleep?: boolean;
        catGreet?: boolean;
        catPlay?: boolean;
    };
    idCard?: {
        frontHeader?: string;
        roleLabel?: string;
        statusBadge?: string;
        frontSerial?: string;
        frontLocation?: string;
        backStripeText?: string;
        cardholderLabel?: string;
        backSubtitle?: string;
        secCode?: string;
        degree?: string;
        cgpa?: string;
        timezoneLabel?: string;
        stack?: string[];
        backSerial?: string;
        footerMotto?: string;
        signatureUrl?: string | null;
        qrImageUrl?: string | null;
        qrLinkUrl?: string | null;
    };
    seo: {
        siteUrl: string;
        siteName: string;
        ogImage: string;
    };
}

export const siteConfig: SiteConfig = {
    brand: {
        first: "JI",
        last: "REDOY",
        fullName: "MD JAHIRUL ISLAM REDOY",
        initials: "JIR",
        motto: "Think Before You Make.",
        edition: "ED. 26",
        heroWordmark: "ENGINEER",
        logoDark: "/whiteLogo.png",
        logoLight: "/blackLogo.jpg",
        faviconDark: "/favicon-dark.png",
        faviconLight: "/favicon-light.png",
    },
    profile: {
        headlineRoles: [
            "Full Stack Developer",
            "Next.js & React Architect",
            "MERN Stack Engineer",
            "TypeScript Specialist",
        ],
        summary:
            "Full-Stack Web Developer · Next.js 16 · TypeScript · MERN",
        locationLabel: "Dhaka, Bangladesh",
        coordinates: "23.81°N · Dhaka",
        timezone: "Asia/Dhaka",
        availabilityText: "Open to Full-Time & Freelance",
        openToWork: true,
        email: "aridoy102536@gmail.com",
        phoneDisplay: "+880 1535-798573",
        phoneHref: "tel:+8801535798573",
        whatsappNumber: "8801535798573",
        resumeUrl: "/Jahirul_Islam_Redoy_Resume.pdf",
        cvUrl: "/Jahirul_Islam_Redoy_Resume.pdf",
        portraitDark: "/hero-studio-dark.png",
        portraitLight: "/hero-studio-light.png",
        idCardPortrait: "/about-redoy-dualtone-v4.png",
    },
    metrics: [
        { value: "5+", label: "Shipped Live Apps" },
        { value: "18+", label: "Core Technologies" },
        { value: "BSc", label: "CSE · Dhaka, BD" },
    ],
    highlights: [
        { index: "01", label: "Core", value: "Next.js 16" },
        { index: "02", label: "Typed", value: "TypeScript" },
        { index: "03", label: "Data", value: "MongoDB" },
    ],
    themeDefaults: {
        mode: "dark",
        darkColor: "burgundy",
        lightColor: "burgundy",
    },
    sections: {
        projects: true,
        skills: true,
        certificates: true,
        about: true,
        contact: true,
        liveClock: true,
        liveChat: true,
        engineerCat: true,
        catSleep: true,
        catGreet: true,
        catPlay: true,
    },
    idCard: {
        frontHeader: "Engineer Pass · 026",
        roleLabel: "Full Stack Developer",
        statusBadge: "Open",
        frontSerial: "JIR-2026-CSE",
        frontLocation: "DHAKA · BD",
        backStripeText: "Bangladesh University · BSc CSE · Official Pass",
        cardholderLabel: "Verified Cardholder",
        backSubtitle: "Full Stack Developer · Dhaka, BD",
        secCode: "026",
        degree: "BSc CSE",
        cgpa: "",
        timezoneLabel: "GMT+6",
        stack: ["Next.js 16", "React 19", "TypeScript", "Node.js", "MongoDB", "Tailwind"],
        backSerial: "JIR-2026-0192",
        footerMotto: "Think Before You Make",
        signatureUrl: null,
        qrImageUrl: null,
        qrLinkUrl: null,
    },
    seo: {
        siteUrl: "https://md-jahirul-islam-redoy.vercel.app",
        siteName: "MD JAHIRUL ISLAM REDOY",
        ogImage: "/og-image.png",
    },
};
