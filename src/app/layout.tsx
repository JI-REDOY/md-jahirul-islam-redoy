import type { Metadata, Viewport } from "next";
import {
    Orbitron,
    Chakra_Petch,
    Outfit,
    JetBrains_Mono,
} from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/context/ThemeContext";
import { PortfolioProvider } from "@/components/shared/PortfolioProvider";
import PublicChromeShell from "@/components/shared/PublicChromeShell";
import { getPortfolioBundleCached, PortfolioBundle } from "@/lib/portfolio-data";
import { getDhakaIsoDate } from "@/lib/date-utils";
import {
    DARK_COLOR_IDS,
    LIGHT_COLOR_IDS,
    sanitizeThemeDefaults,
    THEME_DEFAULT_KEYS,
    THEME_STORAGE_KEYS,
} from "@/lib/theme-registry";
import { certificates as staticCertificates } from "@/data/certificates";

const SITE_URL = "https://md-jahirul-islam-redoy.vercel.app";
const SITE_NAME = "MD JAHIRUL ISLAM REDOY";
const PORTRAIT_SQUARE = `${SITE_URL}/md-jahirul-islam-redoy.jpg`;
const OG_BANNER = `${SITE_URL}/og-image.png`;

const orbitron = Orbitron({
    variable: "--font-poster",
    subsets: ["latin"],
    weight: ["700", "800", "900"],
    display: "swap",
});

const chakraPetch = Chakra_Petch({
    variable: "--font-display",
    subsets: ["latin"],
    weight: ["500", "600", "700"],
    display: "swap",
});

const outfit = Outfit({
    variable: "--font-outfit",
    subsets: ["latin"],
    weight: ["400", "500", "600", "700"],
    display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
    variable: "--font-mono-code",
    subsets: ["latin"],
    weight: ["400", "500", "600", "700"],
    display: "swap",
});

export const viewport: Viewport = {
    width: "device-width",
    initialScale: 1,
    themeColor: [
        { media: "(prefers-color-scheme: dark)", color: "#0d0507" },
        { media: "(prefers-color-scheme: light)", color: "#f8f3f3" },
    ],
};

export const metadata: Metadata = {
    metadataBase: new URL(SITE_URL),
    applicationName: SITE_NAME,
    title: {
        default: "MD JAHIRUL ISLAM REDOY — Full Stack Developer",
        template: `%s | ${SITE_NAME}`,
    },
    description:
        "Portfolio of MD JAHIRUL ISLAM REDOY (JI REDOY) — Frontend & Full Stack Web Developer in Dhaka, Bangladesh building fast web apps with Next.js, React, TypeScript, Node.js, and MongoDB.",
    keywords: [
        "MD JAHIRUL ISLAM REDOY",
        "Jahirul Islam Redoy",
        "Jahirul Islam",
        "MD Jahirul Islam",
        "Zahirul Islam",
        "Zahirul Islam Redoy",
        "Md Zahirul Islam Redoy",
        "Zahirul Islam Hridoy",
        "Zahirul Islam Ridoy",
        "Jahirul Islam Hridoy",
        "Jahirul Islam Ridoy",
        "JI REDOY",
        "Redoy",
        "Ridoy",
        "Hridoy",
        "Zahirul",
        "Frontend Developer Bangladesh",
        "Best Frontend Developer Bangladesh",
        "Full Stack Developer Bangladesh",
        "Full Stack Developer Dhaka",
        "Developer Portfolio Bangladesh",
        "Best Developer Portfolio",
        "Next.js Developer Bangladesh",
        "React Developer Dhaka",
        "MERN Stack Developer Dhaka",
        "TypeScript Web Developer",
        "NihongoBD Developer",
    ],
    authors: [{ name: SITE_NAME, url: `${SITE_URL}/` }],
    creator: SITE_NAME,
    publisher: SITE_NAME,
    category: "technology",
    alternates: {
        canonical: `${SITE_URL}/`,
    },
    openGraph: {
        type: "website",
        locale: "en_US",
        url: `${SITE_URL}/`,
        siteName: SITE_NAME,
        title: "MD JAHIRUL ISLAM REDOY — Full Stack Developer",
        description:
            "Official Frontend & Full Stack developer portfolio of MD JAHIRUL ISLAM REDOY (JI REDOY) from Dhaka, Bangladesh — Next.js, React, TypeScript, Node.js, and MongoDB.",
        images: [
            {
                url: OG_BANNER,
                width: 1200,
                height: 630,
                type: "image/png",
                alt: "MD JAHIRUL ISLAM REDOY — Full Stack Web Developer Portfolio",
            },
            {
                url: PORTRAIT_SQUARE,
                width: 1200,
                height: 1200,
                type: "image/jpeg",
                alt: "Portrait of MD JAHIRUL ISLAM REDOY — Full Stack Developer in Dhaka, Bangladesh",
            },
        ],
    },
    twitter: {
        card: "summary_large_image",
        title: "MD JAHIRUL ISLAM REDOY — Full Stack Developer",
        description:
            "Frontend & Full Stack Developer portfolio in Dhaka, Bangladesh — Next.js, React, TypeScript, Node.js, and MongoDB.",
        images: [OG_BANNER],
    },
    icons: {
        icon: [
            {
                url: "/favicon-light-32.png",
                type: "image/png",
                sizes: "32x32",
                media: "(prefers-color-scheme: light)",
            },
            {
                url: "/favicon-light.png",
                type: "image/png",
                sizes: "64x64",
                media: "(prefers-color-scheme: light)",
            },
            {
                url: "/favicon-dark-32.png",
                type: "image/png",
                sizes: "32x32",
                media: "(prefers-color-scheme: dark)",
            },
            {
                url: "/favicon-dark.png",
                type: "image/png",
                sizes: "64x64",
                media: "(prefers-color-scheme: dark)",
            },
            { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
            { url: "/icon-512.png", type: "image/png", sizes: "512x512" },
        ],
        apple: [
            { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
        ],
    },
    robots: {
        index: true,
        follow: true,
        googleBot: {
            index: true,
            follow: true,
            "max-video-preview": -1,
            "max-image-preview": "large",
            "max-snippet": -1,
        },
    },
    other: {
        "apple-mobile-web-app-title": SITE_NAME,
        thumbnail: PORTRAIT_SQUARE,
    },
};

function buildThemeScript(defaults: ReturnType<typeof sanitizeThemeDefaults>): string {
    const darkList = JSON.stringify(DARK_COLOR_IDS);
    const lightList = JSON.stringify(LIGHT_COLOR_IDS);
    return `(function(){try{if(sessionStorage.getItem('jir_intro_seen_v1')==='1'){document.documentElement.classList.add('intro-seen');}var dMode=${JSON.stringify(defaults.mode)};var dDark=${JSON.stringify(defaults.darkColor)};var dLight=${JSON.stringify(defaults.lightColor)};var mk=${JSON.stringify(THEME_STORAGE_KEYS.mode)};var dk=${JSON.stringify(THEME_STORAGE_KEYS.dark)};var lk=${JSON.stringify(THEME_STORAGE_KEYS.light)};var dmk=${JSON.stringify(THEME_DEFAULT_KEYS.mode)};var ddk=${JSON.stringify(THEME_DEFAULT_KEYS.dark)};var dlk=${JSON.stringify(THEME_DEFAULT_KEYS.light)};if(localStorage.getItem(dmk)!==dMode){localStorage.removeItem(mk);localStorage.setItem(dmk,dMode);}if(localStorage.getItem(ddk)!==dDark){localStorage.removeItem(dk);localStorage.setItem(ddk,dDark);}if(localStorage.getItem(dlk)!==dLight){localStorage.removeItem(lk);localStorage.setItem(dlk,dLight);}var sm=localStorage.getItem(mk);var mode=(sm==='light'||sm==='dark')?sm:dMode;var rawD=localStorage.getItem(dk);var rawL=localStorage.getItem(lk);var ds=${darkList};var ls=${lightList};var c=mode==='dark'?(ds.indexOf(rawD)>=0?rawD:dDark):(ls.indexOf(rawL)>=0?rawL:dLight);document.documentElement.setAttribute('data-theme',mode+'-'+c);}catch(e){}})();`;
}

function buildJsonLdGraph(bundle: PortfolioBundle) {
    const base = (bundle.siteConfig.seo?.siteUrl || SITE_URL).replace(/\/+$/, "");
    const fullName = bundle.siteConfig.brand.fullName || SITE_NAME;
    const brandMark = `${bundle.siteConfig.brand.first} ${bundle.siteConfig.brand.last}`.trim();

    const sameAs = Array.from(
        new Set(
            bundle.contactLinks
                .map((c) => c.url)
                .filter(
                    (u) =>
                        typeof u === "string" &&
                        u.startsWith("https://") &&
                        !u.includes("wa.me") &&
                        !u.includes("whatsapp")
                )
        )
    );

    const knowsAbout = Array.from(
        new Set([
            ...bundle.skills.map((s) => s.name),
            "Frontend Development",
            "Full Stack Web Development",
            "UI Engineering",
            "Next.js App Router",
            "React Architecture",
            "PWA Development",
            "Web Performance Optimization",
        ])
    );

    const alumniOf = bundle.aboutData.education.map((edu) => ({
        "@type": /university/i.test(edu.institution)
            ? "CollegeOrUniversity"
            : "EducationalOrganization",
        name: edu.institution,
    }));

    const hasCredential = (Array.isArray(bundle.certificates) ? bundle.certificates : []).map(
        (cert) => ({
            "@type": "EducationalOccupationalCredential",
            name: cert.title,
            credentialCategory: cert.category,
            recognizedBy: {
                "@type": "Organization",
                name: cert.issuer,
            },
            ...(cert.credentialId ? { identifier: cert.credentialId } : {}),
            ...(cert.verifyUrl ? { url: cert.verifyUrl } : {}),
        })
    );

    const squareImageObj = {
        "@type": "ImageObject",
        "@id": `${base}/#primaryimage`,
        url: `${base}/md-jahirul-islam-redoy.jpg`,
        contentUrl: `${base}/md-jahirul-islam-redoy.jpg`,
        width: 1200,
        height: 1200,
        caption: `${fullName} — Full Stack Web Developer in Dhaka, Bangladesh`,
    };

    const widePortraitObj = {
        "@type": "ImageObject",
        url: `${base}/md-jahirul-islam-redoy-4x3.jpg`,
        contentUrl: `${base}/md-jahirul-islam-redoy-4x3.jpg`,
        width: 1200,
        height: 900,
        caption: `${fullName} (${brandMark}) studio portrait`,
    };

    return {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "WebSite",
                "@id": `${base}/#website`,
                url: `${base}/`,
                name: fullName,
                alternateName: [
                    brandMark,
                    `${brandMark} Portfolio`,
                    "Jahirul Islam Redoy",
                    "Jahirul Islam",
                    "Md Jahirul Islam Redoy",
                    "Zahirul Islam Redoy",
                    "Jahirul Islam Hridoy",
                    "Jahirul Islam Ridoy",
                ],
                description: `Official Frontend & Full Stack developer portfolio of ${fullName} (${brandMark}) from Dhaka, Bangladesh.`,
                inLanguage: "en-US",
                publisher: { "@id": `${base}/#person` },
            },
            {
                "@type": "ProfilePage",
                "@id": `${base}/#profilepage`,
                url: `${base}/`,
                name: `${fullName} — Full Stack Developer`,
                isPartOf: { "@id": `${base}/#website` },
                about: { "@id": `${base}/#person` },
                mainEntity: { "@id": `${base}/#person` },
                primaryImageOfPage: { "@id": `${base}/#primaryimage` },
                thumbnailUrl: `${base}/md-jahirul-islam-redoy.jpg`,
                speakable: {
                    "@type": "SpeakableSpecification",
                    cssSelector: ["#hero-heading", "#about-heading"],
                },
                inLanguage: "en-US",
                dateCreated: "2026-01-01",
                dateModified: getDhakaIsoDate(),
            },
            {
                "@type": "Person",
                "@id": `${base}/#person`,
                name: fullName,
                givenName: "MD JAHIRUL ISLAM",
                familyName: "REDOY",
                alternateName: [
                    brandMark,
                    "Jahirul Islam Redoy",
                    "Jahirul Islam",
                    "MD Jahirul Islam",
                    "Md Jahirul Islam Redoy",
                    "Md. Jahirul Islam Redoy",
                    "MD Zahirul Islam Redoy",
                    "Zahirul Islam",
                    "Zahirul Islam Redoy",
                    "Zahirul Islam Hridoy",
                    "Zahirul Islam Ridoy",
                    "Jahirul Islam Hridoy",
                    "Jahirul Islam Ridoy",
                    "Redoy",
                    "Ridoy",
                    "Hridoy",
                    "Zahirul",
                ],
                jobTitle: "Frontend & Full Stack Web Developer",
                description: `${fullName} (${brandMark}) is a Frontend & Full Stack Web Developer from Dhaka, Bangladesh specializing in Next.js, React, TypeScript, Node.js, and MongoDB.`,
                url: `${base}/`,
                mainEntityOfPage: { "@id": `${base}/#profilepage` },
                image: [squareImageObj, widePortraitObj],
                email: `mailto:${bundle.siteConfig.profile.email}`,
                telephone: bundle.siteConfig.profile.phoneDisplay.replace(/\s+/g, ""),
                nationality: {
                    "@type": "Country",
                    name: "Bangladesh",
                },
                sameAs,
                knowsAbout,
                alumniOf,
                ...(hasCredential.length > 0 ? { hasCredential } : {}),
                address: {
                    "@type": "PostalAddress",
                    addressLocality: "Dhaka",
                    addressCountry: "BD",
                },
            },
            {
                "@type": "BreadcrumbList",
                "@id": `${base}/#breadcrumb`,
                itemListElement: [
                    {
                        "@type": "ListItem",
                        position: 1,
                        name: fullName,
                        item: `${base}/`,
                    },
                ],
            },
            {
                "@type": "ItemList",
                "@id": `${base}/#projects`,
                name: `Featured Projects by ${fullName}`,
                numberOfItems: bundle.projects.length,
                itemListElement: bundle.projects.map((project, index) => ({
                    "@type": "ListItem",
                    position: index + 1,
                    item: {
                        "@type": "SoftwareApplication",
                        name: project.title,
                        description: project.description,
                        applicationCategory: "WebApplication",
                        operatingSystem: "Any",
                        url: project.liveUrl ?? `${base}/#projects`,
                        codeRepository: project.githubUrl ?? undefined,
                        image: project.image
                            ? project.image.startsWith("http")
                                ? project.image
                                : `${base}${project.image}`
                            : undefined,
                        author: { "@id": `${base}/#person` },
                        keywords: project.tech.join(", "),
                    },
                })),
            },
        ],
    };
}

export default async function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    const bundle = await getPortfolioBundleCached();
    const jsonLdGraph = buildJsonLdGraph(bundle);
    const themeDefaults = sanitizeThemeDefaults(bundle.siteConfig.themeDefaults);
    const ssrTheme = `${themeDefaults.mode}-${
        themeDefaults.mode === "light" ? themeDefaults.lightColor : themeDefaults.darkColor
    }`;

    return (
        <html
            lang="en"
            data-theme={ssrTheme}
            className={`${orbitron.variable} ${chakraPetch.variable} ${outfit.variable} ${jetbrainsMono.variable} h-full antialiased`}
            suppressHydrationWarning
        >
            <head>
                <script dangerouslySetInnerHTML={{ __html: buildThemeScript(themeDefaults) }} />
                <style
                    dangerouslySetInnerHTML={{
                        __html: `html:not(.intro-seen) .intro-loader-root{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:var(--bg-primary,#090b0a)}html[data-theme^="light"]:not(.intro-seen) .intro-loader-root{background:var(--bg-primary,#f6f4ee)}html.intro-seen .intro-loader-root{display:none!important}`,
                    }}
                />
                <link rel="preload" as="image" href="/logo-intro-dark.webp" type="image/webp" />
                <link rel="preload" as="image" href="/logo-intro-light.webp" type="image/webp" />
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{
                        __html: JSON.stringify(jsonLdGraph).replace(/</g, "\\u003c"),
                    }}
                />
            </head>
            <body className="relative flex min-h-full flex-col overflow-x-clip bg-[var(--bg-primary)] text-[var(--text-primary)]">
                <ThemeProvider
                    defaultMode={themeDefaults.mode}
                    defaultDarkColor={themeDefaults.darkColor}
                    defaultLightColor={themeDefaults.lightColor}
                >
                    <PortfolioProvider
                        version={bundle.version}
                        value={{
                            siteConfig: bundle.siteConfig,
                            aboutData: bundle.aboutData,
                            projects: bundle.projects,
                            skills: bundle.skills,
                            certificates: Array.isArray(bundle.certificates)
                                ? bundle.certificates
                                : staticCertificates,
                            contactLinks: bundle.contactLinks,
                        }}
                    >
                        <PublicChromeShell>{children}</PublicChromeShell>
                    </PortfolioProvider>
                </ThemeProvider>
            </body>
        </html>
    );
}
