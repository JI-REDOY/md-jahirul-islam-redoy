import { NextRequest, NextResponse } from "next/server";
import { getClientMeta, logAuditEvent, requireAdminApi } from "@/lib/auth";
import { COLLECTIONS, getDb } from "@/lib/db";
import { revalidatePortfolio } from "@/lib/revalidate";
import { skillSchema } from "@/lib/validation";

export async function PUT(req: NextRequest) {
    const auth = await requireAdminApi(req);
    if (!auth.ok) return auth.response;

    try {
        const raw = (await req.json()) as { skills?: unknown[] };
        if (!Array.isArray(raw.skills)) {
            return NextResponse.json({ error: "Expected skills array" }, { status: 400 });
        }

        const validated = [];
        for (let i = 0; i < raw.skills.length; i++) {
            const parsed = skillSchema.safeParse({
                ...(raw.skills[i] as Record<string, unknown>),
                order: i,
            });
            if (!parsed.success) {
                return NextResponse.json(
                    { error: `Invalid skill at index ${i}`, issues: parsed.error.issues },
                    { status: 400 }
                );
            }
            validated.push(parsed.data);
        }

        const db = await getDb();
        await db.collection(COLLECTIONS.skills).deleteMany({});
        if (validated.length > 0) {
            await db
                .collection(COLLECTIONS.skills)
                .insertMany(validated.map((s, idx) => ({ ...s, order: idx, updatedAt: new Date() })));
        }

        revalidatePortfolio();
        const { ip, ua } = getClientMeta(req);
        await logAuditEvent("SYNC_SKILLS", `Saved ${validated.length} skills`, ip, ua);
        return NextResponse.json({ ok: true, skills: validated });
    } catch (err) {
        console.error("[admin/skills PUT]", err);
        return NextResponse.json({ error: "Failed to save skills." }, { status: 500 });
    }
}
