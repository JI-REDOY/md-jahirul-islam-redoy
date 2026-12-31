import { NextResponse } from "next/server";
import { getPortfolioBundleCached } from "@/lib/portfolio-data";

export const dynamic = "force-dynamic";

/**
 * Tiny cached revision probe (~26 bytes, zero MongoDB load between edits).
 * Public portfolio tabs compare this against their initial SSR version to auto-refresh
 * whenever Admin Studio saves changes from another tab, browser, or device.
 */
export async function GET() {
    const bundle = await getPortfolioBundleCached();
    return NextResponse.json(
        { v: bundle.version ?? "0" },
        {
            headers: {
                "Cache-Control": "no-store, max-age=0",
            },
        }
    );
}
