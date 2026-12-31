import { NextRequest, NextResponse } from "next/server";
import { getClientMeta, logAuditEvent, requireAdminApi } from "@/lib/auth";
import { COLLECTIONS, getDb } from "@/lib/db";
import { revalidatePortfolio } from "@/lib/revalidate";
import { siteConfigSchema } from "@/lib/validation";

export async function PUT(req: NextRequest) {
    const auth = await requireAdminApi(req);
    if (!auth.ok) return auth.response;

    try {
        const raw = await req.json();
        const parsed = siteConfigSchema.safeParse(raw);
        if (!parsed.success) {
            return NextResponse.json(
                { error: "Invalid site config payload", issues: parsed.error.issues },
                { status: 400 }
            );
        }

        const db = await getDb();
        await db.collection(COLLECTIONS.siteConfig).updateOne(
            { _key: "main" },
            { $set: { _key: "main", ...parsed.data, updatedAt: new Date() } },
            { upsert: true }
        );

        revalidatePortfolio();
        const { ip, ua } = getClientMeta(req);
        await logAuditEvent("UPDATE_SITE", "Updated brand/site settings", ip, ua);
        return NextResponse.json({ ok: true, data: parsed.data });
    } catch (err) {
        console.error("[admin/site]", err);
        return NextResponse.json({ error: "Failed to save site config." }, { status: 500 });
    }
}
