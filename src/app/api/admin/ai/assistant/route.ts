import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import {
    AssistantImageInput,
    ChatTurnInput,
    generateProjectFromGithubOrReadme,
    runPortfolioAssistant,
} from "@/lib/ai";
import { getPortfolioBundleLive } from "@/lib/portfolio-data";

const ALLOWED_IMAGE_MIMES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_BASE64_CHARS = 6_000_000; // ~4.5MB image binary

export async function POST(req: NextRequest) {
    const auth = await requireAdminApi(req);
    if (!auth.ok) return auth.response;

    try {
        const body = (await req.json()) as {
            message?: string;
            history?: unknown[];
            image?: {
                base64?: string;
                mimeType?: string;
                name?: string;
            } | null;
        };
        const rawImage = body.image;
        let imageInput: AssistantImageInput | null = null;
        if (rawImage && typeof rawImage === "object") {
            const mime = String(rawImage.mimeType || "").trim().toLowerCase();
            const b64 = String(rawImage.base64 || "").trim();
            if (!ALLOWED_IMAGE_MIMES.has(mime) || !b64 || b64.length > MAX_BASE64_CHARS) {
                return NextResponse.json(
                    { error: "Invalid image. Allowed: PNG, JPEG, or WebP up to 4MB." },
                    { status: 400 }
                );
            }
            imageInput = {
                base64: b64,
                mimeType: mime as AssistantImageInput["mimeType"],
                name: typeof rawImage.name === "string" ? rawImage.name.slice(0, 80) : undefined,
            };
        }

        const msg =
            typeof body.message === "string"
                ? body.message.trim()
                : imageInput
                  ? "Analyze this image carefully."
                  : "";
        if (!msg) {
            return NextResponse.json({ error: "Message or image required." }, { status: 400 });
        }

        // Fast-path: if the user pastes a GitHub repo URL in chat asking to add/import a project,
        // read the live repo + README + package.json directly and return a ready add_project card!
        const ghMatch = msg.match(/https?:\/\/(?:www\.)?github\.com\/[a-zA-Z0-9-._]+\/[a-zA-Z0-9-._]+/);
        const wantsProjectAdd = /(add|import|create|new|jog|add koro|যোগ|অ্যাড|নতুন|project|proejct|projecct|প্রজেক্ট|প্রোজেক্ট)/i.test(msg);
        if (ghMatch && wantsProjectAdd && !imageInput) {
            const imported = await generateProjectFromGithubOrReadme({
                githubUrl: ghMatch[0].replace(/[.,;!?)]+$/, ""),
            });
            return NextResponse.json({
                ok: true,
                usedAi: imported.usedAi,
                actionType: "add_project",
                reply: `GitHub repo (${imported.shortTitle}) read kore ready project card banano hoise! Nicher **"Add & save project"** button e click korlei live portfolio te save hoye jabe.`,
                draft: {
                    title: imported.title,
                    shortTitle: imported.shortTitle,
                    displayTitle: imported.displayTitle,
                    category: imported.category,
                    description: imported.description,
                    tech: imported.tech,
                    liveUrl: imported.liveUrl,
                    githubUrl: imported.githubUrl,
                    featured: true,
                    challenges: imported.challenges,
                    improvements: imported.improvements,
                },
            });
        }

        const history: ChatTurnInput[] = Array.isArray(body.history)
            ? body.history
                  .filter(
                      (h): h is ChatTurnInput =>
                          Boolean(h) &&
                          typeof h === "object" &&
                          ((h as ChatTurnInput).role === "user" ||
                              (h as ChatTurnInput).role === "assistant") &&
                          typeof (h as ChatTurnInput).text === "string"
                  )
                  .slice(-6)
            : [];

        const bundle = await getPortfolioBundleLive();
        const result = await runPortfolioAssistant(msg, bundle, history, imageInput);
        return NextResponse.json({ ok: true, ...result });
    } catch (err) {
        console.error("[ai/assistant]", err);
        return NextResponse.json({ error: "Assistant failed." }, { status: 500 });
    }
}
