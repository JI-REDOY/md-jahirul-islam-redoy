import crypto from "crypto";
import { unstable_cache } from "next/cache";
import { COLLECTIONS, getDb, isDbConfigured } from "./db";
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

export const PORTFOLIO_CACHE_TAG = "portfolio";

export interface PortfolioBundle {
    siteConfig: SiteConfig;
    aboutData: AboutData;
    projects: Project[];
    skills: Skill[];
    certificates: Certificate[];
    contactLinks: ContactLink[];
    source: "db" | "static";
    version?: string;
}

function getStaticBundle(): PortfolioBundle {
    return {
        siteConfig: staticSiteConfig,
        aboutData: staticAboutData,
        projects: staticProjects,
        skills: staticSkills,
        certificates: staticCertificates,
        contactLinks: staticContacts,
        source: "static",
    };
}

function stripId<T extends Record<string, unknown>>(doc: T): Omit<T, "_id"> {
    const { _id, ...rest } = doc;
    void _id;
    return rest;
}

export async function getPortfolioBundleLive(): Promise<PortfolioBundle> {
    if (!isDbConfigured()) return getStaticBundle();

    try {
        const db = await getDb();
        const [siteDoc, aboutDoc, projDocs, skillDocs, certDocs, contactDocs] =
            await Promise.all([
                db.collection(COLLECTIONS.siteConfig).findOne({ _key: "main" }),
                db.collection(COLLECTIONS.about).findOne({ _key: "main" }),
                db
                    .collection(COLLECTIONS.projects)
                    .find({})
                    .sort({ order: 1, id: 1 })
                    .toArray(),
                db
                    .collection(COLLECTIONS.skills)
                    .find({})
                    .sort({ order: 1, name: 1 })
                    .toArray(),
                db
                    .collection(COLLECTIONS.certificates)
                    .find({})
                    .sort({ order: 1, id: 1 })
                    .toArray(),
                db
                    .collection(COLLECTIONS.contacts)
                    .find({})
                    .sort({ order: 1, id: 1 })
                    .toArray(),
            ]);

        const hasAny =
            Boolean(siteDoc) ||
            Boolean(aboutDoc) ||
            projDocs.length > 0 ||
            skillDocs.length > 0 ||
            certDocs.length > 0 ||
            contactDocs.length > 0;

        if (!hasAny) return getStaticBundle();

        const siteConfig: SiteConfig = siteDoc
            ? ({
                  ...staticSiteConfig,
                  ...stripId(siteDoc as Record<string, unknown>),
                  brand: {
                      ...staticSiteConfig.brand,
                      ...((siteDoc as Record<string, unknown>).brand as Record<string, unknown> | undefined),
                  },
                  profile: {
                      ...staticSiteConfig.profile,
                      ...((siteDoc as Record<string, unknown>).profile as Record<string, unknown> | undefined),
                  },
                  themeDefaults: {
                      ...staticSiteConfig.themeDefaults,
                      ...((siteDoc as Record<string, unknown>).themeDefaults as Record<string, unknown> | undefined),
                  },
                  sections: {
                      ...staticSiteConfig.sections,
                      ...((siteDoc as Record<string, unknown>).sections as Record<string, unknown> | undefined),
                  },
                  idCard: {
                      ...staticSiteConfig.idCard,
                      ...((siteDoc as Record<string, unknown>).idCard as Record<string, unknown> | undefined),
                  },
                  seo: {
                      ...staticSiteConfig.seo,
                      ...((siteDoc as Record<string, unknown>).seo as Record<string, unknown> | undefined),
                  },
              } as SiteConfig)
            : staticSiteConfig;

        const aboutData: AboutData = aboutDoc
            ? ({
                  ...staticAboutData,
                  ...stripId(aboutDoc as Record<string, unknown>),
              } as AboutData)
            : staticAboutData;

        const projects: Project[] =
            projDocs.length > 0
                ? projDocs.map((d) => {
                      const clean = stripId(d as Record<string, unknown>);
                      delete (clean as Record<string, unknown>).order;
                      return clean as unknown as Project;
                  })
                : staticProjects;

        const skills: Skill[] =
            skillDocs.length > 0
                ? skillDocs.map((d) => {
                      const clean = stripId(d as Record<string, unknown>);
                      delete (clean as Record<string, unknown>).order;
                      return clean as unknown as Skill;
                  })
                : staticSkills;

        const certificates: Certificate[] =
            certDocs.length > 0
                ? certDocs.map((d) => {
                      const clean = stripId(d as Record<string, unknown>);
                      delete (clean as Record<string, unknown>).order;
                      return clean as unknown as Certificate;
                  })
                : staticCertificates;

        const contactLinks: ContactLink[] =
            contactDocs.length > 0
                ? contactDocs.map((d) => {
                      const clean = stripId(d as Record<string, unknown>);
                      delete (clean as Record<string, unknown>).order;
                      return clean as unknown as ContactLink;
                  })
                : staticContacts;

        return {
            siteConfig,
            aboutData,
            projects,
            skills,
            certificates,
            contactLinks,
            source: "db",
        };
    } catch (err) {
        console.error("[portfolio-data] Falling back to static data:", err);
        return getStaticBundle();
    }
}

function computeBundleVersion(bundle: Omit<PortfolioBundle, "version">): string {
    return crypto
        .createHash("sha1")
        .update(
            JSON.stringify({
                siteConfig: bundle.siteConfig,
                aboutData: bundle.aboutData,
                projects: bundle.projects,
                skills: bundle.skills,
                certificates: bundle.certificates,
                contactLinks: bundle.contactLinks,
            })
        )
        .digest("hex")
        .slice(0, 12);
}

/**
 * Cached loader for public routes (`/` & `layout.tsx`).
 * Public visitors never block on Atlas roundtrips; Admin mutations call
 * `revalidateTag(PORTFOLIO_CACHE_TAG, { expire: 0 })` + `revalidatePath("/")` immediately,
 * so the next read populates fresh data with a deterministic SHA-1 content hash (zero false refreshes!).
 */
export const getPortfolioBundleCached = unstable_cache(
    async (): Promise<PortfolioBundle> => {
        const bundle = await getPortfolioBundleLive();
        return { ...bundle, version: computeBundleVersion(bundle) };
    },
    ["portfolio-bundle-v5"],
    {
        tags: [PORTFOLIO_CACHE_TAG],
        revalidate: 3600,
    }
);
