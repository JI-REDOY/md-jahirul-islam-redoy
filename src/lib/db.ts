import { MongoClient, Db } from "mongodb";

declare global {
    var __portfolioMongoClientPromise: Promise<MongoClient> | undefined;
}

export function isDbConfigured(): boolean {
    return Boolean(process.env.MONGODB_URI && process.env.MONGODB_URI.trim().length > 0);
}

function getClientPromise(): Promise<MongoClient> {
    if (!globalThis.__portfolioMongoClientPromise) {
        const uri = process.env.MONGODB_URI;
        if (!uri) {
            throw new Error("MONGODB_URI is not configured.");
        }
        const client = new MongoClient(uri, {
            maxPoolSize: 8,
            serverSelectionTimeoutMS: 8000,
            connectTimeoutMS: 8000,
        });
        globalThis.__portfolioMongoClientPromise = client.connect().catch((err) => {
            globalThis.__portfolioMongoClientPromise = undefined;
            throw err;
        });
    }
    return globalThis.__portfolioMongoClientPromise;
}

export async function getDb(): Promise<Db> {
    const client = await getClientPromise();
    const dbName = process.env.MONGODB_DB?.trim() || "portfolio";
    return client.db(dbName);
}

export const COLLECTIONS = {
    siteConfig: "site_config",
    about: "about_data",
    projects: "projects",
    skills: "skills",
    certificates: "certificates",
    contacts: "contacts",
    sessions: "admin_sessions",
    otps: "admin_otps",
    rateLimits: "admin_rate_limits",
    auditLogs: "admin_audit_logs",
    media: "media_assets",
    chatThreads: "live_chat_threads",
    chatMessages: "live_chat_messages",
} as const;
