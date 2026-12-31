import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { runSkillMagic } from "@/lib/ai";
import { resolveBrandIcon } from "@/lib/icon-fetcher";

export async function POST(req: NextRequest) {
    const auth = await requireAdminApi(req);
    if (!auth.ok) return auth.response;

    try {
        const body = (await req.json()) as {
            prompt?: string;
            lookupName?: string;
            categoryHint?: string;
        };

        // Single-icon lookup mode (used by Custom Skill "Auto-Fetch Icon" button)
        if (typeof body.lookupName === "string" && body.lookupName.trim()) {
            const resolved = await resolveBrandIcon(body.lookupName.trim());
            return NextResponse.json({ ok: true, icon: resolved });
        }

        const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
        if (!prompt) {
            return NextResponse.json({ error: "Enter skill name(s) or a prompt." }, { status: 400 });
        }

        const result = await runSkillMagic(prompt, body.categoryHint);
        return NextResponse.json({ ok: true, ...result });
    } catch (err) {
        console.error("[ai/skill-magic]", err);
        return NextResponse.json({ error: "AI skill generator failed." }, { status: 500 });
    }
}
