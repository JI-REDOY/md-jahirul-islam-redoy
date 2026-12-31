import { NextRequest, NextResponse } from "next/server";
import { getClientMeta, logAuditEvent, requireAdminApi } from "@/lib/auth";
import { generateProjectFromGithubOrReadme } from "@/lib/ai";

export async function POST(req: NextRequest) {
    const auth = await requireAdminApi(req);
    if (!auth.ok) return auth.response;

    try {
        const body = (await req.json()) as { githubUrl?: string; readmeText?: string };
        if (!body.githubUrl?.trim() && !body.readmeText?.trim()) {
            return NextResponse.json(
                { error: "Provide a GitHub repo URL or paste README markdown." },
                { status: 400 }
            );
        }

        const draft = await generateProjectFromGithubOrReadme({
            githubUrl: body.githubUrl,
            readmeText: body.readmeText,
        });

        const { ip, ua } = getClientMeta(req);
        await logAuditEvent(
            "AI_IMPORT_README",
            `Imported draft: ${draft.title} (ai=${draft.usedAi})`,
            ip,
            ua
        );

        return NextResponse.json({ ok: true, draft });
    } catch (err) {
        console.error("[ai/import-readme]", err);
        return NextResponse.json({ error: "README import failed." }, { status: 500 });
    }
}
