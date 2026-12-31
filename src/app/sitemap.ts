import type { MetadataRoute } from "next";
import { getPortfolioBundleCached } from "@/lib/portfolio-data";

const BASE_URL = "https://md-jahirul-islam-redoy.vercel.app";

function toAbsUrl(raw: string | null | undefined, base: string): string | null {
    if (!raw) return null;
    if (raw.startsWith("https://") || raw.startsWith("http://")) return raw;
    if (raw.startsWith("/")) return `${base}${raw}`;
    return null;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const bundle = await getPortfolioBundleCached();
    const base = (bundle.siteConfig.seo?.siteUrl || BASE_URL).replace(/\/+$/, "");

    const imageSet = new Set<string>([
        `${base}/md-jahirul-islam-redoy.jpg`,
        `${base}/md-jahirul-islam-redoy-4x3.jpg`,
        `${base}/og-image.png`,
    ]);

    for (const p of bundle.projects) {
        const img = toAbsUrl(p.image, base);
        if (img) imageSet.add(img);
    }

    return [
        {
            url: `${base}/`,
            lastModified: new Date("2026-12-31T00:00:00.000Z"),
            changeFrequency: "weekly",
            priority: 1.0,
            images: Array.from(imageSet),
        },
    ];
}
