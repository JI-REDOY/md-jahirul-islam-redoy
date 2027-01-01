import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getActiveAdminSession, isValidAdminSlug } from "@/lib/auth";
import AdminStudioClient from "@/components/admin/AdminStudioClient";

export const dynamic = "force-dynamic";

export async function generateMetadata({
    params,
}: {
    params: Promise<{ adminSlug: string }>;
}): Promise<Metadata> {
    const { adminSlug } = await params;
    const valid = isValidAdminSlug(adminSlug);
    return {
        title: "Studio",
        robots: {
            index: false,
            follow: false,
            nocache: true,
            googleBot: {
                index: false,
                follow: false,
                noimageindex: true,
            },
        },
        ...(valid
            ? {
                  manifest: `/api/admin-manifest/${adminSlug}`,
                  icons: {
                      icon: [
                          { url: "/nimo-pwa-192.png", sizes: "192x192", type: "image/png" },
                          { url: "/nimo-pwa-512.png", sizes: "512x512", type: "image/png" },
                      ],
                      apple: "/nimo-pwa-apple-180.png",
                  },
                  appleWebApp: {
                      capable: true,
                      title: "JIR Studio",
                      statusBarStyle: "black-translucent",
                  },
              }
            : {}),
    };
}

export default async function SecretAdminPage({
    params,
}: {
    params: Promise<{ adminSlug: string }>;
}) {
    const { adminSlug } = await params;

    // Return a real 404 for ANY wrong path (including /admin, /login, etc.)
    if (!isValidAdminSlug(adminSlug)) {
        notFound();
    }

    const session = await getActiveAdminSession(undefined, { cancelPendingLogout: true });

    return (
        <AdminStudioClient
            slug={adminSlug}
            initialAuthenticated={Boolean(session)}
        />
    );
}
