"use client";

import React from "react";
import { usePathname } from "next/navigation";
import StudioBackdrop from "./StudioBackdrop";
import IntroLoader from "./IntroLoader";
import CustomCursor from "./CustomCursor";
import ScrollFlow from "./ScrollFlow";
import Navbar from "./Navbar";
import Footer from "./Footer";

export default function PublicChromeShell({
    children,
}: {
    children: React.ReactNode;
}) {
    const pathname = usePathname();
    const isPublicPortfolio = pathname === "/";

    if (!isPublicPortfolio) {
        return <div className="min-h-screen w-full">{children}</div>;
    }

    return (
        <>
            <StudioBackdrop />
            <IntroLoader />
            <CustomCursor />
            <ScrollFlow />
            <Navbar />
            <main className="flex-1 pt-[112px] sm:pt-[122px] lg:pt-[138px]">
                {children}
            </main>
            <Footer />
        </>
    );
}
