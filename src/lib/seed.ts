import { COLLECTIONS, getDb } from "./db";
import { siteConfig } from "@/data/siteConfig";
import { aboutData } from "@/data/about";
import { projects } from "@/data/projects";
import { skills } from "@/data/skills";
import { certificates } from "@/data/certificates";
import { contactLinks } from "@/data/contact";

export interface SeedResult {
    seeded: boolean;
    counts: {
        siteConfig: number;
        about: number;
        projects: number;
        skills: number;
        certificates: number;
        contacts: number;
    };
}

export async function seedPortfolioDatabase(force = false): Promise<SeedResult> {
    const db = await getDb();

    const [siteExists, aboutExists, projCount, skillCount, certCount, contactCount] =
        await Promise.all([
            db.collection(COLLECTIONS.siteConfig).countDocuments({ _key: "main" }),
            db.collection(COLLECTIONS.about).countDocuments({ _key: "main" }),
            db.collection(COLLECTIONS.projects).countDocuments({}),
            db.collection(COLLECTIONS.skills).countDocuments({}),
            db.collection(COLLECTIONS.certificates).countDocuments({}),
            db.collection(COLLECTIONS.contacts).countDocuments({}),
        ]);

    let siteSeeded = 0;
    let aboutSeeded = 0;
    let projSeeded = 0;
    let skillSeeded = 0;
    let certSeeded = 0;
    let contactSeeded = 0;

    if (force || siteExists === 0) {
        await db.collection(COLLECTIONS.siteConfig).updateOne(
            { _key: "main" },
            { $set: { _key: "main", ...siteConfig, updatedAt: new Date() } },
            { upsert: true }
        );
        siteSeeded = 1;
    }

    if (force || aboutExists === 0) {
        await db.collection(COLLECTIONS.about).updateOne(
            { _key: "main" },
            { $set: { _key: "main", ...aboutData, updatedAt: new Date() } },
            { upsert: true }
        );
        aboutSeeded = 1;
    }

    if (force || projCount === 0) {
        if (force) await db.collection(COLLECTIONS.projects).deleteMany({});
        await db.collection(COLLECTIONS.projects).insertMany(
            projects.map((p, idx) => ({ ...p, order: idx, updatedAt: new Date() }))
        );
        projSeeded = projects.length;
    }

    if (force || skillCount === 0) {
        if (force) await db.collection(COLLECTIONS.skills).deleteMany({});
        await db.collection(COLLECTIONS.skills).insertMany(
            skills.map((s, idx) => ({ ...s, order: idx, updatedAt: new Date() }))
        );
        skillSeeded = skills.length;
    }

    if (force || certCount === 0) {
        if (force) await db.collection(COLLECTIONS.certificates).deleteMany({});
        await db.collection(COLLECTIONS.certificates).insertMany(
            certificates.map((c, idx) => ({ ...c, order: idx, updatedAt: new Date() }))
        );
        certSeeded = certificates.length;
    }

    if (force || contactCount === 0) {
        if (force) await db.collection(COLLECTIONS.contacts).deleteMany({});
        await db.collection(COLLECTIONS.contacts).insertMany(
            contactLinks.map((c, idx) => ({ ...c, order: idx, updatedAt: new Date() }))
        );
        contactSeeded = contactLinks.length;
    }

    // Create useful TTL / unique indexes (idempotent)
    await Promise.all([
        db
            .collection(COLLECTIONS.sessions)
            .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
        db
            .collection(COLLECTIONS.otps)
            .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
        db
            .collection(COLLECTIONS.rateLimits)
            .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
        db
            .collection(COLLECTIONS.auditLogs)
            .createIndex({ createdAt: -1 }),
    ]).catch(() => {});

    return {
        seeded:
            siteSeeded + aboutSeeded + projSeeded + skillSeeded + certSeeded + contactSeeded > 0,
        counts: {
            siteConfig: siteSeeded,
            about: aboutSeeded,
            projects: projSeeded,
            skills: skillSeeded,
            certificates: certSeeded,
            contacts: contactSeeded,
        },
    };
}
