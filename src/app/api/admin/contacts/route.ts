import { NextRequest, NextResponse } from "next/server";
import { getClientMeta, logAuditEvent, requireAdminApi } from "@/lib/auth";
import { COLLECTIONS, getDb } from "@/lib/db";
import { revalidatePortfolio } from "@/lib/revalidate";
import { contactSchema } from "@/lib/validation";

export async function PUT(req: NextRequest) {
    const auth = await requireAdminApi(req);
    if (!auth.ok) return auth.response;

    try {
        const raw = (await req.json()) as { contacts?: unknown[] };
        if (!Array.isArray(raw.contacts)) {
            return NextResponse.json({ error: "Expected contacts array" }, { status: 400 });
        }

        const validated = [];
        for (let i = 0; i < raw.contacts.length; i++) {
            const parsed = contactSchema.safeParse({
                ...(raw.contacts[i] as Record<string, unknown>),
                order: i,
            });
            if (!parsed.success) {
                return NextResponse.json(
                    { error: `Invalid contact at index ${i}`, issues: parsed.error.issues },
                    { status: 400 }
                );
            }
            validated.push(parsed.data);
        }

        const db = await getDb();
        await db.collection(COLLECTIONS.contacts).deleteMany({});
        if (validated.length > 0) {
            await db
                .collection(COLLECTIONS.contacts)
                .insertMany(validated.map((c, idx) => ({ ...c, order: idx, updatedAt: new Date() })));
        }

        revalidatePortfolio();
        const { ip, ua } = getClientMeta(req);
        await logAuditEvent("SYNC_CONTACTS", `Saved ${validated.length} contact channels`, ip, ua);
        return NextResponse.json({ ok: true, contacts: validated });
    } catch (err) {
        console.error("[admin/contacts PUT]", err);
        return NextResponse.json({ error: "Failed to save contacts." }, { status: 500 });
    }
}
