"use client";

import React from "react";
import StudioBackdrop from "./StudioBackdrop";
import IntroLoader from "./IntroLoader";
import CustomCursor from "./CustomCursor";
import ScrollFlow from "./ScrollFlow";
import Navbar from "./Navbar";
import Footer from "./Footer";
import LiveChatDrawer from "./LiveChatDrawer";
import PublicNimoWidget from "./PublicNimoWidget";

/**
 * Unconditionally renders the full public portfolio chrome (IntroLoader, Navbar,
 * Footer, LiveChat, Nimo) directly in SSR HTML — no usePathname() guard that could
 * drop IntroLoader & Navbar during Next.js SSR/prerender and flash bare Hero!
 */
export default function PublicChromeShell({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <>
            <StudioBackdrop />
            <IntroLoader />
            <CustomCursor />
            <ScrollFlow />
            <Navbar />
            <main className="flex-1 pt-[80px] sm:pt-[82px] lg:pt-[86px]">
                {children}
            </main>
            <Footer />
            <LiveChatDrawer />
            <PublicNimoWidget />
        </>
    );
}
