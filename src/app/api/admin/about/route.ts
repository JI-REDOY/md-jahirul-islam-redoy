import { NextRequest, NextResponse } from "next/server";
import { getClientMeta, logAuditEvent, requireAdminApi } from "@/lib/auth";
import { COLLECTIONS, getDb } from "@/lib/db";
import { revalidatePortfolio } from "@/lib/revalidate";
import { aboutSchema } from "@/lib/validation";

export async function PUT(req: NextRequest) {
    const auth = await requireAdminApi(req);
    if (!auth.ok) return auth.response;

    try {
        const raw = await req.json();
        const parsed = aboutSchema.safeParse(raw);
        if (!parsed.success) {
            return NextResponse.json(
                { error: "Invalid about payload", issues: parsed.error.issues },
                { status: 400 }
            );
        }

        const db = await getDb();
        await db.collection(COLLECTIONS.about).updateOne(
            { _key: "main" },
            { $set: { _key: "main", ...parsed.data, updatedAt: new Date() } },
            { upsert: true }
        );

        revalidatePortfolio();
        const { ip, ua } = getClientMeta(req);
        await logAuditEvent("UPDATE_ABOUT", "Updated about/bio/CV/credentials", ip, ua);
        return NextResponse.json({ ok: true, data: parsed.data });
    } catch (err) {
        console.error("[admin/about]", err);
        return NextResponse.json({ error: "Failed to save about data." }, { status: 500 });
    }
}
