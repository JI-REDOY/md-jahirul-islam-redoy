/**
 * Timezone-safe live year/date utilities locked to Asia/Dhaka (BST, UTC+6).
 * Keeps copyrights, pass codes, serials, sitemap, SEO metadata, and AI prompts
 * rolled automatically onto the current year (e.g. 2026 -> 2027 -> ...) forever.
 */

export function getDhakaYear(now: Date = new Date()): number {
    try {
        const y = Number(
            new Intl.DateTimeFormat("en-US", {
                timeZone: "Asia/Dhaka",
                year: "numeric",
            }).format(now)
        );
        return Number.isFinite(y) && y >= 2026 ? y : now.getFullYear();
    } catch {
        return now.getFullYear();
    }
}

export function getDhakaIsoDate(now: Date = new Date()): string {
    try {
        return new Intl.DateTimeFormat("en-CA", {
            timeZone: "Asia/Dhaka",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
        }).format(now);
    } catch {
        return now.toISOString().slice(0, 10);
    }
}

/**
 * Updates live branding tokens (e.g. "ED. 26", "026", "JIR-2026-CSE", "JIR-2026-0192")
 * to the current Dhaka year without altering unrelated digits like "0192" or historical degree dates.
 */
export function resolveDynamicYearToken(
    raw: string,
    year: number = getDhakaYear()
): string {
    const yy = String(year).slice(-2);
    const yyy = String(year).slice(-3);
    return raw
        .replace(/JIR-20\d{2}-/g, `JIR-${year}-`)
        .replace(/\bED\.\s*20?\d{2}\b/gi, `ED. ${yy}`)
        .replace(/\b026\b/g, yyy);
}
