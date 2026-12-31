import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getActiveAdminSession, isValidAdminSlug } from "@/lib/auth";
import AdminStudioClient from "@/components/admin/AdminStudioClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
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
};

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

    const session = await getActiveAdminSession();

    return (
        <AdminStudioClient
            slug={adminSlug}
            initialAuthenticated={Boolean(session)}
        />
    );
}
