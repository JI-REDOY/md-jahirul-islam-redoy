import { NextRequest, NextResponse } from "next/server";
import { isValidAdminSlug } from "@/lib/auth";

export async function GET(
    _req: NextRequest,
    ctx: { params: Promise<{ slug: string }> }
) {
    const { slug } = await ctx.params;
    if (!isValidAdminSlug(slug)) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const manifest = {
        name: "JI Redoy Studio CMS",
        short_name: "JIR Studio",
        description: "Private admin studio & live visitor chat inbox for MD Jahirul Islam Redoy.",
        start_url: `/${slug}`,
        scope: `/${slug}`,
        display: "standalone",
        orientation: "portrait-primary",
        background_color: "#090d0a",
        theme_color: "#090d0a",
        icons: [
            {
                src: "/nimo-pwa-192.png",
                sizes: "192x192",
                type: "image/png",
                purpose: "any maskable",
            },
            {
                src: "/nimo-pwa-512.png",
                sizes: "512x512",
                type: "image/png",
                purpose: "any maskable",
            },
        ],
    };

    return new NextResponse(JSON.stringify(manifest), {
        status: 200,
        headers: {
            "Content-Type": "application/manifest+json; charset=utf-8",
            "Cache-Control": "no-store",
            "X-Robots-Tag": "noindex, nofollow",
        },
    });
}
