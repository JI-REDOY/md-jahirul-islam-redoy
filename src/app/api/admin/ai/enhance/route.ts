import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { runSectionEnhance, EnhanceTarget } from "@/lib/ai";

const VALID_TARGETS = new Set<EnhanceTarget>([
    "brand",
    "bio",
    "experience",
    "education",
    "project_details",
    "project_story",
    "contacts",
]);

export async function POST(req: NextRequest) {
    const auth = await requireAdminApi(req);
    if (!auth.ok) return auth.response;

    try {
        const body = (await req.json()) as {
            target?: string;
            instruction?: string;
            context?: Record<string, unknown>;
        };
        const target = body.target as EnhanceTarget;
        const instruction = typeof body.instruction === "string" ? body.instruction.trim() : "";
        if (!VALID_TARGETS.has(target) || !instruction) {
            return NextResponse.json(
                { error: "Valid target and instruction required." },
                { status: 400 }
            );
        }

        const result = await runSectionEnhance(target, instruction, body.context || {});
        return NextResponse.json({ ok: true, ...result });
    } catch (err) {
        console.error("[ai/enhance]", err);
        return NextResponse.json({ error: "AI enhance failed." }, { status: 500 });
    }
}
