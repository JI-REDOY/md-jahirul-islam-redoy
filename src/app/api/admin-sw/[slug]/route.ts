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

    const targetUrl = JSON.stringify(`/${slug}`);
    const swCode = `
self.addEventListener("install", () => {
    self.skipWaiting();
});

self.addEventListener("activate", (event) => {
    event.waitUntil(self.clients.claim());
});

// Network-only pass-through: enables installable standalone Admin PWA without caching private CMS data.
self.addEventListener("fetch", () => {});

self.addEventListener("notificationclick", (event) => {
    event.notification.close();
    event.waitUntil(
        self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
            for (const client of clients) {
                if (client.url.includes(${targetUrl}) && "focus" in client) {
                    return client.focus();
                }
            }
            if (self.clients.openWindow) {
                return self.clients.openWindow(${targetUrl});
            }
        })
    );
});
`.trim();

    return new NextResponse(swCode, {
        status: 200,
        headers: {
            "Content-Type": "application/javascript; charset=utf-8",
            "Service-Worker-Allowed": `/${slug}`,
            "Cache-Control": "no-store",
            "X-Robots-Tag": "noindex, nofollow",
        },
    });
}
