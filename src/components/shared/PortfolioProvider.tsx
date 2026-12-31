"use client";

import React, { createContext, useContext, useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { siteConfig as staticSiteConfig, SiteConfig } from "@/data/siteConfig";
import { aboutData as staticAboutData } from "@/data/about";
import { projects as staticProjects } from "@/data/projects";
import { skills as staticSkills } from "@/data/skills";
import { certificates as staticCertificates } from "@/data/certificates";
import { contactLinks as staticContacts } from "@/data/contact";
import { AboutData } from "@/types/about.types";
import { Project } from "@/types/project.types";
import { Skill } from "@/types/skill.types";
import { Certificate } from "@/types/certificate.types";
import { ContactLink } from "@/types/contact.types";
import { subscribePortfolioUpdates } from "@/lib/live-sync";

export interface PublicPortfolioData {
    siteConfig: SiteConfig;
    aboutData: AboutData;
    projects: Project[];
    skills: Skill[];
    certificates: Certificate[];
    contactLinks: ContactLink[];
}

const DEFAULT_VALUE: PublicPortfolioData = {
    siteConfig: staticSiteConfig,
    aboutData: staticAboutData,
    projects: staticProjects,
    skills: staticSkills,
    certificates: staticCertificates,
    contactLinks: staticContacts,
};

const PortfolioContext = createContext<PublicPortfolioData>(DEFAULT_VALUE);

export function PortfolioProvider({
    value,
    version = "0",
    children,
}: {
    value: PublicPortfolioData;
    version?: string;
    children: React.ReactNode;
}) {
    const pathname = usePathname();
    const router = useRouter();
    const versionRef = useRef(version);
    const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const checkingRef = useRef(false);
    const lastCheckAtRef = useRef(0);

    useEffect(() => {
        versionRef.current = version;
    }, [version]);

    useEffect(() => {
        // Only run live sync on the public portfolio route — never inside Studio CMS.
        if (pathname !== "/") return;

        const scheduleRefresh = () => {
            if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
            refreshTimerRef.current = setTimeout(() => {
                refreshTimerRef.current = null;
                router.refresh();
            }, 80);
        };

        const checkRemoteVersion = async (force = false) => {
            if (document.visibilityState !== "visible" || checkingRef.current) return;
            const now = Date.now();
            if (!force && now - lastCheckAtRef.current < 1500) return;
            lastCheckAtRef.current = now;
            checkingRef.current = true;
            try {
                const res = await fetch("/api/portfolio/version", {
                    cache: "no-store",
                });
                if (!res.ok) return;
                const data = (await res.json()) as { v?: string };
                if (data.v && data.v !== versionRef.current) {
                    versionRef.current = data.v;
                    scheduleRefresh();
                }
            } catch {
                // ignore offline/transient network hiccups
            } finally {
                checkingRef.current = false;
            }
        };

        // 1. Instant same-browser sync via BroadcastChannel / localStorage (<50ms)
        const unsub = subscribePortfolioUpdates(() => {
            scheduleRefresh();
        });

        // 2. Instant forced check whenever user switches back to this tab/window
        const onVisibleOrFocus = () => {
            if (document.visibilityState === "visible") {
                void checkRemoteVersion(true);
            }
        };
        document.addEventListener("visibilitychange", onVisibleOrFocus);
        window.addEventListener("focus", onVisibleOrFocus);

        // 3. Lightweight cross-device / different-browser check every 3s while visible (zero MongoDB load!)
        const interval = window.setInterval(() => {
            void checkRemoteVersion();
        }, 3000);

        return () => {
            unsub();
            document.removeEventListener("visibilitychange", onVisibleOrFocus);
            window.removeEventListener("focus", onVisibleOrFocus);
            window.clearInterval(interval);
            if (refreshTimerRef.current) {
                clearTimeout(refreshTimerRef.current);
                refreshTimerRef.current = null;
            }
        };
    }, [pathname, router]);

    return (
        <PortfolioContext.Provider value={value}>
            {children}
        </PortfolioContext.Provider>
    );
}

export function usePortfolio(): PublicPortfolioData {
    return useContext(PortfolioContext);
}
