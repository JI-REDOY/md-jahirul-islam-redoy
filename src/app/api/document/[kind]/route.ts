import { NextRequest, NextResponse } from "next/server";
import { getPortfolioBundleCached } from "@/lib/portfolio-data";

export async function GET(
    req: NextRequest,
    ctx: { params: Promise<{ kind: string }> }
) {
    const { kind } = await ctx.params;
    if (kind !== "resume" && kind !== "cv") {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const bundle = await getPortfolioBundleCached();
    const storedUrl =
        kind === "cv"
            ? bundle.aboutData.cvUrl || bundle.aboutData.resumeUrl
            : bundle.aboutData.resumeUrl;

    if (!storedUrl) {
        return NextResponse.json({ error: "Document not available." }, { status: 404 });
    }

    const filename =
        kind === "cv"
            ? "Jahirul_Islam_Redoy_CV.pdf"
            : "Jahirul_Islam_Redoy_Resume.pdf";

    // Local /public PDF: redirect cleanly to same-origin file
    if (storedUrl.startsWith("/")) {
        return NextResponse.redirect(new URL(storedUrl, req.nextUrl.origin));
    }

    // Remote HTTPS PDF (e.g., Cloudinary raw/upload): stream with exact Content-Disposition filename
    if (!storedUrl.startsWith("https://")) {
        return NextResponse.json({ error: "Invalid document URL." }, { status: 400 });
    }

    try {
        const upstream = await fetch(storedUrl, { cache: "no-store" });
        if (!upstream.ok || !upstream.body) {
            return NextResponse.redirect(storedUrl);
        }

        return new NextResponse(upstream.body, {
            status: 200,
            headers: {
                "Content-Type": "application/pdf",
                "Content-Disposition": `attachment; filename="${filename}"`,
                "Cache-Control": "public, max-age=300",
            },
        });
    } catch {
        return NextResponse.redirect(storedUrl);
    }
}
