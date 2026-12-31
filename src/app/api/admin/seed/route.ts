import { NextRequest, NextResponse } from "next/server";
import { getClientMeta, logAuditEvent, requireAdminApi } from "@/lib/auth";
import { revalidatePortfolio } from "@/lib/revalidate";
import { seedPortfolioDatabase } from "@/lib/seed";

export async function POST(req: NextRequest) {
    const auth = await requireAdminApi(req);
    if (!auth.ok) return auth.response;

    try {
        const body = (await req.json().catch(() => ({}))) as { force?: boolean };
        const result = await seedPortfolioDatabase(Boolean(body.force));
        revalidatePortfolio();
        const { ip, ua } = getClientMeta(req);
        await logAuditEvent(
            body.force ? "SEED_RESET" : "SEED_ENSURE",
            JSON.stringify(result.counts),
            ip,
            ua,
            body.force ? "warn" : "info"
        );
        return NextResponse.json(result);
    } catch (err) {
        console.error("[admin/seed]", err);
        return NextResponse.json({ error: "Seed failed." }, { status: 500 });
    }
}
