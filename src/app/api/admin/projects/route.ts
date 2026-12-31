import { NextRequest, NextResponse } from "next/server";
import { getClientMeta, logAuditEvent, requireAdminApi } from "@/lib/auth";
import { COLLECTIONS, getDb } from "@/lib/db";
import { revalidatePortfolio } from "@/lib/revalidate";
import { projectSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
    const auth = await requireAdminApi(req);
    if (!auth.ok) return auth.response;

    const db = await getDb();
    const docs = await db
        .collection(COLLECTIONS.projects)
        .find({})
        .sort({ order: 1, id: 1 })
        .toArray();
    return NextResponse.json({
        projects: docs.map((d) => {
            const { _id, ...rest } = d;
            void _id;
            return rest;
        }),
    });
}

export async function POST(req: NextRequest) {
    const auth = await requireAdminApi(req);
    if (!auth.ok) return auth.response;

    try {
        const raw = (await req.json()) as Record<string, unknown>;
        const db = await getDb();
        const maxDoc = await db
            .collection(COLLECTIONS.projects)
            .find({})
            .sort({ id: -1 })
            .limit(1)
            .toArray();
        const nextId = typeof raw.id === "number" && raw.id > 0 ? raw.id : ((maxDoc[0]?.id as number) || 0) + 1;
        const count = await db.collection(COLLECTIONS.projects).countDocuments({});

        const parsed = projectSchema.safeParse({ ...raw, id: nextId, order: count });
        if (!parsed.success) {
            return NextResponse.json(
                { error: "Invalid project payload", issues: parsed.error.issues },
                { status: 400 }
            );
        }

        await db.collection(COLLECTIONS.projects).updateOne(
            { id: parsed.data.id },
            { $set: { ...parsed.data, updatedAt: new Date() } },
            { upsert: true }
        );
        revalidatePortfolio();
        const { ip, ua } = getClientMeta(req);
        await logAuditEvent("CREATE_PROJECT", `Saved project: ${parsed.data.title}`, ip, ua);
        return NextResponse.json({ ok: true, project: parsed.data });
    } catch (err) {
        console.error("[admin/projects POST]", err);
        return NextResponse.json({ error: "Failed to save project." }, { status: 500 });
    }
}

export async function PUT(req: NextRequest) {
    const auth = await requireAdminApi(req);
    if (!auth.ok) return auth.response;

    try {
        const raw = (await req.json()) as { projects?: unknown[] };
        if (!Array.isArray(raw.projects)) {
            return NextResponse.json({ error: "Expected projects array" }, { status: 400 });
        }

        const validated = [];
        for (let i = 0; i < raw.projects.length; i++) {
            const p = projectSchema.safeParse({
                ...(raw.projects[i] as Record<string, unknown>),
                order: i,
            });
            if (!p.success) {
                return NextResponse.json(
                    { error: `Invalid project at index ${i}`, issues: p.error.issues },
                    { status: 400 }
                );
            }
            validated.push(p.data);
        }

        const db = await getDb();
        await db.collection(COLLECTIONS.projects).deleteMany({});
        if (validated.length > 0) {
            await db
                .collection(COLLECTIONS.projects)
                .insertMany(validated.map((v, idx) => ({ ...v, order: idx, updatedAt: new Date() })));
        }

        revalidatePortfolio();
        const { ip, ua } = getClientMeta(req);
        await logAuditEvent("SYNC_PROJECTS", `Saved ${validated.length} projects`, ip, ua);
        return NextResponse.json({ ok: true, projects: validated });
    } catch (err) {
        console.error("[admin/projects PUT]", err);
        return NextResponse.json({ error: "Failed to update projects." }, { status: 500 });
    }
}

export async function DELETE(req: NextRequest) {
    const auth = await requireAdminApi(req);
    if (!auth.ok) return auth.response;

    const idNum = Number(req.nextUrl.searchParams.get("id"));
    if (!Number.isInteger(idNum) || idNum <= 0) {
        return NextResponse.json({ error: "Valid project id required" }, { status: 400 });
    }
    const db = await getDb();
    await db.collection(COLLECTIONS.projects).deleteOne({ id: idNum });
    revalidatePortfolio();
    const { ip, ua } = getClientMeta(req);
    await logAuditEvent("DELETE_PROJECT", `Deleted project #${idNum}`, ip, ua, "warn");
    return NextResponse.json({ ok: true });
}
