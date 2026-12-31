import { NextRequest, NextResponse } from "next/server";
import { getClientMeta, logAuditEvent, requireAdminApi } from "@/lib/auth";
import { COLLECTIONS, getDb } from "@/lib/db";
import { revalidatePortfolio } from "@/lib/revalidate";
import { certificateSchema } from "@/lib/validation";

export async function PUT(req: NextRequest) {
    const auth = await requireAdminApi(req);
    if (!auth.ok) return auth.response;

    try {
        const raw = (await req.json()) as { certificates?: unknown[] };
        if (!Array.isArray(raw.certificates)) {
            return NextResponse.json({ error: "Expected certificates array" }, { status: 400 });
        }

        const validated = [];
        for (let i = 0; i < raw.certificates.length; i++) {
            const parsed = certificateSchema.safeParse({
                ...(raw.certificates[i] as Record<string, unknown>),
                order: i,
            });
            if (!parsed.success) {
                return NextResponse.json(
                    { error: `Invalid certificate at index ${i}`, issues: parsed.error.issues },
                    { status: 400 }
                );
            }
            validated.push(parsed.data);
        }

        const db = await getDb();
        await db.collection(COLLECTIONS.certificates).deleteMany({});
        if (validated.length > 0) {
            await db.collection(COLLECTIONS.certificates).insertMany(
                validated.map((c, idx) => ({ ...c, order: idx, updatedAt: new Date() }))
            );
        }

        revalidatePortfolio();
        const { ip, ua } = getClientMeta(req);
        await logAuditEvent(
            "SYNC_CERTIFICATES",
            `Saved ${validated.length} certificates`,
            ip,
            ua
        );
        return NextResponse.json({ ok: true, certificates: validated });
    } catch (err) {
        console.error("[admin/certificates PUT]", err);
        return NextResponse.json({ error: "Failed to save certificates." }, { status: 500 });
    }
}
