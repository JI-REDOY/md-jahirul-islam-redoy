"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { SiteConfig } from "@/data/siteConfig";
import { AboutData } from "@/types/about.types";
import { Project } from "@/types/project.types";
import { Skill } from "@/types/skill.types";
import { Certificate } from "@/types/certificate.types";
import { ContactLink } from "@/types/contact.types";
import { iconPaths } from "@/components/shared/SkillIconSVG";
import ModeToggle from "@/components/shared/ModeToggle";
import { useTheme } from "@/context/ThemeContext";
import {
    DARK_THEME_SWATCHES,
    getSwatchBackground,
    LIGHT_THEME_SWATCHES,
    sanitizeDarkColor,
    sanitizeLightColor,
    sanitizeThemeDefaults,
} from "@/lib/theme-registry";
import AdminLoginGate from "./AdminLoginGate";
import AdminProjectsTab from "./AdminProjectsTab";
import AdminCertificatesTab from "./AdminCertificatesTab";
import AdminIdCardTab from "./AdminIdCardTab";
import AdminLiveChatTab from "./AdminLiveChatTab";
import AdminPager from "./AdminPager";
import AdminChatDock, { ChatImageAttachment, ChatMsg } from "./AdminChatDock";
import TiltCard3D from "./TiltCard3D";
import { broadcastPortfolioUpdate } from "@/lib/live-sync";
import { getDhakaYear } from "@/lib/date-utils";
import { removeImageBgClient } from "@/lib/bg-remove-client";

type TabId =
    | "overview"
    | "brand"
    | "projects"
    | "skills"
    | "certificates"
    | "idcard"
    | "about"
    | "contacts"
    | "livechat"
    | "assistant"
    | "security";

interface SystemStatus {
    dbConfigured: boolean;
    cloudinaryConfigured: boolean;
    geminiConfigured: boolean;
    telegramBotConfigured: boolean;
    telegramLinked: boolean;
    maskedChatId: string | null;
    sessionCount: number;
    auditCount: number;
    currentSessionShort: string;
}

interface BeforeInstallPromptEvent extends Event {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function playChatChime() {
    try {
        const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext?: typeof AudioContext })
                .webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const now = ctx.currentTime;
        const beep = (freq: number, start: number, dur: number) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, now + start);
            gain.gain.setValueAtTime(0.001, now + start);
            gain.gain.exponentialRampToValueAtTime(0.09, now + start + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + start);
            osc.stop(now + start + dur + 0.02);
        };
        beep(660, 0, 0.14);
        beep(880, 0.12, 0.18);
        setTimeout(() => void ctx.close().catch(() => {}), 500);
    } catch {
        // ignore audio policy restrictions
    }
}

interface AuditLogItem {
    id: string;
    action: string;
    detail: string;
    ip: string;
    ua: string;
    level: string;
    createdAt: string;
}

interface SessionItem {
    sessionId: string;
    shortId: string;
    ip: string;
    ua: string;
    createdAt: string;
    expiresAt: string;
    isCurrent: boolean;
}

const CHAT_STORAGE_KEY = "jiredoy-studio-chat-v1";
let skillRowSeq = 0;
function nextSkillRowId(): string {
    skillRowSeq += 1;
    return `sk-${skillRowSeq}`;
}

function nowStamp(): string {
    return new Date().toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
    });
}

function formatAuditTime(raw: string): { full: string; rel: string } {
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return { full: "Unknown time", rel: "" };
    const full = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Dhaka",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
    })
        .format(d)
        .replace(",", " ·");
    const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
    let rel = "just now";
    if (diffSec >= 86400) rel = `${Math.floor(diffSec / 86400)}d ago`;
    else if (diffSec >= 3600) rel = `${Math.floor(diffSec / 3600)}h ago`;
    else if (diffSec >= 60) rel = `${Math.floor(diffSec / 60)}m ago`;
    else if (diffSec >= 10) rel = `${diffSec}s ago`;
    return { full: `${full} BST`, rel };
}

function getAuditStyle(action: string, level: string): {
    color: string;
    bg: string;
    border: string;
    label: string;
} {
    const a = action.toUpperCase();
    if (a.includes("LOGIN_SUCCESS")) {
        return { color: "#34d399", bg: "rgba(16,185,129,0.14)", border: "rgba(52,211,153,0.4)", label: "Login" };
    }
    if (a.includes("OTP") || a.includes("TELEGRAM")) {
        return { color: "#38bdf8", bg: "rgba(56,189,248,0.14)", border: "rgba(56,189,248,0.4)", label: "2FA / OTP" };
    }
    if (a.includes("LOGOUT") || a.includes("REVOKE")) {
        return { color: "#fb923c", bg: "rgba(251,146,60,0.14)", border: "rgba(251,146,60,0.4)", label: "Session" };
    }
    if (level === "danger" || a.includes("FAIL") || a.includes("LOCK") || a.includes("BLOCK") || a.includes("DENY")) {
        return { color: "#fb7185", bg: "rgba(244,63,94,0.16)", border: "rgba(251,113,133,0.45)", label: "Alert" };
    }
    if (a.includes("DELETE")) {
        return { color: "#f87171", bg: "rgba(248,113,113,0.14)", border: "rgba(248,113,113,0.42)", label: "Delete" };
    }
    if (a.includes("UPLOAD_SIGNATURE") || a.includes("UPLOAD_MEDIA")) {
        return { color: "#e879f9", bg: "rgba(232,121,249,0.14)", border: "rgba(232,121,249,0.4)", label: "Media" };
    }
    if (a.includes("SITE")) {
        return { color: "#a78bfa", bg: "rgba(167,139,250,0.14)", border: "rgba(167,139,250,0.4)", label: "Site" };
    }
    if (a.includes("PROJECT")) {
        return { color: "#2dd4bf", bg: "rgba(45,212,191,0.14)", border: "rgba(45,212,191,0.4)", label: "Projects" };
    }
    if (a.includes("SKILL") || a.includes("CERT")) {
        return { color: "#60a5fa", bg: "rgba(96,165,250,0.14)", border: "rgba(96,165,250,0.4)", label: "Content" };
    }
    if (a.includes("ABOUT") || a.includes("CONTACT")) {
        return { color: "#f472b6", bg: "rgba(244,114,182,0.14)", border: "rgba(244,114,182,0.4)", label: "Profile" };
    }
    if (a.includes("SEED") || level === "warn") {
        return { color: "#facc15", bg: "rgba(250,204,21,0.13)", border: "rgba(250,204,21,0.4)", label: "System" };
    }
    return { color: "var(--accent)", bg: "var(--accent-soft)", border: "var(--accent)", label: "Event" };
}

function CloseIcon({ size = 15, strokeWidth = 2.4 }: { size?: number; strokeWidth?: number }) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
    );
}

function makeWelcomeMsg(): ChatMsg {
    return {
        id: "welcome-1",
        role: "assistant",
        timestamp: nowStamp(),
        actionType: "none",
        text: "Good day, Sir. I'm Nimo, your Admin Panel AI Assistant. Tell me what you'd like to do — update projects, skills, bio, themes, certificates, or inspect screenshots — and I'll handle it right away.",
    };
}

const NAV_ITEMS: {
    id: TabId;
    label: string;
    subtitle: string;
    icon: React.ReactNode;
}[] = [
    {
        id: "overview",
        label: "Overview",
        subtitle: "System snapshot & quick controls",
        icon: (
            <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <rect width="7" height="9" x="3" y="3" rx="1.5" />
                <rect width="7" height="5" x="14" y="3" rx="1.5" />
                <rect width="7" height="9" x="14" y="12" rx="1.5" />
                <rect width="7" height="5" x="3" y="16" rx="1.5" />
            </svg>
        ),
    },
    {
        id: "brand",
        label: "Brand & Media",
        subtitle: "Identity copy, logos & portraits",
        icon: (
            <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <rect width="18" height="18" x="3" y="3" rx="2.5" />
                <circle cx="9" cy="9" r="2" />
                <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
            </svg>
        ),
    },
    {
        id: "projects",
        label: "Projects",
        subtitle: "3D device showcase & AI importer",
        icon: (
            <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <rect width="20" height="14" x="2" y="3" rx="2" />
                <line x1="8" y1="21" x2="16" y2="21" />
                <line x1="12" y1="17" x2="12" y2="21" />
            </svg>
        ),
    },
    {
        id: "skills",
        label: "Skills",
        subtitle: "Globe & matrix technologies",
        icon: (
            <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
                <path d="M2 12h20" />
            </svg>
        ),
    },
    {
        id: "certificates",
        label: "Certificates",
        subtitle: "Verified archive & AI scanner",
        icon: (
            <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="8" r="6" />
                <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />
            </svg>
        ),
    },
    {
        id: "idcard",
        label: "ID Card",
        subtitle: "CGPA, signature auto-clean & QR",
        icon: (
            <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <rect width="20" height="14" x="2" y="5" rx="2" />
                <line x1="2" y1="10" x2="22" y2="10" />
            </svg>
        ),
    },
    {
        id: "about",
        label: "About & CV",
        subtitle: "Bio, resume PDF, education & work",
        icon: (
            <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="16" y1="13" x2="8" y2="13" />
                <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
        ),
    },
    {
        id: "contacts",
        label: "Contacts",
        subtitle: "Social links & direct channels",
        icon: (
            <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
            </svg>
        ),
    },
    {
        id: "livechat",
        label: "Live Chat",
        subtitle: "Real-time visitor & recruiter inbox",
        icon: (
            <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
        ),
    },
    {
        id: "security",
        label: "Security & TG",
        subtitle: "Telegram 2FA, sessions & audit log",
        icon: (
            <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
        ),
    },
    {
        id: "assistant",
        label: "Nimo AI",
        subtitle: "Voice, image vision & portfolio assistant",
        icon: (
            <svg width={18} height={18} viewBox="0 0 24 24" fill="currentColor">
                <path d={iconPaths.googlegemini} />
            </svg>
        ),
    },
];

const DARK_SWATCHES = DARK_THEME_SWATCHES;
const LIGHT_SWATCHES = LIGHT_THEME_SWATCHES;

const ICON_OPTIONS = Object.keys(iconPaths);

const SKILL_PRESETS: Skill[] = [
    { name: "Gemini", icon: "googlegemini", category: "AI", level: 90, color: "#4E82EE" },
    { name: "ChatGPT", icon: "openai", category: "AI", level: 88, color: "#10A37F" },
    { name: "Claude", icon: "anthropic", category: "AI", level: 86, color: "#D97757" },
    { name: "Copilot", icon: "githubcopilot", category: "AI", level: 84, color: "#FFFFFF" },
    { name: "Cursor", icon: "monogram", category: "AI", level: 85, color: "#60A5FA" },
    { name: "v0", icon: "vercel", category: "AI", level: 82, color: "#FFFFFF" },
    { name: "Perplexity", icon: "monogram", category: "AI", level: 80, color: "#20B2AA" },
    { name: "n8n", icon: "monogram", category: "AI", level: 74, color: "#EA4B71" },
    { name: "PostgreSQL", icon: "monogram", category: "Backend", level: 72, color: "#4169E1" },
    { name: "Prisma", icon: "monogram", category: "Backend", level: 74, color: "#5A67D8" },
    { name: "Supabase", icon: "monogram", category: "Backend", level: 76, color: "#3ECF8E" },
    { name: "Firebase", icon: "monogram", category: "Backend", level: 78, color: "#FFCA28" },
    { name: "Redis", icon: "monogram", category: "Backend", level: 68, color: "#DC382D" },
    { name: "GraphQL", icon: "monogram", category: "Backend", level: 68, color: "#E10098" },
    { name: "Python", icon: "monogram", category: "Backend", level: 72, color: "#3776AB" },
    { name: "Docker", icon: "monogram", category: "Tools", level: 70, color: "#2496ED" },
    { name: "Figma", icon: "monogram", category: "Tools", level: 80, color: "#F24E1E" },
    { name: "Postman", icon: "monogram", category: "Tools", level: 82, color: "#FF6C37" },
    { name: "AWS", icon: "monogram", category: "Tools", level: 66, color: "#FF9900" },
    { name: "Linux", icon: "monogram", category: "Tools", level: 75, color: "#FCC624" },
    { name: "Redux", icon: "react", category: "Frontend", level: 76, color: "#764ABC" },
    { name: "Framer Motion", icon: "monogram", category: "Frontend", level: 82, color: "#E83E8C" },
    { name: "Stripe", icon: "monogram", category: "Backend", level: 72, color: "#635BFF" },
    { name: "Cloudflare", icon: "monogram", category: "Tools", level: 70, color: "#F38020" },
];

export default function AdminStudioClient({
    slug,
    initialAuthenticated,
}: {
    slug: string;
    initialAuthenticated: boolean;
}) {
    const { mode, color, setColor, toggleMode, previewTheme, syncDefaults } = useTheme();
    const isLight = mode === "light";

    const [authed, setAuthed] = useState(initialAuthenticated);
    const [tab, setTab] = useState<TabId>("overview");
    const [brandSubTab, setBrandSubTab] = useState<"identity" | "media">("identity");
    const [aboutSubTab, setAboutSubTab] = useState<"bio" | "education" | "experience">("bio");
    const [assetPreviewDark, setAssetPreviewDark] = useState(true);

    const [mobileNavOpen, setMobileNavOpen] = useState(false);
    const [chatDockOpen, setChatDockOpen] = useState(true);
    const [mobileChatOpen, setMobileChatOpen] = useState(false);
    const [paletteOpen, setPaletteOpen] = useState(false);
    const [paletteQuery, setPaletteQuery] = useState("");

    const [loading, setLoading] = useState(initialAuthenticated);
    const [source, setSource] = useState<"db" | "static">("static");
    const [status, setStatus] = useState<SystemStatus | null>(null);
    const [notice, setNotice] = useState<{ msg: string; tone: "ok" | "err" } | null>(null);

    const [siteConfig, setSiteConfig] = useState<SiteConfig | null>(null);
    const [aboutData, setAboutData] = useState<AboutData | null>(null);
    const [projects, setProjects] = useState<Project[]>([]);
    const [skills, setSkills] = useState<Skill[]>([]);
    const [certificates, setCertificates] = useState<Certificate[]>([]);
    const [contacts, setContacts] = useState<ContactLink[]>([]);
    const [chatUnread, setChatUnread] = useState(0);
    const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
    const [isStandalonePwa, setIsStandalonePwa] = useState(false);
    const [notifPerm, setNotifPerm] = useState<"default" | "granted" | "denied" | "unsupported">("default");
    const swRegRef = useRef<ServiceWorkerRegistration | null>(null);
    const prevUnreadRef = useRef<number | null>(null);

    // Baseline snapshots for dirty detection
    const [baseline, setBaseline] = useState({
        site: "",
        about: "",
        projects: "",
        skills: "",
        certificates: "",
        contacts: "",
    });

    const [skillQuery, setSkillQuery] = useState("");
    const [skillFilter, setSkillFilter] = useState<"All" | Skill["category"]>("All");
    const [skillRowIds, setSkillRowIds] = useState<string[]>([]);
    const [addSkillOpen, setAddSkillOpen] = useState(false);
    const [presetQuery, setPresetQuery] = useState("");
    const [skillMagicInput, setSkillMagicInput] = useState("");
    const [skillMagicBusy, setSkillMagicBusy] = useState(false);
    const [lookupBusy, setLookupBusy] = useState(false);
    const [aiBarInput, setAiBarInput] = useState("");
    const [brandAiBusy, setBrandAiBusy] = useState(false);
    const [aboutAiBusy, setAboutAiBusy] = useState(false);
    const [contactAiBusy, setContactAiBusy] = useState(false);
    const [overviewCmd, setOverviewCmd] = useState("");
    const [newSkillDraft, setNewSkillDraft] = useState<Skill>({
        name: "",
        icon: "monogram",
        category: "Frontend",
        level: 80,
        color: "#d9526f",
    });

    const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
    const [sessions, setSessions] = useState<SessionItem[]>([]);
    const [auditFilter, setAuditFilter] = useState<"all" | "warn" | "danger">("all");
    const [auditSearch, setAuditSearch] = useState("");
    const [auditPage, setAuditPage] = useState(1);
    const [sessionsPage, setSessionsPage] = useState(1);
    const [skillsPage, setSkillsPage] = useState(1);
    const [contactsPage, setContactsPage] = useState(1);
    const [eduPage, setEduPage] = useState(1);
    const [expPage, setExpPage] = useState(1);
    const [manualChatId, setManualChatId] = useState("");
    const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
    const [uploadProgress, setUploadProgress] = useState<number | null>(null);
    const [autoRemoveBg, setAutoRemoveBg] = useState(true);

    const [chatBusy, setChatBusy] = useState(false);
    const [chatMessages, setChatMessages] = useState<ChatMsg[]>([makeWelcomeMsg()]);
    const chatHydratedRef = useRef(false);

    // Load saved chat messages safely after hydration
    useEffect(() => {
        const raf = requestAnimationFrame(() => {
            try {
                const raw = localStorage.getItem(CHAT_STORAGE_KEY);
                if (raw) {
                    const parsed = JSON.parse(raw) as ChatMsg[];
                    if (Array.isArray(parsed) && parsed.length > 0) {
                        setChatMessages(parsed.slice(-40));
                    }
                }
            } catch {
                // ignore
            } finally {
                chatHydratedRef.current = true;
            }
        });
        return () => cancelAnimationFrame(raf);
    }, []);

    useEffect(() => {
        if (!chatHydratedRef.current) return;
        try {
            localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(chatMessages.slice(-40)));
        } catch {
            // ignore
        }
    }, [chatMessages]);

    const notify = useCallback((msg: string, tone: "ok" | "err" = "ok") => {
        setNotice({ msg, tone });
        setTimeout(() => {
            setNotice((curr) => (curr?.msg === msg ? null : curr));
        }, 4000);
    }, []);

    const dirtyFlags = useMemo(
        () => ({
            brand: Boolean(siteConfig) && JSON.stringify(siteConfig) !== baseline.site,
            about: Boolean(aboutData) && JSON.stringify(aboutData) !== baseline.about,
            projects: projects.length > 0 && JSON.stringify(projects) !== baseline.projects,
            skills: skills.length > 0 && JSON.stringify(skills) !== baseline.skills,
            certificates: baseline.certificates !== "" && JSON.stringify(certificates) !== baseline.certificates,
            contacts: contacts.length > 0 && JSON.stringify(contacts) !== baseline.contacts,
        }),
        [aboutData, baseline, certificates, contacts, projects, siteConfig, skills]
    );

    const loadOverview = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/admin/overview", { cache: "no-store" });
            if (res.status === 401) {
                setAuthed(false);
                return;
            }
            const data = await res.json();
            const nextSite = data.siteConfig as SiteConfig;
            const nextAbout = data.aboutData as AboutData;
            const nextProjects = (data.projects || []) as Project[];
            const nextSkills = (data.skills || []) as Skill[];
            const nextCerts = (data.certificates || []) as Certificate[];
            const nextContacts = (data.contactLinks || []) as ContactLink[];
            setSiteConfig(nextSite);
            setAboutData(nextAbout);
            setProjects(nextProjects);
            setSkills(nextSkills);
            setCertificates(nextCerts);
            setSkillRowIds(nextSkills.map(() => nextSkillRowId()));
            setContacts(nextContacts);
            setBaseline({
                site: JSON.stringify(nextSite),
                about: JSON.stringify(nextAbout),
                projects: JSON.stringify(nextProjects),
                skills: JSON.stringify(nextSkills),
                certificates: JSON.stringify(nextCerts),
                contacts: JSON.stringify(nextContacts),
            });
            setSource(data.source);
            setStatus(data.status);
        } catch {
            notify("Failed to load portfolio data.", "err");
        } finally {
            setLoading(false);
        }
    }, [notify]);

    const loadSecurity = useCallback(async () => {
        try {
            const res = await fetch("/api/admin/audit", { cache: "no-store" });
            if (!res.ok) return;
            const data = await res.json();
            setAuditLogs(data.logs || []);
            setSessions(data.sessions || []);
        } catch {
            // ignore
        }
    }, []);

    useEffect(() => {
        if (!authed) return;
        const id = requestAnimationFrame(() => {
            void loadOverview();
        });
        return () => cancelAnimationFrame(id);
    }, [authed, loadOverview]);

    useEffect(() => {
        if (!authed || tab !== "security") return;
        const id = requestAnimationFrame(() => {
            void loadSecurity();
        });
        return () => cancelAnimationFrame(id);
    }, [authed, tab, loadSecurity]);

    const handleChatUnread = useCallback(
        (nextCount: number, latestSender?: string, latestPreview?: string) => {
            setChatUnread(nextCount);
            const prev = prevUnreadRef.current;
            prevUnreadRef.current = nextCount;
            if (prev === null || nextCount <= prev) return;

            playChatChime();
            if (typeof window === "undefined" || !("Notification" in window)) return;
            if (Notification.permission !== "granted") return;

            const title = latestSender
                ? `Live Chat · ${latestSender}`
                : `New Live Chat Message (${nextCount} unread)`;
            const body = latestPreview || "A visitor just sent a message in your portfolio chat.";

            if (swRegRef.current && "showNotification" in swRegRef.current) {
                const notifOpts: NotificationOptions & {
                    renotify?: boolean;
                    vibrate?: number[];
                } = {
                    body,
                    icon: "/nimo-pwa-192.png",
                    badge: "/nimo-pwa-192.png",
                    tag: "jir-live-chat",
                    silent: false,
                    renotify: true,
                    vibrate: [200, 100, 200],
                };
                void swRegRef.current.showNotification(title, notifOpts).catch(() => {});
            } else {
                try {
                    new Notification(title, {
                        body,
                        icon: "/nimo-pwa-192.png",
                        tag: "jir-live-chat",
                        silent: false,
                    });
                } catch {
                    // ignore
                }
            }
        },
        []
    );

    // Register Admin-ONLY Service Worker + capture Install Prompt (never leaks on public site!)
    useEffect(() => {
        if (typeof window === "undefined") return;
        const raf = requestAnimationFrame(() => {
            const standalone =
                window.matchMedia("(display-mode: standalone)").matches ||
                Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
            setIsStandalonePwa(standalone);
            if (!("Notification" in window)) setNotifPerm("unsupported");
            else setNotifPerm(Notification.permission);
        });

        const onBeforeInstall = (e: Event) => {
            e.preventDefault();
            setInstallPrompt(e as BeforeInstallPromptEvent);
        };
        const onInstalled = () => {
            setInstallPrompt(null);
            setIsStandalonePwa(true);
            notify("JI Redoy Studio installed as an app!");
        };
        window.addEventListener("beforeinstallprompt", onBeforeInstall);
        window.addEventListener("appinstalled", onInstalled);

        if ("serviceWorker" in navigator) {
            navigator.serviceWorker
                .register(`/api/admin-sw/${slug}`, { scope: `/${slug}` })
                .then((reg) => {
                    swRegRef.current = reg;
                })
                .catch(() => {
                    // non-fatal
                });
        }

        return () => {
            cancelAnimationFrame(raf);
            window.removeEventListener("beforeinstallprompt", onBeforeInstall);
            window.removeEventListener("appinstalled", onInstalled);
        };
    }, [slug, notify]);

    const handleInstallPwa = async () => {
        if (!installPrompt) {
            notify("On Android Chrome: menu ⋮ → Install app. On iPhone Safari: Share → Add to Home Screen.");
            return;
        }
        await installPrompt.prompt();
        const choice = await installPrompt.userChoice.catch(() => ({ outcome: "dismissed" as const }));
        if (choice.outcome === "accepted") {
            setInstallPrompt(null);
        }
    };

    const handleEnableNotifications = async () => {
        if (typeof window === "undefined" || !("Notification" in window)) {
            notify("Notifications are not supported in this browser.", "err");
            return;
        }
        const perm = await Notification.requestPermission();
        setNotifPerm(perm);
        if (perm === "granted") {
            notify("Live Chat push alerts enabled!");
            playChatChime();
        } else {
            notify("Notification permission blocked in browser settings.", "err");
        }
    };

    useEffect(() => {
        if (!authed || tab === "livechat") return;
        const pollUnread = async () => {
            if (document.visibilityState !== "visible") return;
            try {
                const res = await fetch("/api/admin/chat/threads", { cache: "no-store" });
                if (!res.ok) return;
                const data = (await res.json()) as {
                    totalUnread?: number;
                    threads?: Array<{ name?: string; lastMessageText?: string; unreadByAdmin?: number }>;
                };
                if (typeof data.totalUnread === "number") {
                    const newest = data.threads?.find((t) => (t.unreadByAdmin || 0) > 0);
                    handleChatUnread(data.totalUnread, newest?.name, newest?.lastMessageText);
                }
            } catch {
                // ignore
            }
        };
        void pollUnread();
        const id = window.setInterval(() => void pollUnread(), 5000);
        return () => window.clearInterval(id);
    }, [authed, tab, handleChatUnread]);

    // Auto-logout security: leaving/closing Admin schedules server-side session revocation (~4.5s),
    // while F5/reload on Admin automatically cancels it so quick refreshes never force re-OTP.
    useEffect(() => {
        if (!authed) return;
        const onPageHide = () => {
            try {
                navigator.sendBeacon("/api/admin/auth/logout?grace=1");
            } catch {
                // ignore
            }
        };
        const onPageShow = (e: PageTransitionEvent) => {
            if (e.persisted) {
                void fetch("/api/admin/overview", { cache: "no-store" })
                    .then((res) => {
                        if (res.status === 401) setAuthed(false);
                    })
                    .catch(() => {});
            }
        };
        window.addEventListener("pagehide", onPageHide);
        window.addEventListener("pageshow", onPageShow);
        return () => {
            window.removeEventListener("pagehide", onPageHide);
            window.removeEventListener("pageshow", onPageShow);
        };
    }, [authed]);

    const handleLogout = async () => {
        await fetch("/api/admin/auth/logout", { method: "POST" });
        setAuthed(false);
    };

    const handleSeed = async (force = false) => {
        try {
            const res = await fetch("/api/admin/seed", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ force }),
            });
            const data = await res.json();
            if (!res.ok) {
                notify(data.error || "Seed failed.", "err");
                return;
            }
            notify(
                data.seeded
                    ? "Portfolio synced to MongoDB & live cache refreshed!"
                    : "Database already seeded."
            );
            if (data.seeded) broadcastPortfolioUpdate();
            await loadOverview();
        } catch {
            notify("Seed request failed.", "err");
        }
    };

    const uploadAsset = async (
        file: File | undefined,
        folder: string,
        slot: string,
        onDone: (url: string) => void
    ) => {
        if (!file) return;
        setUploadingSlot(slot + folder);
        setUploadProgress(null);
        try {
            let finalFile = file;
            let removeBgParam = autoRemoveBg ? "true" : "false";
            let aiRemoved = false;

            // Tier 1: Real Neural AI Background Removal in browser for portraits (0MB Vercel bloat!)
            if (autoRemoveBg && slot === "portrait") {
                notify(`AI removing background from ${file.name}...`);
                const aiRes = await removeImageBgClient(file, (pct) => {
                    setUploadProgress(pct);
                });
                finalFile = aiRes.file;
                if (aiRes.status === "removed") {
                    aiRemoved = true;
                    removeBgParam = "false";
                } else if (aiRes.status === "already-transparent") {
                    removeBgParam = "false";
                } else {
                    removeBgParam = "server-fallback";
                }
            }

            setUploadProgress(null);
            const fd = new FormData();
            fd.append("file", finalFile);
            fd.append("folder", folder);
            fd.append("slot", slot);
            fd.append("removeBg", removeBgParam);
            const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
            const data = (await res.json()) as {
                asset?: { url: string };
                bgRemoved?: boolean;
                error?: string;
            };
            if (!res.ok || !data.asset?.url) {
                notify(data.error || "Upload failed.", "err");
                return;
            }
            onDone(data.asset.url);
            if (aiRemoved || data.bgRemoved) {
                notify(`BG auto-removed & uploaded ${file.name} as transparent PNG!`);
            } else {
                notify(`Uploaded ${file.name} to Cloudinary CDN!`);
            }
        } catch {
            notify("Upload error.", "err");
        } finally {
            setUploadingSlot(null);
            setUploadProgress(null);
        }
    };

    const saveSiteConfig = useCallback(async (override?: SiteConfig): Promise<boolean> => {
        const target = override ?? siteConfig;
        if (!target) return false;
        const res = await fetch("/api/admin/site", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(target),
        });
        const data = await res.json();
        if (!res.ok) {
            notify(data.error || "Failed to save brand config.", "err");
            return false;
        }
        setBaseline((b) => ({ ...b, site: JSON.stringify(target) }));
        setSource("db");
        const nextDefaults = sanitizeThemeDefaults(target.themeDefaults);
        syncDefaults(nextDefaults, true);
        broadcastPortfolioUpdate({ themeDefaults: nextDefaults });
        return true;
    }, [notify, siteConfig, syncDefaults]);

    const saveAbout = useCallback(async () => {
        if (!aboutData) return;
        const res = await fetch("/api/admin/about", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(aboutData),
        });
        const data = await res.json();
        if (!res.ok) {
            notify(data.error || "Failed to save about data.", "err");
            return;
        }
        setBaseline((b) => ({ ...b, about: JSON.stringify(aboutData) }));
        notify("About & CV saved — live portfolio updated!");
        setSource("db");
        broadcastPortfolioUpdate();
    }, [aboutData, notify]);

    const saveProjects = useCallback(
        async (next: Project[]): Promise<boolean> => {
            const res = await fetch("/api/admin/projects", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ projects: next }),
            });
            const data = await res.json();
            if (!res.ok) {
                notify(data.error || "Failed to save projects.", "err");
                return false;
            }
            setProjects(data.projects);
            setBaseline((b) => ({ ...b, projects: JSON.stringify(data.projects) }));
            notify("Projects saved — live portfolio updated!");
            setSource("db");
            broadcastPortfolioUpdate();
            return true;
        },
        [notify]
    );

    const saveSkills = useCallback(async () => {
        const res = await fetch("/api/admin/skills", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ skills }),
        });
        const data = await res.json();
        if (!res.ok) {
            notify(data.error || "Failed to save skills.", "err");
            return;
        }
        setSkills(data.skills);
        setSkillRowIds((data.skills as Skill[]).map(() => nextSkillRowId()));
        setBaseline((b) => ({ ...b, skills: JSON.stringify(data.skills) }));
        notify("Skills saved — live portfolio updated!");
        setSource("db");
        broadcastPortfolioUpdate();
    }, [notify, skills]);

    const saveCertificates = useCallback(
        async (next: Certificate[]) => {
            const res = await fetch("/api/admin/certificates", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ certificates: next }),
            });
            const data = await res.json();
            if (!res.ok) {
                notify(data.error || "Failed to save certificates.", "err");
                return;
            }
            setCertificates(data.certificates);
            setBaseline((b) => ({
                ...b,
                certificates: JSON.stringify(data.certificates),
            }));
            notify("Certificates saved — live portfolio updated!");
            setSource("db");
            broadcastPortfolioUpdate();
        },
        [notify]
    );

    const saveContacts = useCallback(async () => {
        const res = await fetch("/api/admin/contacts", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ contacts }),
        });
        const data = await res.json();
        if (!res.ok) {
            notify(data.error || "Failed to save contacts.", "err");
            return;
        }
        setContacts(data.contacts);
        setBaseline((b) => ({ ...b, contacts: JSON.stringify(data.contacts) }));
        notify("Contacts saved — live portfolio updated!");
        setSource("db");
        broadcastPortfolioUpdate();
    }, [contacts, notify]);

    // Global Keyboard Shortcuts: Ctrl+K (Command Palette), Ctrl+J (AI Chat Dock), Ctrl+S (Save), Esc
    useEffect(() => {
        if (!authed) return;
        const onKey = (e: KeyboardEvent) => {
            const mod = e.ctrlKey || e.metaKey;
            if (mod && e.key.toLowerCase() === "k") {
                e.preventDefault();
                setPaletteOpen((v) => !v);
                setPaletteQuery("");
            } else if (mod && e.key.toLowerCase() === "j") {
                e.preventDefault();
                if (tab === "assistant") {
                    setTab("overview");
                    setChatDockOpen(true);
                } else {
                    setChatDockOpen((v) => !v);
                }
            } else if (mod && e.key.toLowerCase() === "s") {
                e.preventDefault();
                if (tab === "brand" || tab === "idcard") {
                    void saveSiteConfig().then((ok) => {
                        if (ok) notify(tab === "idcard" ? "ID Card saved — live portfolio updated!" : "Brand & media saved — live portfolio updated!");
                    });
                } else if (tab === "about") void saveAbout();
                else if (tab === "projects") void saveProjects(projects);
                else if (tab === "skills") void saveSkills();
                else if (tab === "certificates") void saveCertificates(certificates);
                else if (tab === "contacts") void saveContacts();
            } else if (e.key === "Escape") {
                setPaletteOpen(false);
                setMobileNavOpen(false);
                setMobileChatOpen(false);
                setAddSkillOpen(false);
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [authed, certificates, notify, projects, saveAbout, saveCertificates, saveContacts, saveProjects, saveSiteConfig, saveSkills, tab]);

    const handleTelegramAction = async (action: "detect" | "test" | "manual") => {
        try {
            const res = await fetch("/api/admin/auth/telegram-link", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action, chatId: manualChatId }),
            });
            const data = await res.json();
            if (!res.ok) {
                notify(data.error || "Telegram action failed.", "err");
                return;
            }
            notify(
                action === "test"
                    ? "Test alert sent to Telegram!"
                    : `Telegram linked (${data.maskedChatId})!`
            );
            setManualChatId("");
            await loadOverview();
        } catch {
            notify("Telegram request failed.", "err");
        }
    };

    const handleRevokeSession = async (sessionId?: string) => {
        const url = sessionId
            ? `/api/admin/audit?sessionId=${encodeURIComponent(sessionId)}`
            : "/api/admin/audit?all=true";
        const res = await fetch(url, { method: "DELETE" });
        const data = await res.json();
        if (data.signedOut) {
            setAuthed(false);
            return;
        }
        notify("Session revoked.");
        await loadSecurity();
    };

    const handleAssistantSend = async (text: string, image?: ChatImageAttachment | null) => {
        const cleaned = text.trim();
        if (!cleaned && !image) return;
        const promptText = cleaned || "Ei image ta dekhe analyze kore bolo.";
        const userMsg: ChatMsg = {
            id: `u-${Date.now()}`,
            role: "user",
            text: promptText,
            timestamp: nowStamp(),
            ...(image ? { imageDataUrl: image.dataUrl, imageName: image.name } : {}),
        };
        setChatMessages((prev) => [...prev, userMsg]);
        setChatBusy(true);
        const recentHistory = chatMessages
            .slice(-6)
            .map((m) => ({ role: m.role, text: m.text }));
        try {
            const res = await fetch("/api/admin/ai/assistant", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    message: promptText,
                    history: recentHistory,
                    ...(image
                        ? {
                              image: {
                                  base64: image.base64,
                                  mimeType: image.mimeType,
                                  name: image.name,
                              },
                          }
                        : {}),
                }),
            });
            const data = await res.json();
            if (!res.ok) {
                setChatMessages((prev) => [
                    ...prev,
                    {
                        id: `e-${Date.now()}`,
                        role: "assistant",
                        timestamp: nowStamp(),
                        text: data.error || "Nimo encountered an error.",
                    },
                ]);
                return;
            }
            setChatMessages((prev) => [
                ...prev,
                {
                    id: `a-${Date.now()}`,
                    role: "assistant",
                    timestamp: nowStamp(),
                    text: data.reply,
                    actionType: data.actionType,
                    draft: data.draft,
                },
            ]);
        } catch {
            setChatMessages((prev) => [
                ...prev,
                {
                    id: `n-${Date.now()}`,
                    role: "assistant",
                    timestamp: nowStamp(),
                    text: "Network error contacting Nimo.",
                },
            ]);
        } finally {
            setChatBusy(false);
        }
    };

    const applyAssistantDraft = async (msg: ChatMsg) => {
        if (!msg.draft) return;
        let markApplied = true;
        if (msg.actionType === "update_bio" && aboutData) {
            setAboutData({
                ...aboutData,
                bio1: typeof msg.draft.bio1 === "string" ? msg.draft.bio1 : aboutData.bio1,
                bio2: typeof msg.draft.bio2 === "string" ? msg.draft.bio2 : aboutData.bio2,
                outsideCoding:
                    typeof msg.draft.outsideCoding === "string"
                        ? msg.draft.outsideCoding
                        : aboutData.outsideCoding,
            });
            setTab("about");
            setAboutSubTab("bio");
            notify("Bio draft applied! Click Save About & CV (Ctrl+S).");
        } else if (msg.actionType === "update_theme" && siteConfig) {
            const cur = sanitizeThemeDefaults(siteConfig.themeDefaults);
            const nextDefaults = {
                mode:
                    msg.draft.mode === "dark" || msg.draft.mode === "light"
                        ? msg.draft.mode
                        : cur.mode,
                darkColor:
                    typeof msg.draft.darkColor === "string"
                        ? sanitizeDarkColor(msg.draft.darkColor, cur.darkColor)
                        : cur.darkColor,
                lightColor:
                    typeof msg.draft.lightColor === "string"
                        ? sanitizeLightColor(msg.draft.lightColor, cur.lightColor)
                        : cur.lightColor,
            };
            const prevConfig = siteConfig;
            const nextConfig: SiteConfig = { ...siteConfig, themeDefaults: nextDefaults };
            setSiteConfig(nextConfig);
            const ok = await saveSiteConfig(nextConfig);
            if (ok) {
                notify(
                    `Default theme saved: ${nextDefaults.mode.toUpperCase()} · ${
                        nextDefaults.mode === "light" ? nextDefaults.lightColor : nextDefaults.darkColor
                    }!`
                );
            } else {
                setSiteConfig(prevConfig);
            }
        } else if (msg.actionType === "update_brand" && siteConfig) {
            setSiteConfig({
                ...siteConfig,
                brand: {
                    ...siteConfig.brand,
                    motto:
                        typeof msg.draft.motto === "string"
                            ? msg.draft.motto
                            : siteConfig.brand.motto,
                    heroWordmark:
                        typeof msg.draft.heroWordmark === "string" && msg.draft.heroWordmark.trim()
                            ? msg.draft.heroWordmark.trim().toUpperCase().slice(0, 20)
                            : siteConfig.brand.heroWordmark,
                },
                profile: {
                    ...siteConfig.profile,
                    summary:
                        typeof msg.draft.summary === "string"
                            ? msg.draft.summary
                            : siteConfig.profile.summary,
                    availabilityText:
                        typeof msg.draft.availabilityText === "string"
                            ? msg.draft.availabilityText
                            : siteConfig.profile.availabilityText,
                    headlineRoles: Array.isArray(msg.draft.headlineRoles)
                        ? msg.draft.headlineRoles.map(String).filter(Boolean)
                        : siteConfig.profile.headlineRoles,
                },
            });
            setTab("brand");
            setBrandSubTab("identity");
            notify("Brand copy updated! Click Save Brand (Ctrl+S).");
        } else if (msg.actionType === "add_skills" || msg.actionType === "add_skill") {
            const rawList =
                msg.actionType === "add_skills" && Array.isArray(msg.draft.skills)
                    ? (msg.draft.skills as Record<string, unknown>[])
                    : [msg.draft];
            const additions: Skill[] = rawList.map((entry) => ({
                name: String(entry.name || "New Skill"),
                icon: String(entry.icon || "monogram"),
                ...(typeof entry.iconPath === "string" && entry.iconPath
                    ? { iconPath: entry.iconPath }
                    : {}),
                category:
                    entry.category === "Backend" ||
                    entry.category === "Tools" ||
                    entry.category === "AI"
                        ? entry.category
                        : "Frontend",
                level: Math.max(1, Math.min(100, Number(entry.level) || 78)),
                color: String(entry.color || "#d9526f"),
            }));
            setSkills((prev) => [...additions, ...prev]);
            setSkillRowIds((prev) => [...additions.map(() => nextSkillRowId()), ...prev]);
            setTab("skills");
            notify(
                `Added ${additions.length} skill${additions.length === 1 ? "" : "s"} with icons! Click Save Skills (Ctrl+S).`
            );
        } else if (msg.actionType === "update_skill") {
            const target = String(msg.draft.name || "").trim().toLowerCase();
            setSkills((prev) =>
                prev.map((s) =>
                    s.name.toLowerCase() === target
                        ? {
                              ...s,
                              ...(typeof msg.draft?.level === "number"
                                  ? { level: Math.max(1, Math.min(100, Math.round(msg.draft.level))) }
                                  : {}),
                              ...(msg.draft?.category === "Frontend" ||
                              msg.draft?.category === "Backend" ||
                              msg.draft?.category === "Tools" ||
                              msg.draft?.category === "AI"
                                  ? { category: msg.draft.category }
                                  : {}),
                              ...(typeof msg.draft?.color === "string"
                                  ? { color: msg.draft.color }
                                  : {}),
                          }
                        : s
                )
            );
            setTab("skills");
            notify(`Updated ${String(msg.draft.name || "skill")}! Click Save Skills (Ctrl+S).`);
        } else if (msg.actionType === "remove_skill") {
            const target = String(msg.draft.name || "").trim().toLowerCase();
            const removeIdx = skills.findIndex((s) => s.name.toLowerCase() === target);
            if (removeIdx >= 0) {
                setSkills((prev) => prev.filter((_, i) => i !== removeIdx));
                setSkillRowIds((prev) => prev.filter((_, i) => i !== removeIdx));
                setTab("skills");
                notify(`Removed ${String(msg.draft.name)}! Click Save Skills (Ctrl+S).`);
            } else {
                notify(`Skill "${String(msg.draft.name)}" not found.`, "err");
            }
        } else if (msg.actionType === "add_experience" && aboutData) {
            setAboutData({
                ...aboutData,
                experience: [
                    ...aboutData.experience,
                    {
                        role: String(msg.draft.role || "Developer"),
                        organization: String(msg.draft.organization || "Company"),
                        period: String(msg.draft.period || getDhakaYear()),
                        bullets: Array.isArray(msg.draft.bullets)
                            ? msg.draft.bullets.map(String)
                            : ["Built scalable features."],
                    },
                ],
            });
            setTab("about");
            setAboutSubTab("experience");
            notify("Experience added! Click Save About & CV (Ctrl+S).");
        } else if (msg.actionType === "add_education" && aboutData) {
            setAboutData({
                ...aboutData,
                education: [
                    ...aboutData.education,
                    {
                        degree: String(msg.draft.degree || "Degree"),
                        institution: String(msg.draft.institution || "Institution"),
                        period: String(msg.draft.period || getDhakaYear()),
                        grade: String(msg.draft.grade || "GPA"),
                    },
                ],
            });
            setTab("about");
            setAboutSubTab("education");
            notify("Education added! Click Save About & CV (Ctrl+S).");
        } else if (msg.actionType === "add_contact") {
            const nextId = Math.max(0, ...contacts.map((c) => c.id)) + 1;
            setContacts((prev) => [
                ...prev,
                {
                    id: nextId,
                    platform: String(msg.draft?.platform || "social"),
                    label: String(msg.draft?.label || "Channel"),
                    value: String(msg.draft?.value || ""),
                    url: String(msg.draft?.url || "https://"),
                    icon: String(msg.draft?.icon || "github"),
                    action: String(msg.draft?.action || "Open"),
                },
            ]);
            setTab("contacts");
            notify("Contact channel added! Click Save Contacts (Ctrl+S).");
        } else if (msg.actionType === "add_project") {
            const nextId = Math.max(0, ...projects.map((p) => p.id)) + 1;
            const rawTitle = String(msg.draft.title || msg.draft.shortTitle || "New Project").trim();
            const shortTitle =
                String(msg.draft.shortTitle || rawTitle.split(/[—–-]/)[0]).trim().slice(0, 28) ||
                "Project";
            const words = shortTitle.split(/\s+/);
            const displayTitle: [string, string] =
                Array.isArray(msg.draft.displayTitle) && msg.draft.displayTitle.length === 2
                    ? [
                          String(msg.draft.displayTitle[0]).slice(0, 30),
                          String(msg.draft.displayTitle[1]).slice(0, 30),
                      ]
                    : words.length >= 2
                      ? [words[0].slice(0, 30), `${words.slice(1).join(" ")}.`.slice(0, 30)]
                      : [shortTitle.slice(0, 30), "App."];
            const techList =
                Array.isArray(msg.draft.tech) && msg.draft.tech.length > 0
                    ? msg.draft.tech.map((t) => String(t).trim()).filter(Boolean).slice(0, 16)
                    : ["Next.js", "TypeScript", "Tailwind CSS"];
            const newProj: Project = {
                id: nextId,
                title: rawTitle.slice(0, 160),
                shortTitle,
                displayTitle,
                category: String(msg.draft.category || "Full-Stack Web App").slice(0, 60),
                description: String(
                    msg.draft.description || "Web application built with modern technologies."
                ).slice(0, 800),
                image: null,
                tabletImage: null,
                mobileImage: null,
                statusBarBg: "#0a0a0a",
                statusBarDarkText: false,
                tech: techList,
                liveUrl:
                    typeof msg.draft.liveUrl === "string" && msg.draft.liveUrl.startsWith("http")
                        ? msg.draft.liveUrl
                        : null,
                githubUrl:
                    typeof msg.draft.githubUrl === "string" &&
                    msg.draft.githubUrl.startsWith("http")
                        ? msg.draft.githubUrl
                        : null,
                featured: typeof msg.draft.featured === "boolean" ? msg.draft.featured : true,
                challenges:
                    typeof msg.draft.challenges === "string"
                        ? msg.draft.challenges.slice(0, 1000)
                        : undefined,
                improvements:
                    typeof msg.draft.improvements === "string"
                        ? msg.draft.improvements.slice(0, 1000)
                        : undefined,
            };
            const nextProjects = [...projects, newProj];
            setProjects(nextProjects);
            const saved = await saveProjects(nextProjects);
            if (saved) {
                setTab("projects");
                notify(`Added "${shortTitle}" (#${nextId}) & saved live!`);
            } else {
                markApplied = false;
            }
        } else if (msg.actionType === "update_project") {
            const targetId = Number(msg.draft.id);
            const exists = projects.some((p) => p.id === targetId);
            if (!exists) {
                notify(
                    `Project #${targetId} pawa jayni — notun project add korte AI ke abar bolo "Add project ..."`,
                    "err"
                );
                return;
            }
            const nextProjects = projects.map((p) =>
                p.id === targetId
                    ? {
                          ...p,
                          title:
                              typeof msg.draft?.title === "string"
                                  ? msg.draft.title
                                  : p.title,
                          shortTitle:
                              typeof msg.draft?.shortTitle === "string"
                                  ? msg.draft.shortTitle
                                  : p.shortTitle,
                          tech:
                              Array.isArray(msg.draft?.tech) && msg.draft.tech.length > 0
                                  ? msg.draft.tech.map(String)
                                  : p.tech,
                          description:
                              typeof msg.draft?.description === "string"
                                  ? msg.draft.description
                                  : p.description,
                          challenges:
                              typeof msg.draft?.challenges === "string"
                                  ? msg.draft.challenges
                                  : p.challenges,
                          improvements:
                              typeof msg.draft?.improvements === "string"
                                  ? msg.draft.improvements
                                  : p.improvements,
                      }
                    : p
            );
            setProjects(nextProjects);
            const saved = await saveProjects(nextProjects);
            if (saved) {
                setTab("projects");
                notify(`Project #${targetId} updated & saved live!`);
            } else {
                markApplied = false;
            }
        }
        if (markApplied) {
            setChatMessages((prev) =>
                prev.map((m) => (m.id === msg.id ? { ...m, applied: true } : m))
            );
        }
    };

    const dismissAssistantDraft = (msgId: string) => {
        setChatMessages((prev) =>
            prev.map((m) => (m.id === msgId ? { ...m, dismissed: true } : m))
        );
    };

    const filteredSkills = useMemo(() => {
        const q = skillQuery.trim().toLowerCase();
        return skills
            .map((sk, idx) => ({ sk, idx }))
            .filter(({ sk }) => {
                if (skillFilter !== "All" && sk.category !== skillFilter) return false;
                if (!q) return true;
                return (
                    sk.name.toLowerCase().includes(q) ||
                    sk.category.toLowerCase().includes(q)
                );
            });
    }, [skillFilter, skillQuery, skills]);

    const skillBreakdown = useMemo(() => {
        const cats: Skill["category"][] = ["Frontend", "Backend", "Tools", "AI"];
        return cats.map((cat) => {
            const list = skills.filter((s) => s.category === cat);
            const avg = list.length
                ? Math.round(list.reduce((a, b) => a + b.level, 0) / list.length)
                : 0;
            return { cat, count: list.length, avg };
        });
    }, [skills]);

    const filteredLogs = useMemo(() => {
        const q = auditSearch.trim().toLowerCase();
        return auditLogs.filter((l) => {
            if (auditFilter !== "all" && l.level !== auditFilter) return false;
            if (!q) return true;
            return (
                l.action.toLowerCase().includes(q) ||
                l.detail.toLowerCase().includes(q) ||
                l.ip.toLowerCase().includes(q)
            );
        });
    }, [auditFilter, auditLogs, auditSearch]);

    const activeNav = NAV_ITEMS.find((n) => n.id === tab) ?? NAV_ITEMS[0];
    const swatches = isLight ? LIGHT_SWATCHES : DARK_SWATCHES;

    const paletteActions = useMemo(() => {
        const q = paletteQuery.trim().toLowerCase();
        const items: { id: string; group: string; label: string; run: () => void }[] = [
            ...NAV_ITEMS.map((n) => ({
                id: `nav-${n.id}`,
                group: "Navigate",
                label: `${n.label} — ${n.subtitle}`,
                run: () => setTab(n.id),
            })),
            {
                id: "act-chat",
                group: "Actions",
                label: chatDockOpen ? "Close AI Copilot panel" : "Open AI Copilot panel",
                run: () => {
                    if (tab === "assistant") setTab("overview");
                    setChatDockOpen((v) => !v);
                },
            },
            {
                id: "act-seed",
                group: "Actions",
                label: "Sync missing static data to MongoDB",
                run: () => void handleSeed(false),
            },
            {
                id: "act-theme",
                group: "Actions",
                label: isLight ? "Switch Studio to Dark mode" : "Switch Studio to Light mode",
                run: () => toggleMode(),
            },
            ...projects.map((p) => ({
                id: `proj-${p.id}`,
                group: "Projects",
                label: p.shortTitle || p.title,
                run: () => setTab("projects"),
            })),
        ];
        if (!q) return items;
        return items.filter(
            (item) =>
                item.label.toLowerCase().includes(q) ||
                item.group.toLowerCase().includes(q)
        );
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [chatDockOpen, isLight, paletteQuery, projects, tab, toggleMode]);

    if (!authed) {
        return (
            <AdminLoginGate
                slug={slug}
                onAuthenticated={(warning) => {
                    setAuthed(true);
                    if (warning) notify(warning, "err");
                }}
            />
        );
    }

    const renderSidebarContent = (onPicked?: () => void) => (
        <div className="flex h-full flex-col justify-between gap-4 p-4">
            <div className="flex flex-col gap-5">
                {/* Brand Header — Frameless Floating Logo */}
                <div className="flex items-center gap-3 px-2 pt-1">
                    <img
                        src="/whiteLogo.png"
                        alt="JI"
                        className={`h-8 w-8 shrink-0 object-contain transition-transform duration-300 hover:scale-105 ${
                            isLight
                                ? "invert"
                                : "drop-shadow-[0_0_12px_var(--accent-glow)]"
                        }`}
                    />
                    <div className="min-w-0">
                        <p className="truncate font-heading text-[16px] font-extrabold tracking-tight text-[var(--text-primary)]">
                            JI Studio
                        </p>
                        <p className="truncate text-[11.5px] text-[var(--text-muted)]">
                            AI Portfolio CMS
                        </p>
                    </div>
                </div>

                {/* Nav List */}
                <nav aria-label="Studio sections" className="flex flex-col gap-1">
                    {NAV_ITEMS.map((item) => {
                        const active = tab === item.id;
                        const count =
                            item.id === "projects"
                                ? projects.length
                                : item.id === "skills"
                                  ? skills.length
                                  : item.id === "certificates"
                                    ? certificates.length
                                    : item.id === "contacts"
                                      ? contacts.length
                                      : item.id === "livechat" && chatUnread > 0
                                        ? chatUnread
                                        : null;
                        const isDirty =
                            (item.id === "brand" && dirtyFlags.brand) ||
                            (item.id === "idcard" && dirtyFlags.brand) ||
                            (item.id === "projects" && dirtyFlags.projects) ||
                            (item.id === "skills" && dirtyFlags.skills) ||
                            (item.id === "certificates" && dirtyFlags.certificates) ||
                            (item.id === "about" && dirtyFlags.about) ||
                            (item.id === "contacts" && dirtyFlags.contacts);

                        return (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => {
                                    setTab(item.id);
                                    onPicked?.();
                                }}
                                className={`group flex h-11 w-full items-center gap-3 rounded-2xl px-3.5 text-left text-[14px] font-medium transition-all duration-200 ${
                                    active
                                        ? "shadow-[0_10px_28px_-14px_var(--accent-glow)]"
                                        : "text-[var(--text-secondary)] hover:bg-[var(--surface-recessed)] hover:text-[var(--text-primary)]"
                                }`}
                                style={
                                    active
                                        ? {
                                              backgroundColor: "var(--accent)",
                                              color: "var(--accent-fg)",
                                              fontWeight: 700,
                                          }
                                        : undefined
                                }
                            >
                                <span className="shrink-0 opacity-90">{item.icon}</span>
                                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                                {isDirty && (
                                    <span
                                        title="Unsaved changes"
                                        className="h-2 w-2 shrink-0 rounded-full bg-amber-400"
                                    />
                                )}
                                {count !== null && (
                                    <span
                                        className="shrink-0 rounded-full px-2 py-0.5 font-mono-code text-[11px] font-semibold tabular-nums"
                                        style={{
                                            backgroundColor: active
                                                ? "rgba(0,0,0,0.18)"
                                                : "var(--surface-recessed)",
                                            color: active
                                                ? "var(--accent-fg)"
                                                : "var(--text-muted)",
                                        }}
                                    >
                                        {count}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </nav>
            </div>

            {/* Bottom Status & Logout */}
            <div className="flex flex-col gap-2.5 border-t border-[var(--border-color)] pt-3.5">
                <div className="flex items-center justify-between rounded-2xl bg-[var(--surface-recessed)] px-3.5 py-2.5 text-xs">
                    <span className="flex items-center gap-2 text-[var(--text-secondary)]">
                        <span
                            className={`h-2 w-2 rounded-full ${
                                source === "db" ? "bg-emerald-400" : "bg-amber-400"
                            }`}
                        />
                        {source === "db" ? "MongoDB Live" : "Static Fallback"}
                    </span>
                    <span className="font-mono-code text-[10.5px] text-[var(--text-muted)]">
                        {status?.currentSessionShort ? `#${status.currentSessionShort.slice(0, 4)}` : ""}
                    </span>
                </div>
                <button
                    type="button"
                    onClick={handleLogout}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-2xl border border-rose-500/35 bg-rose-500/10 text-sm font-semibold text-rose-300 transition-colors hover:bg-rose-500/20"
                >
                    Sign out
                </button>
            </div>
        </div>
    );

    const anyDirty =
        dirtyFlags.brand ||
        dirtyFlags.about ||
        dirtyFlags.projects ||
        dirtyFlags.skills ||
        dirtyFlags.certificates ||
        dirtyFlags.contacts;

    return (
        <div className="skills-bp-grid flex min-h-dvh w-full overflow-x-clip bg-[var(--bg-primary)] text-[var(--text-primary)] lg:h-dvh lg:overflow-hidden">
            {/* Desktop Fixed Left Sidebar */}
            <aside className="hidden h-full w-[224px] shrink-0 border-r border-[var(--border-hover)] bg-[var(--bg-card-solid)]/95 backdrop-blur-xl lg:block 2xl:w-[244px]">
                {renderSidebarContent()}
            </aside>

            {/* Mobile Slide-Over Sidebar */}
            {mobileNavOpen && (
                <div
                    className="fixed inset-0 z-50 flex bg-black/60 backdrop-blur-sm lg:hidden"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setMobileNavOpen(false);
                    }}
                >
                    <aside className="tab-switch-in h-full w-[272px] max-w-[85vw] border-r border-[var(--border-hover)] bg-[var(--bg-card-solid)] shadow-2xl">
                        {renderSidebarContent(() => setMobileNavOpen(false))}
                    </aside>
                </div>
            )}

            {/* Main Right Shell (Top Command Bar + Stage + Docked AI Chat) */}
            <div className="flex min-w-0 flex-1 flex-col lg:h-full lg:min-h-0">
                {/* 64px Fixed/Sticky Top Command Bar (stays pinned on mobile & desktop!) */}
                <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2.5 border-b border-[var(--border-hover)] bg-[var(--bg-card-solid)]/95 px-3.5 backdrop-blur-xl sm:h-16 sm:gap-3 sm:px-6">
                    <div className="flex min-w-0 items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setMobileNavOpen(true)}
                            aria-label="Open menu"
                            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-hover)] bg-[var(--bg-card-solid)] lg:hidden"
                        >
                            <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round">
                                <line x1="4" y1="7" x2="20" y2="7" />
                                <line x1="4" y1="12" x2="20" y2="12" />
                                <line x1="4" y1="17" x2="20" y2="17" />
                            </svg>
                        </button>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2.5">
                                <h1 className="truncate font-heading text-lg font-extrabold tracking-tight sm:text-[21px]">
                                    {activeNav.label}
                                </h1>
                                {anyDirty && (
                                    <span className="hidden rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300 sm:inline-flex">
                                        Unsaved changes
                                    </span>
                                )}
                            </div>
                            <p className="hidden truncate text-xs text-[var(--text-muted)] sm:block">
                                {activeNav.subtitle}
                            </p>
                        </div>
                    </div>

                    {/* Right Utility Controls */}
                    <div className="flex shrink-0 items-center gap-2">
                        {/* Command Palette Trigger */}
                        <button
                            type="button"
                            onClick={() => {
                                setPaletteOpen(true);
                                setPaletteQuery("");
                            }}
                            className="hidden h-9 items-center gap-2.5 rounded-full border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-3.5 text-xs text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)] xl:flex"
                        >
                            <span>Quick jump...</span>
                            <kbd className="rounded bg-[var(--bg-card-solid)] px-1.5 py-0.5 font-mono-code text-[10px] text-[var(--text-muted)]">
                                Ctrl K
                            </kbd>
                        </button>

                        {/* Compact Live Theme Switcher */}
                        <div className="hidden items-center gap-0.5 rounded-full border border-[var(--border-hover)] bg-[var(--surface-recessed)] p-1 sm:flex">
                            {swatches.map((sw) => (
                                <button
                                    key={sw.value}
                                    type="button"
                                    title={`${sw.label} accent`}
                                    aria-label={`Switch to ${sw.label}`}
                                    onClick={() => setColor(sw.value)}
                                    className="flex h-5 w-5 items-center justify-center rounded-full transition-transform hover:scale-110 xl:h-6 xl:w-6"
                                    style={{
                                        boxShadow:
                                            color === sw.value
                                                ? "0 0 0 1.5px var(--text-primary)"
                                                : "none",
                                    }}
                                >
                                    <span
                                        className="h-3 w-3 rounded-full xl:h-3.5 xl:w-3.5"
                                        style={{
                                            background: getSwatchBackground(sw),
                                        }}
                                    />
                                </button>
                            ))}
                            <span
                                aria-hidden="true"
                                className="mx-1 h-3.5 w-px bg-[var(--border-hover)]"
                            />
                            <ModeToggle variant="admin" />
                        </div>

                        {!isStandalonePwa && installPrompt && (
                            <button
                                type="button"
                                onClick={() => void handleInstallPwa()}
                                className="hidden h-9 items-center gap-1.5 rounded-full border border-[var(--accent)]/50 bg-[var(--accent-soft)] px-3.5 text-xs font-bold text-accent transition-colors hover:bg-[var(--accent)] hover:text-[var(--accent-fg)] sm:flex"
                            >
                                Install App
                            </button>
                        )}

                        <Link
                            href="/"
                            target="_blank"
                            className="hidden h-9 items-center gap-1.5 rounded-full border border-[var(--border-hover)] px-3.5 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-accent md:flex"
                        >
                            Live site ↗
                        </Link>

                        {/* Persistent AI Copilot Chat Toggle */}
                        {tab !== "assistant" && tab !== "livechat" && (
                            <>
                                <button
                                    type="button"
                                    onClick={() => setChatDockOpen((v) => !v)}
                                    className="hidden h-9 items-center gap-2 rounded-full border px-3.5 font-heading text-xs font-bold transition-colors lg:flex"
                                    style={{
                                        borderColor: chatDockOpen
                                            ? "var(--accent)"
                                            : "var(--border-hover)",
                                        backgroundColor: chatDockOpen
                                            ? "var(--accent-soft)"
                                            : "var(--bg-card-solid)",
                                        color: chatDockOpen
                                            ? "var(--accent)"
                                            : "var(--text-primary)",
                                    }}
                                >
                                    <svg width={13} height={13} viewBox="0 0 24 24" fill="currentColor">
                                        <path d={iconPaths.googlegemini} />
                                    </svg>
                                    <span>Nimo</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setMobileChatOpen(true)}
                                    className="flex h-9 items-center gap-1.5 rounded-full border border-[var(--accent)]/60 bg-[var(--accent-soft)] px-3 font-heading text-xs font-bold text-accent lg:hidden"
                                >
                                    <svg width={13} height={13} viewBox="0 0 24 24" fill="currentColor">
                                        <path d={iconPaths.googlegemini} />
                                    </svg>
                                    <span>Nimo</span>
                                </button>
                            </>
                        )}
                    </div>
                </header>

                {/* Main Split Area: Stage + Persistent AI Chat Dock */}
                <div className="flex min-h-0 min-w-0 flex-1 overflow-x-clip lg:overflow-hidden">
                    {/* Scroll-Contained Active Workspace Stage */}
                    <main className="studio-scroll min-w-0 flex-1 overflow-x-clip overflow-y-auto p-3.5 pb-20 sm:p-4 lg:p-3.5 lg:pb-3.5 xl:p-4">
                        {loading || !siteConfig || !aboutData ? (
                            <div className="flex h-full min-h-[280px] items-center justify-center rounded-[24px] border border-[var(--border-color)] bg-[var(--bg-card-solid)] text-sm text-[var(--text-muted)]">
                                Loading Studio workspace...
                            </div>
                        ) : (
                            <div className="flex h-full min-h-0 flex-col">
                                {/* ===================================== OVERVIEW */}
                                {tab === "overview" && (
                                    <div key="tab-overview" className="studio-view-enter flex min-h-0 flex-1 flex-col gap-2.5 xl:gap-3">
                                        {/* Universal AI Quick Command Bar */}
                                        <form
                                            onSubmit={(e) => {
                                                e.preventDefault();
                                                const txt = overviewCmd.trim();
                                                if (!txt) return;
                                                setOverviewCmd("");
                                                setChatDockOpen(true);
                                                void handleAssistantSend(txt);
                                            }}
                                            data-busy={chatBusy}
                                            className="studio-ai-bar flex shrink-0 items-center gap-2.5 rounded-2xl p-1.5 pl-3.5"
                                        >
                                            <svg width={15} height={15} viewBox="0 0 24 24" fill="currentColor" className="shrink-0 text-accent">
                                                <path d={iconPaths.googlegemini} />
                                            </svg>
                                            <input
                                                value={overviewCmd}
                                                onChange={(e) => setOverviewCmd(e.target.value)}
                                                placeholder="Ask AI to add or edit anything... e.g. 'Docker, PostgreSQL, Figma add koro icon soho'"
                                                className="h-8 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[var(--text-muted)]"
                                            />
                                            <button
                                                type="submit"
                                                disabled={chatBusy || !overviewCmd.trim()}
                                                className="h-8 shrink-0 rounded-full px-4 font-heading text-xs font-bold transition-transform active:scale-[0.97] disabled:opacity-45"
                                                style={{ backgroundColor: "var(--accent)", color: "var(--accent-fg)" }}
                                            >
                                                {chatBusy ? "Working..." : "Run AI"}
                                            </button>
                                        </form>

                                        {status && !status.telegramLinked && (
                                            <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
                                                <span>
                                                    <strong>2FA Pending:</strong> Telegram bot e <code>/start</code> pathiye Security tab theke 1 click e link kore nao.
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => setTab("security")}
                                                    className="rounded-full border border-amber-400/60 px-3.5 py-1 text-xs font-bold"
                                                >
                                                    Link Telegram
                                                </button>
                                            </div>
                                        )}

                                        {/* 4 Interactive 3D KPI Tiles */}
                                        <div className="grid shrink-0 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
                                            {[
                                                {
                                                    label: "Projects",
                                                    val: projects.length,
                                                    note: `${projects.filter((p) => p.featured).length} featured builds`,
                                                    go: "projects" as TabId,
                                                },
                                                {
                                                    label: "Skills",
                                                    val: skills.length,
                                                    note: "Globe & matrix nodes",
                                                    go: "skills" as TabId,
                                                },
                                                {
                                                    label: "Contacts",
                                                    val: contacts.length,
                                                    note: "Active channels",
                                                    go: "contacts" as TabId,
                                                },
                                                {
                                                    label: "Sessions",
                                                    val: status?.sessionCount ?? 1,
                                                    note: `${status?.auditCount ?? 0} audit events`,
                                                    go: "security" as TabId,
                                                },
                                            ].map((kpi) => (
                                                <TiltCard3D key={kpi.label} maxTilt={7} className="rounded-[20px]">
                                                    <button
                                                        type="button"
                                                        onClick={() => setTab(kpi.go)}
                                                        className="flex w-full items-center justify-between gap-3 rounded-[20px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)] px-4 py-3 text-left transition-colors hover:border-[var(--accent)]"
                                                    >
                                                        <div className="min-w-0">
                                                            <span className="block text-[11.5px] font-semibold text-[var(--text-muted)]">
                                                                {kpi.label}
                                                            </span>
                                                            <span className="mt-0.5 block truncate text-[11px] font-medium text-accent">
                                                                {kpi.note}
                                                            </span>
                                                        </div>
                                                        <span className="font-heading text-3xl font-extrabold leading-none tabular-nums text-[var(--text-primary)]">
                                                            {kpi.val}
                                                        </span>
                                                    </button>
                                                </TiltCard3D>
                                            ))}
                                        </div>

                                        {/* Section Visibility ON/OFF Toggle Switches (Auto-Save Live!) */}
                                        <div className="shrink-0 rounded-[20px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)] px-4 py-2.5 sm:px-5">
                                            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                                                    <h2 className="font-heading text-sm font-bold text-[var(--text-primary)]">
                                                        Website Sections ON / OFF
                                                    </h2>
                                                    <p className="text-[11px] text-[var(--text-muted)]">
                                                        Click korlei live site e instant hide/show hobe.
                                                    </p>
                                                </div>
                                                <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 font-mono-code text-[9.5px] font-semibold uppercase tracking-wider text-emerald-400">
                                                    Auto-save Live
                                                </span>
                                            </div>
                                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8">
                                                {(
                                                    [
                                                        ["projects", "Projects"],
                                                        ["skills", "Skills"],
                                                        ["certificates", "Certificates"],
                                                        ["about", "About"],
                                                        ["contact", "Contact"],
                                                        ["liveClock", "Live Clock"],
                                                        ["liveChat", "Live Chat"],
                                                        ["engineerCat", "Hero Cat"],
                                                    ] as const
                                                ).map(([key, label]) => {
                                                    const active = siteConfig.sections
                                                        ? (siteConfig.sections[key] ?? true)
                                                        : true;
                                                    return (
                                                        <button
                                                            key={key}
                                                            type="button"
                                                            role="switch"
                                                            aria-checked={active}
                                                            onClick={async () => {
                                                                const prevConfig = siteConfig;
                                                                const nextConfig: SiteConfig = {
                                                                    ...siteConfig,
                                                                    sections: {
                                                                        projects: siteConfig.sections?.projects ?? true,
                                                                        skills: siteConfig.sections?.skills ?? true,
                                                                        certificates: siteConfig.sections?.certificates ?? true,
                                                                        about: siteConfig.sections?.about ?? true,
                                                                        contact: siteConfig.sections?.contact ?? true,
                                                                        liveClock: siteConfig.sections?.liveClock ?? true,
                                                                        liveChat: siteConfig.sections?.liveChat ?? true,
                                                                        engineerCat: siteConfig.sections?.engineerCat ?? true,
                                                                        catSleep: siteConfig.sections?.catSleep ?? true,
                                                                        catGreet: siteConfig.sections?.catGreet ?? true,
                                                                        catPlay: siteConfig.sections?.catPlay ?? true,
                                                                        [key]: !active,
                                                                    },
                                                                };
                                                                setSiteConfig(nextConfig);
                                                                const ok = await saveSiteConfig(nextConfig);
                                                                if (ok) {
                                                                    notify(`${label} turned ${!active ? "ON" : "OFF"} — live site updated!`);
                                                                } else {
                                                                    setSiteConfig(prevConfig);
                                                                }
                                                            }}
                                                            className="flex items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 text-left transition-colors"
                                                            style={{
                                                                borderColor: active
                                                                    ? "color-mix(in srgb, #34d399 45%, transparent)"
                                                                    : "var(--border-color)",
                                                                backgroundColor: active
                                                                    ? "rgba(16,185,129,0.08)"
                                                                    : "var(--surface-recessed)",
                                                            }}
                                                        >
                                                            <div className="min-w-0">
                                                                <span className="block truncate text-xs font-semibold text-[var(--text-primary)]">
                                                                    {label}
                                                                </span>
                                                                <span
                                                                    className="font-mono-code text-[10px] font-bold uppercase"
                                                                    style={{
                                                                        color: active
                                                                            ? "#34d399"
                                                                            : "var(--text-muted)",
                                                                    }}
                                                                >
                                                                    {active ? "ON" : "OFF"}
                                                                </span>
                                                            </div>
                                                            <span
                                                                aria-hidden="true"
                                                                className="relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200"
                                                                style={{
                                                                    backgroundColor: active
                                                                        ? "#10b981"
                                                                        : "var(--border-hover)",
                                                                }}
                                                            >
                                                                <span
                                                                    className="inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform duration-200"
                                                                    style={{
                                                                        transform: active
                                                                            ? "translateX(18px)"
                                                                            : "translateX(3px)",
                                                                    }}
                                                                />
                                                            </span>
                                                        </button>
                                                    );
                                                })}
                                            </div>

                                            {/* Granular Hero Cat Movement Permissions */}
                                            <div
                                                className={`mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--surface-recessed)]/70 px-3 py-2 transition-opacity ${
                                                    siteConfig.sections?.engineerCat === false ? "opacity-45" : ""
                                                }`}
                                            >
                                                <div className="flex flex-wrap items-baseline gap-2">
                                                    <span className="font-mono-code text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                                                        Cat Actions
                                                    </span>
                                                    <span className="text-[11px] text-[var(--text-muted)]">
                                                        Sudhu Sleep ba iccha moto je kono combo rakho
                                                    </span>
                                                </div>
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    {(
                                                        [
                                                            ["catSleep", "Sleep"],
                                                            ["catGreet", "Say Hi"],
                                                            ["catPlay", "Play"],
                                                        ] as const
                                                    ).map(([catKey, catLabel]) => {
                                                        const enabled = siteConfig.sections?.[catKey] !== false;
                                                        return (
                                                            <button
                                                                key={catKey}
                                                                type="button"
                                                                role="switch"
                                                                aria-checked={enabled}
                                                                disabled={siteConfig.sections?.engineerCat === false}
                                                                onClick={async () => {
                                                                    const prevConfig = siteConfig;
                                                                    const nextConfig: SiteConfig = {
                                                                        ...siteConfig,
                                                                        sections: {
                                                                            projects: siteConfig.sections?.projects ?? true,
                                                                            skills: siteConfig.sections?.skills ?? true,
                                                                            certificates: siteConfig.sections?.certificates ?? true,
                                                                            about: siteConfig.sections?.about ?? true,
                                                                            contact: siteConfig.sections?.contact ?? true,
                                                                            liveClock: siteConfig.sections?.liveClock ?? true,
                                                                            liveChat: siteConfig.sections?.liveChat ?? true,
                                                                            engineerCat: siteConfig.sections?.engineerCat ?? true,
                                                                            catSleep: siteConfig.sections?.catSleep ?? true,
                                                                            catGreet: siteConfig.sections?.catGreet ?? true,
                                                                            catPlay: siteConfig.sections?.catPlay ?? true,
                                                                            [catKey]: !enabled,
                                                                        },
                                                                    };
                                                                    setSiteConfig(nextConfig);
                                                                    const ok = await saveSiteConfig(nextConfig);
                                                                    if (ok) {
                                                                        notify(`Cat "${catLabel}" turned ${!enabled ? "ON" : "OFF"} — live!`);
                                                                    } else {
                                                                        setSiteConfig(prevConfig);
                                                                    }
                                                                }}
                                                                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono-code text-[10px] font-bold uppercase tracking-[0.1em] transition-colors disabled:cursor-not-allowed"
                                                                style={{
                                                                    borderColor: enabled
                                                                        ? "color-mix(in srgb, #34d399 50%, transparent)"
                                                                        : "var(--border-hover)",
                                                                    backgroundColor: enabled
                                                                        ? "rgba(16,185,129,0.14)"
                                                                        : "var(--bg-card-solid)",
                                                                    color: enabled
                                                                        ? "#34d399"
                                                                        : "var(--text-muted)",
                                                                }}
                                                            >
                                                                <span
                                                                    aria-hidden="true"
                                                                    className="h-1.5 w-1.5 rounded-full"
                                                                    style={{
                                                                        backgroundColor: enabled
                                                                            ? "#34d399"
                                                                            : "var(--text-muted)",
                                                                    }}
                                                                />
                                                                {catLabel}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Default Visitor Theme Control (MongoDB Auto-Save Live!) */}
                                        {(() => {
                                            const td = sanitizeThemeDefaults(siteConfig.themeDefaults);
                                            const activeDarkLabel =
                                                DARK_SWATCHES.find((s) => s.value === td.darkColor)?.label || td.darkColor;
                                            const activeLightLabel =
                                                LIGHT_SWATCHES.find((s) => s.value === td.lightColor)?.label || td.lightColor;

                                            const saveDefaultTheme = async (patch: Partial<SiteConfig["themeDefaults"]>) => {
                                                const prevConfig = siteConfig;
                                                const nextDefaults = { ...td, ...patch };
                                                const nextConfig: SiteConfig = {
                                                    ...siteConfig,
                                                    themeDefaults: nextDefaults,
                                                };
                                                setSiteConfig(nextConfig);
                                                const ok = await saveSiteConfig(nextConfig);
                                                if (ok) {
                                                    const chosen =
                                                        nextDefaults.mode === "light"
                                                            ? nextDefaults.lightColor
                                                            : nextDefaults.darkColor;
                                                    notify(`Default visitor theme saved: ${nextDefaults.mode.toUpperCase()} · ${chosen}`);
                                                } else {
                                                    setSiteConfig(prevConfig);
                                                }
                                            };

                                            return (
                                                <div className="shrink-0 rounded-[20px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)] px-4 py-2.5 sm:px-5">
                                                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                                        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                                                            <h2 className="font-heading text-sm font-bold text-[var(--text-primary)]">
                                                                Default Visitor Theme
                                                            </h2>
                                                            <p className="text-[11px] text-[var(--text-muted)]">
                                                                Notun visitor ei colour e dekhbe; client Navbar thekeo change korte parbe.
                                                            </p>
                                                        </div>
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <span className="rounded-full border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-2.5 py-0.5 font-mono-code text-[10px] font-semibold text-[var(--text-secondary)]">
                                                                Active: {td.mode.toUpperCase()} &middot;{" "}
                                                                {td.mode === "light" ? activeLightLabel : activeDarkLabel}
                                                            </span>
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    const targetColor =
                                                                        td.mode === "light" ? td.lightColor : td.darkColor;
                                                                    previewTheme(td.mode, targetColor);
                                                                    notify("Previewing exact default visitor theme!");
                                                                }}
                                                                className="rounded-full border border-[var(--accent)]/45 bg-[var(--accent-soft)] px-2.5 py-0.5 font-mono-code text-[10px] font-bold uppercase tracking-wider text-accent transition-opacity hover:opacity-85"
                                                            >
                                                                Preview Default
                                                            </button>
                                                        </div>
                                                    </div>

                                                    <div className="grid gap-2.5 xl:grid-cols-12">
                                                        {/* Default Mode Toggle */}
                                                        <div className="flex flex-col gap-1.5 xl:col-span-3">
                                                            <span className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                                                Default Mode
                                                            </span>
                                                            <div className="inline-flex w-fit items-center gap-1 rounded-full border border-[var(--border-hover)] bg-[var(--surface-recessed)] p-1">
                                                                {(["dark", "light"] as const).map((m) => {
                                                                    const on = td.mode === m;
                                                                    return (
                                                                        <button
                                                                            key={m}
                                                                            type="button"
                                                                            aria-pressed={on}
                                                                            onClick={() => saveDefaultTheme({ mode: m })}
                                                                            className="rounded-full px-3.5 py-1 font-mono-code text-[10.5px] font-bold uppercase tracking-wider transition-colors"
                                                                            style={{
                                                                                backgroundColor: on ? "var(--accent)" : "transparent",
                                                                                color: on ? "var(--accent-fg)" : "var(--text-secondary)",
                                                                            }}
                                                                        >
                                                                            {m}
                                                                        </button>
                                                                    );
                                                                })}
                                                            </div>
                                                        </div>

                                                        {/* Default Dark Color */}
                                                        <div className="flex flex-col gap-1.5 xl:col-span-5">
                                                            <span className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                                                Dark Default &middot; <span className="text-[var(--text-primary)]">{activeDarkLabel}</span>
                                                            </span>
                                                            <div className="flex flex-wrap items-center gap-1.5">
                                                                {DARK_SWATCHES.map((sw) => {
                                                                    const active = td.darkColor === sw.value;
                                                                    return (
                                                                        <button
                                                                            key={sw.value}
                                                                            type="button"
                                                                            title={`Default dark: ${sw.label}`}
                                                                            aria-label={`Set default dark theme to ${sw.label}`}
                                                                            aria-pressed={active}
                                                                            onClick={() => saveDefaultTheme({ darkColor: sw.value })}
                                                                            className="flex h-7 w-7 items-center justify-center rounded-full border transition-transform hover:scale-110"
                                                                            style={{
                                                                                borderColor: active ? "var(--text-primary)" : "var(--border-hover)",
                                                                                boxShadow: active ? "0 0 0 2px var(--accent-soft)" : "none",
                                                                            }}
                                                                        >
                                                                            <span
                                                                                className="h-4 w-4 rounded-full"
                                                                                style={{ background: getSwatchBackground(sw) }}
                                                                            />
                                                                        </button>
                                                                    );
                                                                })}
                                                            </div>
                                                        </div>

                                                        {/* Default Light Color */}
                                                        <div className="flex flex-col gap-1.5 xl:col-span-4">
                                                            <span className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                                                Light Default &middot; <span className="text-[var(--text-primary)]">{activeLightLabel}</span>
                                                            </span>
                                                            <div className="flex flex-wrap items-center gap-1.5">
                                                                {LIGHT_SWATCHES.map((sw) => {
                                                                    const active = td.lightColor === sw.value;
                                                                    return (
                                                                        <button
                                                                            key={sw.value}
                                                                            type="button"
                                                                            title={`Default light: ${sw.label}`}
                                                                            aria-label={`Set default light theme to ${sw.label}`}
                                                                            aria-pressed={active}
                                                                            onClick={() => saveDefaultTheme({ lightColor: sw.value })}
                                                                            className="flex h-7 w-7 items-center justify-center rounded-full border transition-transform hover:scale-110"
                                                                            style={{
                                                                                borderColor: active ? "var(--text-primary)" : "var(--border-hover)",
                                                                                boxShadow: active ? "0 0 0 2px var(--accent-soft)" : "none",
                                                                            }}
                                                                        >
                                                                            <span
                                                                                className="h-4 w-4 rounded-full"
                                                                                style={{ background: getSwatchBackground(sw) }}
                                                                            />
                                                                        </button>
                                                                    );
                                                                })}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })()}

                                        {/* Bottom Balanced 2-Column Cockpit */}
                                        <div className="grid min-h-0 flex-1 gap-3 xl:grid-cols-12">
                                            {/* Integrations + DB Sync */}
                                            <div className="flex flex-col justify-between gap-2.5 rounded-[20px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)] px-4 py-3.5 xl:col-span-6">
                                                <div>
                                                    <h2 className="font-heading text-base font-bold">
                                                        System &amp; Integrations
                                                    </h2>
                                                    <div className="mt-2 flex flex-col gap-1.5 text-[13px]">
                                                        {[
                                                            ["MongoDB Atlas", status?.dbConfigured],
                                                            ["Cloudinary CDN", status?.cloudinaryConfigured],
                                                            ["Gemini AI (3.5 Flash-Lite · Fast)", status?.geminiConfigured],
                                                            ["Telegram Bot Token", status?.telegramBotConfigured],
                                                            ["Telegram 2FA Linked", status?.telegramLinked],
                                                        ].map(([label, ok]) => (
                                                            <div
                                                                key={String(label)}
                                                                className="flex items-center justify-between border-b border-[var(--border-color)]/60 pb-1.5"
                                                            >
                                                                <span className="text-[var(--text-secondary)]">
                                                                    {label}
                                                                </span>
                                                                <span
                                                                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                                                        ok
                                                                            ? "bg-emerald-500/15 text-emerald-400"
                                                                            : "bg-amber-500/15 text-amber-300"
                                                                    }`}
                                                                >
                                                                    {ok ? "Ready" : "Pending"}
                                                                </span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>

                                                <div className="flex flex-wrap gap-2 pt-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSeed(false)}
                                                        className="rounded-full px-4 py-2 font-heading text-xs font-bold transition-transform hover:-translate-y-0.5 active:scale-[0.98]"
                                                        style={{
                                                            backgroundColor: "var(--accent)",
                                                            color: "var(--accent-fg)",
                                                        }}
                                                    >
                                                        Sync missing to DB
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSeed(true)}
                                                        className="rounded-full border border-amber-500/45 px-4 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/10"
                                                    >
                                                        Reset DB from static
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Visual Skill Breakdown + Quick Actions */}
                                            <div className="flex flex-col justify-between gap-2.5 rounded-[20px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)] px-4 py-3.5 xl:col-span-6">
                                                <div>
                                                    <div className="flex items-center justify-between">
                                                        <h2 className="font-heading text-base font-bold">
                                                            Stack Breakdown
                                                        </h2>
                                                        <button
                                                            type="button"
                                                            onClick={() => setTab("skills")}
                                                            className="text-xs font-semibold text-accent hover:underline"
                                                        >
                                                            Edit skills
                                                        </button>
                                                    </div>

                                                    <div className="mt-2.5 flex flex-col gap-2.5">
                                                        {skillBreakdown.map((item) => (
                                                            <div key={item.cat} className="flex flex-col gap-1">
                                                                <div className="flex items-center justify-between text-[13px]">
                                                                    <span className="font-medium text-[var(--text-primary)]">
                                                                        {item.cat}{" "}
                                                                        <span className="text-[var(--text-muted)]">
                                                                            ({item.count})
                                                                        </span>
                                                                    </span>
                                                                    <span className="font-mono-code text-[11px] font-bold tabular-nums text-accent">
                                                                        Avg {item.avg}%
                                                                    </span>
                                                                </div>
                                                                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-recessed)]">
                                                                    <div
                                                                        className="h-full rounded-full transition-all duration-500"
                                                                        style={{
                                                                            width: `${item.avg}%`,
                                                                            backgroundColor: "var(--accent)",
                                                                        }}
                                                                    />
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>

                                                <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-3">
                                                    <button
                                                        type="button"
                                                        onClick={() => setTab("projects")}
                                                        className="rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-3 py-2 text-xs font-semibold hover:border-[var(--accent)] hover:text-accent"
                                                    >
                                                        3D Projects
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setTab("about");
                                                            setAboutSubTab("bio");
                                                        }}
                                                        className="rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-3 py-2 text-xs font-semibold hover:border-[var(--accent)] hover:text-accent"
                                                    >
                                                        Upload CV
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setTab("assistant")}
                                                        className="col-span-2 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-3 py-2 text-xs font-bold text-accent sm:col-span-1"
                                                    >
                                                        Open AI Chat
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* ===================================== BRAND & MEDIA */}
                                {tab === "brand" && (
                                    <div key="tab-brand" className="studio-view-enter flex h-full min-h-0 flex-col overflow-hidden rounded-[22px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)]">
                                        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--border-color)] px-5 py-3.5">
                                            <div className="flex items-center gap-2">
                                                {(["identity", "media"] as const).map((sub) => (
                                                    <button
                                                        key={sub}
                                                        type="button"
                                                        onClick={() => setBrandSubTab(sub)}
                                                        className="rounded-full px-4 py-1.5 text-sm font-semibold transition-colors"
                                                        style={{
                                                            backgroundColor:
                                                                brandSubTab === sub
                                                                    ? "var(--accent)"
                                                                    : "var(--surface-recessed)",
                                                            color:
                                                                brandSubTab === sub
                                                                    ? "var(--accent-fg)"
                                                                    : "var(--text-secondary)",
                                                        }}
                                                    >
                                                        {sub === "identity" ? "Identity & Copy" : "Logos & Portraits"}
                                                    </button>
                                                ))}
                                            </div>

                                            <button
                                                type="button"
                                                onClick={async () => {
                                                    const ok = await saveSiteConfig();
                                                    if (ok) notify("Brand & media saved — live portfolio updated!");
                                                }}
                                                className="rounded-full px-5 py-2 font-heading text-sm font-bold"
                                                style={{ backgroundColor: "var(--accent)", color: "var(--accent-fg)" }}
                                            >
                                                {dirtyFlags.brand ? "Save Changes *" : "Save Brand"}
                                            </button>
                                        </div>

                                        <div className="studio-scroll flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
                                            {brandSubTab === "identity" && (
                                                <form
                                                    data-busy={brandAiBusy}
                                                    onSubmit={async (e) => {
                                                        e.preventDefault();
                                                        const inst = aiBarInput.trim() || "Make motto, summary line, and headline roles sharper for international remote full-stack jobs.";
                                                        setBrandAiBusy(true);
                                                        try {
                                                            const res = await fetch("/api/admin/ai/enhance", {
                                                                method: "POST",
                                                                headers: { "Content-Type": "application/json" },
                                                                body: JSON.stringify({
                                                                    target: "brand",
                                                                    instruction: inst,
                                                                    context: {
                                                                        motto: siteConfig.brand.motto,
                                                                        summary: siteConfig.profile.summary,
                                                                        headlineRoles: siteConfig.profile.headlineRoles,
                                                                    },
                                                                }),
                                                            });
                                                            const data = await res.json();
                                                            if (!res.ok || !data.patch) {
                                                                notify(data.error || "AI enhance failed.", "err");
                                                                return;
                                                            }
                                                            const p = data.patch as Record<string, unknown>;
                                                            setSiteConfig({
                                                                ...siteConfig,
                                                                brand: {
                                                                    ...siteConfig.brand,
                                                                    motto: typeof p.motto === "string" ? p.motto : siteConfig.brand.motto,
                                                                    heroWordmark: typeof p.heroWordmark === "string" && p.heroWordmark.trim() ? p.heroWordmark.trim().toUpperCase().slice(0, 20) : siteConfig.brand.heroWordmark,
                                                                },
                                                                profile: {
                                                                    ...siteConfig.profile,
                                                                    summary: typeof p.summaryLine === "string" ? p.summaryLine : siteConfig.profile.summary,
                                                                    headlineRoles: Array.isArray(p.headlineRoles) ? p.headlineRoles.map(String) : siteConfig.profile.headlineRoles,
                                                                    locationLabel: typeof p.locationLabel === "string" ? p.locationLabel : siteConfig.profile.locationLabel,
                                                                },
                                                            });
                                                            setAiBarInput("");
                                                            notify(data.summary || "AI updated brand copy!");
                                                        } catch {
                                                            notify("AI error.", "err");
                                                        } finally {
                                                            setBrandAiBusy(false);
                                                        }
                                                    }}
                                                    className="studio-ai-bar flex items-center gap-2.5 rounded-2xl p-2 pl-4"
                                                >
                                                    <svg width={15} height={15} viewBox="0 0 24 24" fill="currentColor" className="shrink-0 text-accent">
                                                        <path d={iconPaths.googlegemini} />
                                                    </svg>
                                                    <input
                                                        value={aiBarInput}
                                                        onChange={(e) => setAiBarInput(e.target.value)}
                                                        placeholder="AI Brand Copy... e.g. 'Make my motto & roles stronger for remote SaaS teams'"
                                                        className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[var(--text-muted)]"
                                                    />
                                                    <button
                                                        type="submit"
                                                        disabled={brandAiBusy}
                                                        className="h-9 shrink-0 rounded-full px-4 font-heading text-xs font-bold disabled:opacity-45"
                                                        style={{ backgroundColor: "var(--accent)", color: "var(--accent-fg)" }}
                                                    >
                                                        {brandAiBusy ? "Rewriting..." : "AI Rewrite"}
                                                    </button>
                                                </form>
                                            )}
                                            {brandSubTab === "identity" ? (
                                                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                                    <label className="flex flex-col gap-1.5">
                                                        <span className="text-xs font-semibold text-[var(--text-secondary)]">Full name</span>
                                                        <input value={siteConfig.brand.fullName} onChange={(e) => setSiteConfig({ ...siteConfig, brand: { ...siteConfig.brand, fullName: e.target.value } })} className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 text-sm outline-none focus:border-[var(--accent)]" />
                                                    </label>
                                                    <label className="flex flex-col gap-1.5">
                                                        <span className="text-xs font-semibold text-[var(--text-secondary)]">Brand first</span>
                                                        <input value={siteConfig.brand.first} onChange={(e) => setSiteConfig({ ...siteConfig, brand: { ...siteConfig.brand, first: e.target.value } })} className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 text-sm outline-none focus:border-[var(--accent)]" />
                                                    </label>
                                                    <label className="flex flex-col gap-1.5">
                                                        <span className="text-xs font-semibold text-[var(--text-secondary)]">Brand last</span>
                                                        <input value={siteConfig.brand.last} onChange={(e) => setSiteConfig({ ...siteConfig, brand: { ...siteConfig.brand, last: e.target.value } })} className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 text-sm outline-none focus:border-[var(--accent)]" />
                                                    </label>
                                                    <label className="flex flex-col gap-1.5 sm:col-span-2">
                                                        <span className="text-xs font-semibold text-[var(--text-secondary)]">Motto / tagline</span>
                                                        <input value={siteConfig.brand.motto} onChange={(e) => setSiteConfig({ ...siteConfig, brand: { ...siteConfig.brand, motto: e.target.value } })} className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 text-sm outline-none focus:border-[var(--accent)]" />
                                                    </label>
                                                    <label className="flex flex-col gap-1.5">
                                                        <span className="text-xs font-semibold text-[var(--text-secondary)]">Edition</span>
                                                        <input value={siteConfig.brand.edition} onChange={(e) => setSiteConfig({ ...siteConfig, brand: { ...siteConfig.brand, edition: e.target.value } })} className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 text-sm outline-none focus:border-[var(--accent)]" />
                                                    </label>
                                                    <label className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-3">
                                                        <span className="text-xs font-semibold text-[var(--text-secondary)]">
                                                            Hero giant wordmark <span className="font-normal text-[var(--text-muted)]">(big text behind your portrait — e.g. ENGINEER, DEVELOPER, BUILDER)</span>
                                                        </span>
                                                        <input
                                                            value={siteConfig.brand.heroWordmark ?? "ENGINEER"}
                                                            maxLength={20}
                                                            placeholder="ENGINEER"
                                                            onChange={(e) =>
                                                                setSiteConfig({
                                                                    ...siteConfig,
                                                                    brand: {
                                                                        ...siteConfig.brand,
                                                                        heroWordmark: e.target.value.toUpperCase(),
                                                                    },
                                                                })
                                                            }
                                                            className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 font-poster text-sm font-bold uppercase tracking-[0.12em] outline-none focus:border-[var(--accent)]"
                                                        />
                                                    </label>
                                                    <label className="flex flex-col gap-1.5 sm:col-span-2">
                                                        <span className="text-xs font-semibold text-[var(--text-secondary)]">Summary line</span>
                                                        <input value={siteConfig.profile.summary} onChange={(e) => setSiteConfig({ ...siteConfig, profile: { ...siteConfig.profile, summary: e.target.value } })} className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 text-sm outline-none focus:border-[var(--accent)]" />
                                                    </label>
                                                    <label className="flex flex-col gap-1.5">
                                                        <span className="text-xs font-semibold text-[var(--text-secondary)]">Location</span>
                                                        <input value={siteConfig.profile.locationLabel} onChange={(e) => setSiteConfig({ ...siteConfig, profile: { ...siteConfig.profile, locationLabel: e.target.value } })} className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 text-sm outline-none focus:border-[var(--accent)]" />
                                                    </label>
                                                    <label className="flex flex-col gap-1.5 sm:col-span-2">
                                                        <span className="text-xs font-semibold text-[var(--text-secondary)]">Headline roles (comma separated)</span>
                                                        <input value={siteConfig.profile.headlineRoles.join(", ")} onChange={(e) => setSiteConfig({ ...siteConfig, profile: { ...siteConfig.profile, headlineRoles: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) } })} className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 text-sm outline-none focus:border-[var(--accent)]" />
                                                    </label>
                                                    <label className="flex flex-col gap-1.5">
                                                        <span className="text-xs font-semibold text-[var(--text-secondary)]">Default site mode</span>
                                                        <select value={siteConfig.themeDefaults.mode} onChange={(e) => setSiteConfig({ ...siteConfig, themeDefaults: { ...siteConfig.themeDefaults, mode: e.target.value as "dark" | "light" } })} className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 text-sm outline-none focus:border-[var(--accent)]">
                                                            <option value="dark">Dark</option>
                                                            <option value="light">Light</option>
                                                        </select>
                                                    </label>
                                                </div>
                                            ) : (
                                                <div className="flex flex-col gap-4">
                                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                                        <p className="text-sm text-[var(--text-secondary)]">
                                                            Logos &amp; portraits auto-convert to crisp transparent PNGs (AI cutout for portraits, edge-clean for logos).
                                                        </p>
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <button
                                                                type="button"
                                                                role="switch"
                                                                aria-checked={autoRemoveBg}
                                                                onClick={() => setAutoRemoveBg((v) => !v)}
                                                                className="inline-flex h-8 items-center gap-2 rounded-full border px-3 text-xs font-semibold transition-colors"
                                                                style={{
                                                                    borderColor: autoRemoveBg
                                                                        ? "color-mix(in srgb, #34d399 45%, transparent)"
                                                                        : "var(--border-hover)",
                                                                    backgroundColor: autoRemoveBg
                                                                        ? "rgba(16,185,129,0.1)"
                                                                        : "var(--surface-recessed)",
                                                                    color: autoRemoveBg ? "#34d399" : "var(--text-muted)",
                                                                }}
                                                            >
                                                                <span>Auto Remove BG</span>
                                                                <span
                                                                    aria-hidden="true"
                                                                    className="relative inline-flex h-4 w-7 items-center rounded-full"
                                                                    style={{ backgroundColor: autoRemoveBg ? "#10b981" : "var(--border-hover)" }}
                                                                >
                                                                    <span
                                                                        className="h-3 w-3 rounded-full bg-white shadow transition-transform"
                                                                        style={{ transform: autoRemoveBg ? "translateX(14px)" : "translateX(2px)" }}
                                                                    />
                                                                </span>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => setAssetPreviewDark((v) => !v)}
                                                                className="h-8 rounded-full border border-[var(--border-hover)] px-3.5 text-xs font-semibold"
                                                            >
                                                                Preview bg: {assetPreviewDark ? "Dark" : "Light"}
                                                            </button>
                                                        </div>
                                                    </div>
                                                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                                                        {[
                                                            { key: "logoDark", label: "Logo (Dark)", badge: "Auto Transparent", slot: "logo", url: siteConfig.brand.logoDark || "/whiteLogo.png", onSet: (u: string) => setSiteConfig({ ...siteConfig, brand: { ...siteConfig.brand, logoDark: u } }) },
                                                            { key: "logoLight", label: "Logo (Light)", badge: "Auto Transparent", slot: "logo", url: siteConfig.brand.logoLight || "/blackLogo.jpg", onSet: (u: string) => setSiteConfig({ ...siteConfig, brand: { ...siteConfig.brand, logoLight: u } }) },
                                                            { key: "heroDark", label: "Hero (Dark)", badge: "AI Cutout", slot: "portrait", url: siteConfig.profile.portraitDark, onSet: (u: string) => setSiteConfig({ ...siteConfig, profile: { ...siteConfig.profile, portraitDark: u } }) },
                                                            { key: "heroLight", label: "Hero (Light)", badge: "AI Cutout", slot: "portrait", url: siteConfig.profile.portraitLight, onSet: (u: string) => setSiteConfig({ ...siteConfig, profile: { ...siteConfig.profile, portraitLight: u } }) },
                                                            { key: "idCard", label: "ID Card Photo", badge: "AI Cutout", slot: "portrait", url: siteConfig.profile.idCardPortrait || "/about-redoy-dualtone-v4.png", onSet: (u: string) => setSiteConfig({ ...siteConfig, profile: { ...siteConfig.profile, idCardPortrait: u } }) },
                                                        ].map((asset) => {
                                                            const isBusy = uploadingSlot === asset.slot + asset.key;
                                                            return (
                                                                <div key={asset.key} className="flex flex-col gap-3 rounded-2xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] p-3.5">
                                                                    <div className="flex items-center justify-between gap-1">
                                                                        <span className="truncate font-heading text-sm font-bold">{asset.label}</span>
                                                                        {autoRemoveBg && (
                                                                            <span className="shrink-0 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 font-mono-code text-[9px] font-bold text-accent">
                                                                                {asset.badge}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                    <div
                                                                        className="flex h-36 items-center justify-center overflow-hidden rounded-xl border border-[var(--border-color)] p-2"
                                                                        style={{ backgroundColor: assetPreviewDark ? "#0d0d12" : "#f4f4f5" }}
                                                                    >
                                                                        <img src={asset.url} alt={asset.label} className="max-h-full max-w-full object-contain" />
                                                                    </div>
                                                                    <label className="cursor-pointer rounded-full border border-[var(--accent)]/60 bg-[var(--accent-soft)] py-2 text-center text-xs font-bold text-accent hover:bg-[var(--accent)] hover:text-[var(--accent-fg)]">
                                                                        {isBusy
                                                                            ? uploadProgress !== null
                                                                                ? `AI Cleaning ${uploadProgress}%`
                                                                                : "Uploading..."
                                                                            : "Replace"}
                                                                        <input
                                                                            type="file"
                                                                            accept="image/png,image/jpeg,image/webp"
                                                                            className="hidden"
                                                                            onChange={(e) => {
                                                                                void uploadAsset(e.target.files?.[0], asset.key, asset.slot, asset.onSet);
                                                                                e.target.value = "";
                                                                            }}
                                                                        />
                                                                    </label>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {/* ===================================== PROJECTS (3D ZERO-SCROLL) */}
                                {tab === "projects" && (
                                    <div key="tab-projects" className="studio-view-enter h-full min-h-0">
                                        <AdminProjectsTab
                                            projects={projects}
                                            dirty={dirtyFlags.projects}
                                            onChange={setProjects}
                                            onSave={async (next) => {
                                                await saveProjects(next);
                                            }}
                                            onNotify={notify}
                                        />
                                    </div>
                                )}

                                {/* ===================================== SKILLS */}
                                {tab === "skills" && (
                                    <div key="tab-skills" className="studio-view-enter flex h-full min-h-0 flex-col overflow-hidden rounded-[22px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)]">
                                        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--border-color)] px-5 py-3.5">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <input
                                                    type="search"
                                                    value={skillQuery}
                                                    onChange={(e) => setSkillQuery(e.target.value)}
                                                    placeholder="Search skills..."
                                                    className="h-9 w-44 rounded-full border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-3.5 text-sm outline-none focus:border-[var(--accent)]"
                                                />
                                                {(["All", "Frontend", "Backend", "Tools", "AI"] as const).map((cat) => (
                                                    <button
                                                        key={cat}
                                                        type="button"
                                                        onClick={() => {
                                                            setSkillFilter(cat);
                                                            setSkillsPage(1);
                                                        }}
                                                        className="rounded-full px-3 py-1 text-xs font-semibold transition-colors"
                                                        style={{
                                                            backgroundColor:
                                                                skillFilter === cat
                                                                    ? "var(--accent)"
                                                                    : "var(--surface-recessed)",
                                                            color:
                                                                skillFilter === cat
                                                                    ? "var(--accent-fg)"
                                                                    : "var(--text-secondary)",
                                                        }}
                                                    >
                                                        {cat}
                                                    </button>
                                                ))}
                                            </div>

                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setNewSkillDraft({
                                                            name: "",
                                                            icon: "monogram",
                                                            category:
                                                                skillFilter === "All"
                                                                    ? "AI"
                                                                    : skillFilter,
                                                            level: 80,
                                                            color: "#d9526f",
                                                        });
                                                        setPresetQuery("");
                                                        setAddSkillOpen(true);
                                                    }}
                                                    className="rounded-full border border-[var(--accent)]/60 bg-[var(--accent-soft)] px-4 py-2 text-xs font-bold text-accent hover:bg-[var(--accent)] hover:text-[var(--accent-fg)]"
                                                >
                                                    + Add Skill
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={saveSkills}
                                                    className="rounded-full px-5 py-2 font-heading text-sm font-bold"
                                                    style={{ backgroundColor: "var(--accent)", color: "var(--accent-fg)" }}
                                                >
                                                    {dirtyFlags.skills ? "Save Skills *" : "Save Skills"}
                                                </button>
                                            </div>
                                        </div>

                                        {/* AI Magic Multi-Skill Auto-Add Bar (Real SVG Icons!) */}
                                        <form
                                            data-busy={skillMagicBusy}
                                            onSubmit={async (e) => {
                                                e.preventDefault();
                                                const p = skillMagicInput.trim();
                                                if (!p) return;
                                                setSkillMagicBusy(true);
                                                try {
                                                    const res = await fetch("/api/admin/ai/skill-magic", {
                                                        method: "POST",
                                                        headers: { "Content-Type": "application/json" },
                                                        body: JSON.stringify({
                                                            prompt: p,
                                                            categoryHint: skillFilter === "All" ? undefined : skillFilter,
                                                        }),
                                                    });
                                                    const data = await res.json();
                                                    if (!res.ok || !Array.isArray(data.skills) || data.skills.length === 0) {
                                                        notify(data.error || "Could not detect skills.", "err");
                                                        return;
                                                    }
                                                    const incoming = data.skills as Skill[];
                                                    const existingNames = new Set(skills.map((s) => s.name.toLowerCase()));
                                                    const uniqueNew = incoming.filter((s) => !existingNames.has(s.name.toLowerCase()));
                                                    if (uniqueNew.length === 0) {
                                                        notify("Those skills are already in your list!");
                                                        return;
                                                    }
                                                    setSkills((prev) => [...uniqueNew, ...prev]);
                                                    setSkillRowIds((prev) => [...uniqueNew.map(() => nextSkillRowId()), ...prev]);
                                                    setSkillMagicInput("");
                                                    notify(
                                                        `Auto-added ${uniqueNew.length} skill${uniqueNew.length === 1 ? "" : "s"} with real icons! Click Save Skills (Ctrl+S).`
                                                    );
                                                } catch {
                                                    notify("AI skill add failed.", "err");
                                                } finally {
                                                    setSkillMagicBusy(false);
                                                }
                                            }}
                                            className="studio-ai-bar mx-5 mt-4 flex shrink-0 items-center gap-2.5 rounded-2xl p-2 pl-4"
                                        >
                                            <svg width={15} height={15} viewBox="0 0 24 24" fill="currentColor" className="shrink-0 text-accent">
                                                <path d={iconPaths.googlegemini} />
                                            </svg>
                                            <input
                                                value={skillMagicInput}
                                                onChange={(e) => setSkillMagicInput(e.target.value)}
                                                placeholder="AI Auto-Add Skills + Real Icons... e.g. 'Docker, PostgreSQL, Supabase, Cursor, Figma'"
                                                className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[var(--text-muted)]"
                                            />
                                            <button
                                                type="submit"
                                                disabled={skillMagicBusy || !skillMagicInput.trim()}
                                                className="h-9 shrink-0 rounded-full px-4 font-heading text-xs font-bold transition-transform active:scale-[0.97] disabled:opacity-45"
                                                style={{ backgroundColor: "var(--accent)", color: "var(--accent-fg)" }}
                                            >
                                                {skillMagicBusy ? "Fetching icons..." : "Auto-Add"}
                                            </button>
                                        </form>

                                        {(() => {
                                            const SKILLS_PAGE_SIZE = 6;
                                            const totalSkillPages = Math.max(1, Math.ceil(filteredSkills.length / SKILLS_PAGE_SIZE));
                                            const safeSkillsPage = Math.min(skillsPage, totalSkillPages);
                                            const pagedSkills = filteredSkills.slice(
                                                (safeSkillsPage - 1) * SKILLS_PAGE_SIZE,
                                                safeSkillsPage * SKILLS_PAGE_SIZE
                                            );
                                            return (
                                                <>
                                                    <div className="grid min-h-0 flex-1 auto-rows-max gap-3 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
                                                        {pagedSkills.map(({ sk, idx }) => {
                                                const path = sk.iconPath || iconPaths[sk.icon];
                                                const rowKey = skillRowIds[idx] ?? `skill-idx-${idx}`;
                                                return (
                                                    <div key={rowKey} className="flex flex-col gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-recessed)] p-4 transition-colors hover:border-[var(--border-hover)]">
                                                        <div className="flex items-center gap-2.5">
                                                            <span
                                                                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-color)] bg-[var(--bg-card-solid)]"
                                                                style={{ color: sk.color.toUpperCase() === "#FFFFFF" ? "var(--text-primary)" : sk.color }}
                                                            >
                                                                {path ? (
                                                                    <svg width={18} height={18} viewBox="0 0 24 24" fill="currentColor">
                                                                        <path d={path} />
                                                                    </svg>
                                                                ) : (
                                                                    <span className="font-heading text-xs font-bold">
                                                                        {sk.name.slice(0, 2).toUpperCase() || "SK"}
                                                                    </span>
                                                                )}
                                                            </span>
                                                            <input
                                                                value={sk.name}
                                                                onChange={(e) => setSkills(skills.map((s, i) => (i === idx ? { ...s, name: e.target.value } : s)))}
                                                                placeholder="Skill name"
                                                                className="h-10 min-w-0 flex-1 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card-solid)] px-3 text-sm font-bold outline-none focus:border-[var(--accent)]"
                                                            />
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setSkills(skills.filter((_, i) => i !== idx));
                                                                    setSkillRowIds(skillRowIds.filter((_, i) => i !== idx));
                                                                }}
                                                                title={`Delete ${sk.name}`}
                                                                aria-label={`Delete ${sk.name}`}
                                                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-rose-500/35 bg-rose-500/10 text-rose-400 transition-colors hover:border-rose-400 hover:bg-rose-500/20 hover:text-rose-200"
                                                            >
                                                                <CloseIcon size={15} strokeWidth={2.5} />
                                                            </button>
                                                        </div>

                                                        <div className="grid grid-cols-[1fr_1fr_auto] gap-2 text-xs">
                                                            <select
                                                                value={sk.category}
                                                                onChange={(e) => setSkills(skills.map((s, i) => (i === idx ? { ...s, category: e.target.value as Skill["category"] } : s)))}
                                                                className="h-9 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card-solid)] px-2 outline-none"
                                                            >
                                                                <option value="Frontend">Frontend</option>
                                                                <option value="Backend">Backend</option>
                                                                <option value="Tools">Tools</option>
                                                                <option value="AI">AI</option>
                                                            </select>
                                                            <select
                                                                value={ICON_OPTIONS.includes(sk.icon) ? sk.icon : "monogram"}
                                                                onChange={(e) => setSkills(skills.map((s, i) => (i === idx ? { ...s, icon: e.target.value } : s)))}
                                                                className="h-9 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card-solid)] px-2 outline-none"
                                                            >
                                                                <option value="monogram">Monogram</option>
                                                                {ICON_OPTIONS.map((k) => (
                                                                    <option key={k} value={k}>
                                                                        {k}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                            <input
                                                                type="color"
                                                                value={/^#[0-9a-fA-F]{6}$/.test(sk.color) ? sk.color : "#ffffff"}
                                                                onChange={(e) => setSkills(skills.map((s, i) => (i === idx ? { ...s, color: e.target.value } : s)))}
                                                                className="h-9 w-9 cursor-pointer rounded-lg border border-[var(--border-color)] bg-transparent p-0.5"
                                                            />
                                                        </div>

                                                        <label className="flex items-center gap-3 text-sm">
                                                            <input
                                                                type="range"
                                                                min={1}
                                                                max={100}
                                                                value={sk.level}
                                                                onChange={(e) => setSkills(skills.map((s, i) => (i === idx ? { ...s, level: Number(e.target.value) } : s)))}
                                                                style={{ accentColor: "var(--accent)" }}
                                                                className="flex-1"
                                                            />
                                                            <span className="w-11 text-right font-mono-code text-sm font-bold tabular-nums text-accent">
                                                                {sk.level}%
                                                            </span>
                                                        </label>
                                                    </div>
                                                );
                                            })}
                                                    </div>
                                                    {filteredSkills.length > SKILLS_PAGE_SIZE && (
                                                        <div className="px-4 pb-3.5 sm:px-5">
                                                            <AdminPager
                                                                page={safeSkillsPage}
                                                                totalItems={filteredSkills.length}
                                                                pageSize={SKILLS_PAGE_SIZE}
                                                                onPageChange={setSkillsPage}
                                                                label="skills"
                                                            />
                                                        </div>
                                                    )}
                                                </>
                                            );
                                        })()}
                                    </div>
                                )}

                                {/* ===================================== ID CARD */}
                                {tab === "idcard" && (
                                    <div key="tab-idcard" className="studio-view-enter h-full min-h-0">
                                        <AdminIdCardTab
                                            siteConfig={siteConfig}
                                            aboutData={aboutData}
                                            dirty={dirtyFlags.brand}
                                            onChangeSiteConfig={setSiteConfig}
                                            onSave={saveSiteConfig}
                                            onUploadPhoto={uploadAsset}
                                            onNotify={notify}
                                        />
                                    </div>
                                )}

                                {/* ===================================== CERTIFICATES */}
                                {tab === "certificates" && (
                                    <div key="tab-certificates" className="studio-view-enter h-full min-h-0">
                                        <AdminCertificatesTab
                                            certificates={certificates}
                                            dirty={dirtyFlags.certificates}
                                            onChange={setCertificates}
                                            onSave={saveCertificates}
                                            onNotify={notify}
                                        />
                                    </div>
                                )}

                                {/* ===================================== ABOUT & CV */}
                                {tab === "about" && (
                                    <div key="tab-about" className="studio-view-enter flex h-full min-h-0 flex-col overflow-hidden rounded-[22px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)]">
                                        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--border-color)] px-5 py-3.5">
                                            <div className="flex items-center gap-2">
                                                {(["bio", "education", "experience"] as const).map((sub) => (
                                                    <button
                                                        key={sub}
                                                        type="button"
                                                        onClick={() => setAboutSubTab(sub)}
                                                        className="rounded-full px-4 py-1.5 text-sm font-semibold capitalize transition-colors"
                                                        style={{
                                                            backgroundColor:
                                                                aboutSubTab === sub
                                                                    ? "var(--accent)"
                                                                    : "var(--surface-recessed)",
                                                            color:
                                                                aboutSubTab === sub
                                                                    ? "var(--accent-fg)"
                                                                    : "var(--text-secondary)",
                                                        }}
                                                    >
                                                        {sub === "bio" ? "Bio & Resume PDF" : sub}
                                                    </button>
                                                ))}
                                            </div>
                                            <button
                                                type="button"
                                                onClick={saveAbout}
                                                className="rounded-full px-5 py-2 font-heading text-sm font-bold"
                                                style={{ backgroundColor: "var(--accent)", color: "var(--accent-fg)" }}
                                            >
                                                {dirtyFlags.about ? "Save About *" : "Save About & CV"}
                                            </button>
                                        </div>

                                        <div className="studio-scroll flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
                                            {aboutSubTab === "bio" && (
                                                <>
                                                    <form
                                                        data-busy={aboutAiBusy}
                                                        onSubmit={async (e) => {
                                                            e.preventDefault();
                                                            const inst = aiBarInput.trim() || "Rewrite bio1, bio2 and outsideCoding to sound crisp, confident, and recruiter-ready.";
                                                            setAboutAiBusy(true);
                                                            try {
                                                                const res = await fetch("/api/admin/ai/enhance", {
                                                                    method: "POST",
                                                                    headers: { "Content-Type": "application/json" },
                                                                    body: JSON.stringify({
                                                                        target: "bio",
                                                                        instruction: inst,
                                                                        context: {
                                                                            bio1: aboutData.bio1,
                                                                            bio2: aboutData.bio2,
                                                                            outsideCoding: aboutData.outsideCoding,
                                                                        },
                                                                    }),
                                                                });
                                                                const data = await res.json();
                                                                if (!res.ok || !data.patch) {
                                                                    notify(data.error || "AI rewrite failed.", "err");
                                                                    return;
                                                                }
                                                                const p = data.patch as Record<string, unknown>;
                                                                setAboutData({
                                                                    ...aboutData,
                                                                    bio1: typeof p.bio1 === "string" ? p.bio1 : aboutData.bio1,
                                                                    bio2: typeof p.bio2 === "string" ? p.bio2 : aboutData.bio2,
                                                                    outsideCoding: typeof p.outsideCoding === "string" ? p.outsideCoding : aboutData.outsideCoding,
                                                                });
                                                                setAiBarInput("");
                                                                notify(data.summary || "AI rewrote your bio!");
                                                            } catch {
                                                                notify("AI error.", "err");
                                                            } finally {
                                                                setAboutAiBusy(false);
                                                            }
                                                        }}
                                                        className="studio-ai-bar flex items-center gap-2.5 rounded-2xl p-2 pl-4"
                                                    >
                                                        <svg width={15} height={15} viewBox="0 0 24 24" fill="currentColor" className="shrink-0 text-accent">
                                                            <path d={iconPaths.googlegemini} />
                                                        </svg>
                                                        <input
                                                            value={aiBarInput}
                                                            onChange={(e) => setAiBarInput(e.target.value)}
                                                            placeholder="AI Rewrite Bio... e.g. 'Make it concise & strong for remote product startups'"
                                                            className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[var(--text-muted)]"
                                                        />
                                                        <button
                                                            type="submit"
                                                            disabled={aboutAiBusy}
                                                            className="h-9 shrink-0 rounded-full px-4 font-heading text-xs font-bold disabled:opacity-45"
                                                            style={{ backgroundColor: "var(--accent)", color: "var(--accent-fg)" }}
                                                        >
                                                            {aboutAiBusy ? "Rewriting..." : "AI Rewrite"}
                                                        </button>
                                                    </form>
                                                    {/* Separate Resume PDF & CV PDF Upload Cards */}
                                                    <div className="grid gap-3 lg:grid-cols-2">
                                                        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] p-4">
                                                            <div className="min-w-0 flex-1">
                                                                <p className="text-xs font-bold uppercase tracking-[0.06em] text-[var(--text-primary)]">
                                                                    Resume PDF
                                                                </p>
                                                                <p className="text-[11px] text-[var(--text-muted)]">
                                                                    About Me &amp; Mobile Menu &ldquo;Resume ↗&rdquo; button
                                                                </p>
                                                                <p className="mt-1 truncate font-mono-code text-xs text-accent">
                                                                    {aboutData.resumeUrl || "None"}
                                                                </p>
                                                            </div>
                                                            <div className="flex shrink-0 items-center gap-2">
                                                                {aboutData.resumeUrl && (
                                                                    <a
                                                                        href={aboutData.resumeUrl}
                                                                        target="_blank"
                                                                        rel="noreferrer"
                                                                        className="rounded-full border border-[var(--border-hover)] px-3 py-2 text-[11px] font-semibold text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-accent"
                                                                    >
                                                                        View ↗
                                                                    </a>
                                                                )}
                                                                <label className="cursor-pointer rounded-full border border-[var(--accent)] px-3.5 py-2 text-xs font-bold text-accent hover:bg-[var(--accent)] hover:text-[var(--accent-fg)]">
                                                                    {uploadingSlot === "rawresume" ? "Uploading..." : "Upload Resume"}
                                                                    <input
                                                                        type="file"
                                                                        accept="application/pdf"
                                                                        className="hidden"
                                                                        onChange={(e) =>
                                                                            uploadAsset(e.target.files?.[0], "resume", "raw", (url) => {
                                                                                setAboutData({ ...aboutData, resumeUrl: url });
                                                                                setSiteConfig({ ...siteConfig, profile: { ...siteConfig.profile, resumeUrl: url } });
                                                                                notify("Resume PDF uploaded! Click Save About to publish.");
                                                                            })
                                                                        }
                                                                    />
                                                                </label>
                                                            </div>
                                                        </div>

                                                        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] p-4">
                                                            <div className="min-w-0 flex-1">
                                                                <p className="text-xs font-bold uppercase tracking-[0.06em] text-[var(--text-primary)]">
                                                                    CV PDF
                                                                </p>
                                                                <p className="text-[11px] text-[var(--text-muted)]">
                                                                    Hero &ldquo;Download CV&rdquo; button (separate file)
                                                                </p>
                                                                <p className="mt-1 truncate font-mono-code text-xs text-accent">
                                                                    {aboutData.cvUrl || aboutData.resumeUrl || "None"}
                                                                </p>
                                                            </div>
                                                            <div className="flex shrink-0 items-center gap-2">
                                                                {(aboutData.cvUrl || aboutData.resumeUrl) && (
                                                                    <a
                                                                        href={aboutData.cvUrl || aboutData.resumeUrl || "#"}
                                                                        target="_blank"
                                                                        rel="noreferrer"
                                                                        className="rounded-full border border-[var(--border-hover)] px-3 py-2 text-[11px] font-semibold text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-accent"
                                                                    >
                                                                        View ↗
                                                                    </a>
                                                                )}
                                                                <label className="cursor-pointer rounded-full border border-[var(--accent)] px-3.5 py-2 text-xs font-bold text-accent hover:bg-[var(--accent)] hover:text-[var(--accent-fg)]">
                                                                    {uploadingSlot === "rawcv" ? "Uploading..." : "Upload CV"}
                                                                    <input
                                                                        type="file"
                                                                        accept="application/pdf"
                                                                        className="hidden"
                                                                        onChange={(e) =>
                                                                            uploadAsset(e.target.files?.[0], "cv", "raw", (url) => {
                                                                                setAboutData({ ...aboutData, cvUrl: url });
                                                                                setSiteConfig({ ...siteConfig, profile: { ...siteConfig.profile, cvUrl: url } });
                                                                                notify("CV PDF uploaded! Click Save About to publish.");
                                                                            })
                                                                        }
                                                                    />
                                                                </label>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="grid gap-4 lg:grid-cols-2">
                                                        <label className="flex flex-col gap-1.5">
                                                            <span className="text-xs font-semibold text-[var(--text-secondary)]">Bio paragraph 1</span>
                                                            <textarea rows={4} value={aboutData.bio1} onChange={(e) => setAboutData({ ...aboutData, bio1: e.target.value })} className="rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] p-4 text-[14.5px] leading-relaxed outline-none focus:border-[var(--accent)]" />
                                                        </label>
                                                        <label className="flex flex-col gap-1.5">
                                                            <span className="text-xs font-semibold text-[var(--text-secondary)]">Bio paragraph 2</span>
                                                            <textarea rows={4} value={aboutData.bio2} onChange={(e) => setAboutData({ ...aboutData, bio2: e.target.value })} className="rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] p-4 text-[14.5px] leading-relaxed outline-none focus:border-[var(--accent)]" />
                                                        </label>
                                                        <label className="flex flex-col gap-1.5">
                                                            <span className="text-xs font-semibold text-[var(--text-secondary)]">Outside coding</span>
                                                            <textarea rows={2} value={aboutData.outsideCoding} onChange={(e) => setAboutData({ ...aboutData, outsideCoding: e.target.value })} className="rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] p-4 text-[14.5px] leading-relaxed outline-none focus:border-[var(--accent)]" />
                                                        </label>
                                                        <label className="flex flex-col gap-1.5">
                                                            <span className="text-xs font-semibold text-[var(--text-secondary)]">Contact email</span>
                                                            <input value={aboutData.email} onChange={(e) => setAboutData({ ...aboutData, email: e.target.value })} className="h-12 rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] px-4 text-sm outline-none focus:border-[var(--accent)]" />
                                                        </label>
                                                    </div>
                                                </>
                                            )}

                                            {aboutSubTab === "education" && (
                                                <div className="flex flex-col gap-3">
                                                    <div className="flex justify-end">
                                                        <button
                                                            type="button"
                                                            onClick={() => setAboutData({ ...aboutData, education: [...aboutData.education, { degree: "New Degree", institution: "Institution", period: String(getDhakaYear()), grade: "GPA" }] })}
                                                            className="rounded-full border border-[var(--border-hover)] px-4 py-1.5 text-xs font-bold hover:border-[var(--accent)] hover:text-accent"
                                                        >
                                                            + Add Education
                                                        </button>
                                                    </div>
                                                    {(() => {
                                                        const EDU_PAGE_SIZE = 2;
                                                        const totalEduPages = Math.max(1, Math.ceil(aboutData.education.length / EDU_PAGE_SIZE));
                                                        const safeEduPage = Math.min(eduPage, totalEduPages);
                                                        const startEdu = (safeEduPage - 1) * EDU_PAGE_SIZE;
                                                        const pagedEdu = aboutData.education.slice(startEdu, startEdu + EDU_PAGE_SIZE);
                                                        return (
                                                            <>
                                                                <div className="grid gap-3 md:grid-cols-2">
                                                                    {pagedEdu.map((edu, localIdx) => {
                                                                        const idx = startEdu + localIdx;
                                                                        return (
                                                            <div key={idx} className="flex flex-col gap-2.5 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-recessed)] p-4">
                                                                <div className="flex items-center justify-between">
                                                                    <span className="text-xs font-semibold text-accent">Entry #{idx + 1}</span>
                                                                    <button
                                                                        type="button"
                                                                        title="Remove education entry"
                                                                        aria-label={`Remove education entry ${idx + 1}`}
                                                                        onClick={() => setAboutData({ ...aboutData, education: aboutData.education.filter((_, i) => i !== idx) })}
                                                                        className="inline-flex h-8 items-center gap-1 rounded-xl border border-rose-500/35 bg-rose-500/10 px-2.5 text-xs font-semibold text-rose-300 transition-colors hover:border-rose-400 hover:bg-rose-500/20 hover:text-rose-100"
                                                                    >
                                                                        <CloseIcon size={13} strokeWidth={2.5} />
                                                                        <span>Remove</span>
                                                                    </button>
                                                                </div>
                                                                <input value={edu.degree} onChange={(e) => setAboutData({ ...aboutData, education: aboutData.education.map((x, i) => (i === idx ? { ...x, degree: e.target.value } : x)) })} placeholder="Degree" className="h-10 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card-solid)] px-3 text-sm" />
                                                                <input value={edu.institution} onChange={(e) => setAboutData({ ...aboutData, education: aboutData.education.map((x, i) => (i === idx ? { ...x, institution: e.target.value } : x)) })} placeholder="Institution" className="h-10 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card-solid)] px-3 text-sm" />
                                                                <div className="grid grid-cols-2 gap-2">
                                                                    <input value={edu.period} onChange={(e) => setAboutData({ ...aboutData, education: aboutData.education.map((x, i) => (i === idx ? { ...x, period: e.target.value } : x)) })} placeholder="Period" className="h-10 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card-solid)] px-3 text-sm" />
                                                                    <input value={edu.grade} onChange={(e) => setAboutData({ ...aboutData, education: aboutData.education.map((x, i) => (i === idx ? { ...x, grade: e.target.value } : x)) })} placeholder="Grade" className="h-10 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card-solid)] px-3 text-sm" />
                                                                </div>
                                                            </div>
                                                                        );
                                                                    })}
                                                                </div>
                                                                <AdminPager
                                                                    page={safeEduPage}
                                                                    totalItems={aboutData.education.length}
                                                                    pageSize={EDU_PAGE_SIZE}
                                                                    onPageChange={setEduPage}
                                                                    label="entries"
                                                                />
                                                            </>
                                                        );
                                                    })()}
                                                </div>
                                            )}

                                            {aboutSubTab === "experience" && (
                                                <div className="flex flex-col gap-3">
                                                    <div className="flex justify-end">
                                                        <button
                                                            type="button"
                                                            onClick={() => setAboutData({ ...aboutData, experience: [...aboutData.experience, { role: "New Role", organization: "Company", period: String(getDhakaYear()), bullets: ["Key impact"] }] })}
                                                            className="rounded-full border border-[var(--border-hover)] px-4 py-1.5 text-xs font-bold hover:border-[var(--accent)] hover:text-accent"
                                                        >
                                                            + Add Experience
                                                        </button>
                                                    </div>
                                                    {(() => {
                                                        const EXP_PAGE_SIZE = 2;
                                                        const totalExpPages = Math.max(1, Math.ceil(aboutData.experience.length / EXP_PAGE_SIZE));
                                                        const safeExpPage = Math.min(expPage, totalExpPages);
                                                        const startExp = (safeExpPage - 1) * EXP_PAGE_SIZE;
                                                        const pagedExp = aboutData.experience.slice(startExp, startExp + EXP_PAGE_SIZE);
                                                        return (
                                                            <>
                                                                <div className="grid gap-3 md:grid-cols-2">
                                                                    {pagedExp.map((exp, localIdx) => {
                                                                        const idx = startExp + localIdx;
                                                                        return (
                                                            <div key={idx} className="flex flex-col gap-2.5 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-recessed)] p-4">
                                                                <div className="flex items-center justify-between gap-2">
                                                                    <span className="text-xs font-semibold text-accent">Role #{idx + 1}</span>
                                                                    <div className="flex items-center gap-3">
                                                                        <button
                                                                            type="button"
                                                                            disabled={aboutAiBusy}
                                                                            onClick={async () => {
                                                                                setAboutAiBusy(true);
                                                                                try {
                                                                                    const res = await fetch("/api/admin/ai/enhance", {
                                                                                        method: "POST",
                                                                                        headers: { "Content-Type": "application/json" },
                                                                                        body: JSON.stringify({
                                                                                            target: "experience",
                                                                                            instruction: "Polish this role title and turn bullets into crisp impact-driven resume bullets.",
                                                                                            context: exp,
                                                                                        }),
                                                                                    });
                                                                                    const data = await res.json();
                                                                                    if (res.ok && data.patch) {
                                                                                        const p = data.patch as Record<string, unknown>;
                                                                                        setAboutData({
                                                                                            ...aboutData,
                                                                                            experience: aboutData.experience.map((x, i) =>
                                                                                                i === idx
                                                                                                    ? {
                                                                                                          role: typeof p.role === "string" ? p.role : x.role,
                                                                                                          organization: typeof p.organization === "string" ? p.organization : x.organization,
                                                                                                          period: typeof p.period === "string" ? p.period : x.period,
                                                                                                          bullets: Array.isArray(p.bullets) ? p.bullets.map(String) : x.bullets,
                                                                                                      }
                                                                                                    : x
                                                                                            ),
                                                                                        });
                                                                                        notify(data.summary || "AI polished experience bullets!");
                                                                                    }
                                                                                } finally {
                                                                                    setAboutAiBusy(false);
                                                                                }
                                                                            }}
                                                                            className="text-xs font-semibold text-accent hover:underline disabled:opacity-45"
                                                                        >
                                                                            {aboutAiBusy ? "..." : "AI Polish"}
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            title="Remove experience entry"
                                                                            aria-label={`Remove experience entry ${idx + 1}`}
                                                                            onClick={() => setAboutData({ ...aboutData, experience: aboutData.experience.filter((_, i) => i !== idx) })}
                                                                            className="inline-flex h-8 items-center gap-1 rounded-xl border border-rose-500/35 bg-rose-500/10 px-2.5 text-xs font-semibold text-rose-300 transition-colors hover:border-rose-400 hover:bg-rose-500/20 hover:text-rose-100"
                                                                        >
                                                                            <CloseIcon size={13} strokeWidth={2.5} />
                                                                            <span>Remove</span>
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                                <input value={exp.role} onChange={(e) => setAboutData({ ...aboutData, experience: aboutData.experience.map((x, i) => (i === idx ? { ...x, role: e.target.value } : x)) })} placeholder="Role" className="h-10 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card-solid)] px-3 text-sm font-semibold" />
                                                                <div className="grid grid-cols-2 gap-2">
                                                                    <input value={exp.organization} onChange={(e) => setAboutData({ ...aboutData, experience: aboutData.experience.map((x, i) => (i === idx ? { ...x, organization: e.target.value } : x)) })} placeholder="Organization" className="h-10 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card-solid)] px-3 text-sm" />
                                                                    <input value={exp.period} onChange={(e) => setAboutData({ ...aboutData, experience: aboutData.experience.map((x, i) => (i === idx ? { ...x, period: e.target.value } : x)) })} placeholder="Period" className="h-10 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card-solid)] px-3 text-sm" />
                                                                </div>
                                                                <textarea rows={3} value={exp.bullets.join("\n")} onChange={(e) => setAboutData({ ...aboutData, experience: aboutData.experience.map((x, i) => (i === idx ? { ...x, bullets: e.target.value.split("\n").filter(Boolean) } : x)) })} placeholder="One bullet per line" className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card-solid)] p-3 text-sm leading-relaxed" />
                                                            </div>
                                                                        );
                                                                    })}
                                                                </div>
                                                                <AdminPager
                                                                    page={safeExpPage}
                                                                    totalItems={aboutData.experience.length}
                                                                    pageSize={EXP_PAGE_SIZE}
                                                                    onPageChange={setExpPage}
                                                                    label="roles"
                                                                />
                                                            </>
                                                        );
                                                    })()}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {/* ===================================== CONTACTS */}
                                {tab === "contacts" && (
                                    <div key="tab-contacts" className="studio-view-enter flex h-full min-h-0 flex-col overflow-hidden rounded-[22px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)]">
                                        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--border-color)] px-5 py-3.5">
                                            <h2 className="font-heading text-lg font-bold">
                                                Direct channels ({contacts.length})
                                            </h2>
                                            <div className="flex gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setContacts([
                                                            ...contacts,
                                                            { id: Math.max(0, ...contacts.map((c) => c.id)) + 1, platform: "x", label: "Twitter / X", value: "@handle", url: "https://x.com/", icon: "github", action: "Follow" },
                                                        ])
                                                    }
                                                    className="rounded-full border border-[var(--border-hover)] px-4 py-2 text-xs font-bold hover:border-[var(--accent)] hover:text-accent"
                                                >
                                                    + Add Channel
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={saveContacts}
                                                    className="rounded-full px-5 py-2 font-heading text-sm font-bold"
                                                    style={{ backgroundColor: "var(--accent)", color: "var(--accent-fg)" }}
                                                >
                                                    {dirtyFlags.contacts ? "Save Contacts *" : "Save Contacts"}
                                                </button>
                                            </div>
                                        </div>

                                        <form
                                            data-busy={contactAiBusy}
                                            onSubmit={async (e) => {
                                                e.preventDefault();
                                                const inst = aiBarInput.trim();
                                                if (!inst) return;
                                                setContactAiBusy(true);
                                                try {
                                                    const res = await fetch("/api/admin/ai/enhance", {
                                                        method: "POST",
                                                        headers: { "Content-Type": "application/json" },
                                                        body: JSON.stringify({ target: "contacts", instruction: inst, context: { existing: contacts.map((c) => c.label) } }),
                                                    });
                                                    const data = await res.json();
                                                    if (!res.ok || !data.patch) {
                                                        notify(data.error || "AI contact add failed.", "err");
                                                        return;
                                                    }
                                                    const p = data.patch as Record<string, unknown>;
                                                    const nextId = Math.max(0, ...contacts.map((c) => c.id)) + 1;
                                                    setContacts((prev) => [
                                                        ...prev,
                                                        {
                                                            id: nextId,
                                                            platform: String(p.platform || "social"),
                                                            label: String(p.label || "New Channel"),
                                                            value: String(p.value || ""),
                                                            url: String(p.url || "https://"),
                                                            icon: String(p.icon || "github"),
                                                            action: String(p.action || "Open"),
                                                        },
                                                    ]);
                                                    setAiBarInput("");
                                                    notify(data.summary || "AI added contact channel!");
                                                } catch {
                                                    notify("AI error.", "err");
                                                } finally {
                                                    setContactAiBusy(false);
                                                }
                                            }}
                                            className="studio-ai-bar mx-5 mt-4 flex shrink-0 items-center gap-2.5 rounded-2xl p-2 pl-4"
                                        >
                                            <svg width={15} height={15} viewBox="0 0 24 24" fill="currentColor" className="shrink-0 text-accent">
                                                <path d={iconPaths.googlegemini} />
                                            </svg>
                                            <input
                                                value={aiBarInput}
                                                onChange={(e) => setAiBarInput(e.target.value)}
                                                placeholder="AI Quick Add Contact... e.g. 'Add X @ji_redoy https://x.com/ji_redoy'"
                                                className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[var(--text-muted)]"
                                            />
                                            <button
                                                type="submit"
                                                disabled={contactAiBusy || !aiBarInput.trim()}
                                                className="h-9 shrink-0 rounded-full px-4 font-heading text-xs font-bold disabled:opacity-45"
                                                style={{ backgroundColor: "var(--accent)", color: "var(--accent-fg)" }}
                                            >
                                                {contactAiBusy ? "Adding..." : "AI Add"}
                                            </button>
                                        </form>

                                        {(() => {
                                            const CONTACTS_PAGE_SIZE = 4;
                                            const totalContactPages = Math.max(1, Math.ceil(contacts.length / CONTACTS_PAGE_SIZE));
                                            const safeContactPage = Math.min(contactsPage, totalContactPages);
                                            const startContact = (safeContactPage - 1) * CONTACTS_PAGE_SIZE;
                                            const pagedContacts = contacts.slice(startContact, startContact + CONTACTS_PAGE_SIZE);
                                            return (
                                                <>
                                                    <div className="grid min-h-0 flex-1 auto-rows-max gap-3.5 p-4 sm:p-5 md:grid-cols-2">
                                                        {pagedContacts.map((ch, localIdx) => {
                                                            const idx = startContact + localIdx;
                                                            return (
                                                <div key={ch.id} className="flex flex-col gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-recessed)] p-4">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <div className="flex min-w-0 items-center gap-2.5">
                                                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--accent)]/35 bg-[var(--accent-soft)] font-heading text-[11px] font-extrabold uppercase text-accent">
                                                                {(ch.label || ch.platform || "CH").slice(0, 2)}
                                                            </span>
                                                            <span className="truncate font-heading text-sm font-bold text-[var(--text-primary)]">{ch.label}</span>
                                                        </div>
                                                        <div className="flex shrink-0 items-center gap-2 text-xs">
                                                            <a href={ch.url} target="_blank" rel="noopener noreferrer" className="rounded-full border border-[var(--border-hover)] px-3 py-1 font-semibold text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-accent">
                                                                Open ↗
                                                            </a>
                                                            <button
                                                                type="button"
                                                                title={`Delete ${ch.label}`}
                                                                aria-label={`Delete ${ch.label}`}
                                                                onClick={() => setContacts(contacts.filter((_, i) => i !== idx))}
                                                                className="flex h-8 w-8 items-center justify-center rounded-xl border border-rose-500/35 bg-rose-500/10 text-rose-400 transition-colors hover:border-rose-400 hover:bg-rose-500/20 hover:text-rose-200"
                                                            >
                                                                <CloseIcon size={15} strokeWidth={2.5} />
                                                            </button>
                                                        </div>
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-2.5">
                                                        <input value={ch.label} onChange={(e) => setContacts(contacts.map((c, i) => (i === idx ? { ...c, label: e.target.value } : c)))} placeholder="Label" className="h-10 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card-solid)] px-3 text-sm" />
                                                        <input value={ch.value} onChange={(e) => setContacts(contacts.map((c, i) => (i === idx ? { ...c, value: e.target.value } : c)))} placeholder="Display value" className="h-10 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card-solid)] px-3 text-sm" />
                                                        <input value={ch.url} onChange={(e) => setContacts(contacts.map((c, i) => (i === idx ? { ...c, url: e.target.value } : c)))} placeholder="URL" className="col-span-2 h-10 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card-solid)] px-3 font-mono-code text-xs" />
                                                    </div>
                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                    {contacts.length > CONTACTS_PAGE_SIZE && (
                                                        <div className="px-4 pb-3.5 sm:px-5">
                                                            <AdminPager
                                                                page={safeContactPage}
                                                                totalItems={contacts.length}
                                                                pageSize={CONTACTS_PAGE_SIZE}
                                                                onPageChange={setContactsPage}
                                                                label="channels"
                                                            />
                                                        </div>
                                                    )}
                                                </>
                                            );
                                        })()}
                                    </div>
                                )}

                                {/* ===================================== LIVE VISITOR CHAT INBOX */}
                                {tab === "livechat" && (
                                    <div key="tab-livechat-wrap" className="flex h-full min-h-0 flex-col gap-3">
                                        {notifPerm === "default" && (
                                            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-4 py-2.5 text-xs">
                                                <span className="text-[var(--text-primary)]">
                                                    <strong>Sound &amp; Push Alerts:</strong> Tap once to get sound + notification when visitors message you.
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => void handleEnableNotifications()}
                                                    className="rounded-full px-3.5 py-1 text-[11px] font-bold"
                                                    style={{
                                                        backgroundColor: "var(--accent)",
                                                        color: "var(--accent-fg)",
                                                    }}
                                                >
                                                    Enable Alerts
                                                </button>
                                            </div>
                                        )}
                                        <div className="min-h-0 flex-1">
                                            <AdminLiveChatTab
                                                onUnreadChange={handleChatUnread}
                                                notify={notify}
                                            />
                                        </div>
                                    </div>
                                )}

                                {/* ===================================== AI ASSISTANT FULL MESSENGER */}
                                {tab === "assistant" && (
                                    <div key="tab-assistant" className="tab-switch-in h-full min-h-[520px] lg:min-h-0">
                                        <AdminChatDock
                                            messages={chatMessages}
                                            busy={chatBusy}
                                            mode="full"
                                            onSend={(msg, img) => void handleAssistantSend(msg, img)}
                                            onApplyDraft={applyAssistantDraft}
                                            onDismissDraft={dismissAssistantDraft}
                                            onClear={() => setChatMessages([makeWelcomeMsg()])}
                                            onToggleExpand={() => {
                                                setTab("overview");
                                                setChatDockOpen(true);
                                            }}
                                        />
                                    </div>
                                )}

                                {/* ===================================== SECURITY & TG */}
                                {tab === "security" && (
                                    <div key="tab-security" className="studio-view-enter grid h-full min-h-0 min-w-0 grid-cols-1 gap-4 lg:grid-cols-12">
                                        <div className="flex min-h-0 min-w-0 flex-col gap-4 lg:col-span-5">
                                            <div className="min-w-0 shrink-0 overflow-hidden rounded-[22px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)] p-4 sm:p-5">
                                                <h2 className="font-heading text-lg font-bold">
                                                    Telegram 2FA &amp; Alerts
                                                </h2>
                                                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                                                    Status:{" "}
                                                    <strong className={status?.telegramLinked ? "text-emerald-400" : "text-amber-300"}>
                                                        {status?.telegramLinked ? `Linked (${status.maskedChatId})` : "Not linked yet"}
                                                    </strong>
                                                </p>
                                                <p className="mt-2 break-words text-xs leading-relaxed text-[var(--text-muted)]">
                                                    1) Send <code>/start</code> to your Telegram bot. 2) Click Auto-Detect &amp; Link so every login delivers a 6-digit OTP and alert.
                                                </p>
                                                <div className="mt-3.5 flex flex-wrap gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleTelegramAction("detect")}
                                                        className="rounded-full px-4 py-2 text-xs font-bold"
                                                        style={{ backgroundColor: "var(--accent)", color: "var(--accent-fg)" }}
                                                    >
                                                        Auto-Detect &amp; Link
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleTelegramAction("test")}
                                                        className="rounded-full border border-[var(--border-hover)] px-4 py-2 text-xs font-semibold"
                                                    >
                                                        Send Test Alert
                                                    </button>
                                                </div>
                                                <div className="mt-2.5 flex w-full min-w-0 items-stretch gap-2">
                                                    <input
                                                        value={manualChatId}
                                                        onChange={(e) => setManualChatId(e.target.value)}
                                                        placeholder="Or paste Chat ID manually"
                                                        className="h-10 min-w-0 flex-1 rounded-xl border border-[var(--border-color)] bg-[var(--surface-recessed)] px-3 font-mono-code text-[16px] sm:text-xs"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => handleTelegramAction("manual")}
                                                        className="shrink-0 rounded-xl border border-[var(--border-hover)] px-4 text-xs font-semibold"
                                                    >
                                                        Save
                                                    </button>
                                                </div>

                                                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-color)] pt-3.5">
                                                    <div className="min-w-0">
                                                        <p className="font-heading text-xs font-bold uppercase tracking-[0.1em] text-[var(--text-primary)]">
                                                            Mobile App &amp; Live Alerts (Admin Only)
                                                        </p>
                                                        <p className="text-[11px] text-[var(--text-muted)]">
                                                            {isStandalonePwa
                                                                ? "Installed as standalone app · Alerts: "
                                                                : "Install Studio on your phone + enable alerts. "}
                                                            {isStandalonePwa && notifPerm}
                                                        </p>
                                                    </div>
                                                    <div className="flex flex-wrap gap-2">
                                                        {!isStandalonePwa && (
                                                            <button
                                                                type="button"
                                                                onClick={() => void handleInstallPwa()}
                                                                className="rounded-full border border-[var(--border-hover)] px-3.5 py-1.5 text-[11px] font-bold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-accent"
                                                            >
                                                                Install App
                                                            </button>
                                                        )}
                                                        <button
                                                            type="button"
                                                            onClick={() => void handleEnableNotifications()}
                                                            className="rounded-full px-3.5 py-1.5 text-[11px] font-bold"
                                                            style={{
                                                                backgroundColor:
                                                                    notifPerm === "granted"
                                                                        ? "rgba(16,185,129,0.16)"
                                                                        : "var(--accent)",
                                                                color:
                                                                    notifPerm === "granted"
                                                                        ? "#34d399"
                                                                        : "var(--accent-fg)",
                                                            }}
                                                        >
                                                            {notifPerm === "granted"
                                                                ? "Alerts ON ✓"
                                                                : "Enable Alerts"}
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-[22px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)] p-4 sm:p-5">
                                                <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2">
                                                    <h3 className="font-heading text-base font-bold">Active Sessions</h3>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleRevokeSession()}
                                                        className="shrink-0 rounded-full border border-rose-500/40 px-3 py-1 text-xs font-semibold text-rose-300"
                                                    >
                                                        Revoke all
                                                    </button>
                                                </div>
                                                {(() => {
                                                    const SESSIONS_PAGE_SIZE = 3;
                                                    const totalSessPages = Math.max(1, Math.ceil(sessions.length / SESSIONS_PAGE_SIZE));
                                                    const safeSessPage = Math.min(sessionsPage, totalSessPages);
                                                    const pagedSessions = sessions.slice(
                                                        (safeSessPage - 1) * SESSIONS_PAGE_SIZE,
                                                        safeSessPage * SESSIONS_PAGE_SIZE
                                                    );
                                                    return (
                                                        <>
                                                            <div className="flex min-h-0 flex-1 flex-col gap-2">
                                                                {pagedSessions.map((s) => {
                                                        const t = formatAuditTime(s.createdAt);
                                                        return (
                                                            <div key={s.sessionId} className="flex min-w-0 items-start justify-between gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--surface-recessed)] p-3 sm:items-center">
                                                                <div className="min-w-0 flex-1">
                                                                    <p className="truncate font-mono-code text-xs font-bold">
                                                                        {s.shortId} {s.isCurrent && <span className="text-emerald-400">(YOU)</span>}
                                                                    </p>
                                                                    <p className="truncate text-xs text-[var(--text-muted)]">
                                                                        {s.ip.replace(/^::ffff:/i, "")} &middot; {s.ua.slice(0, 42)}
                                                                    </p>
                                                                    <p className="mt-0.5 break-words font-mono-code text-[10.5px] tabular-nums text-[var(--text-secondary)] sm:text-[11px]">
                                                                        {t.full} {t.rel && <span className="text-accent">({t.rel})</span>}
                                                                    </p>
                                                                </div>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleRevokeSession(s.sessionId)}
                                                                    className="shrink-0 rounded-full border border-rose-500/35 px-2.5 py-1 text-[11px] font-semibold text-rose-300 sm:px-3 sm:text-xs"
                                                                >
                                                                    Revoke
                                                                </button>
                                                            </div>
                                                        );
                                                    })}
                                                            </div>
                                                            <AdminPager
                                                                page={safeSessPage}
                                                                totalItems={sessions.length}
                                                                pageSize={SESSIONS_PAGE_SIZE}
                                                                onPageChange={setSessionsPage}
                                                                label="sessions"
                                                            />
                                                        </>
                                                    );
                                                })()}
                                            </div>
                                        </div>

                                        <div className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-[22px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)] p-4 sm:p-5 lg:col-span-7">
                                            <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2">
                                                <h3 className="font-heading text-lg font-bold">Security Audit Log</h3>
                                                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                                                    <input
                                                        type="search"
                                                        value={auditSearch}
                                                        onChange={(e) => {
                                                            setAuditSearch(e.target.value);
                                                            setAuditPage(1);
                                                        }}
                                                        placeholder="Filter events..."
                                                        className="h-9 min-w-0 flex-1 rounded-full border border-[var(--border-color)] bg-[var(--surface-recessed)] px-3 text-[16px] outline-none focus:border-[var(--accent)] sm:w-36 sm:flex-none sm:text-xs"
                                                    />
                                                    {(["all", "warn", "danger"] as const).map((lvl) => (
                                                        <button
                                                            key={lvl}
                                                            type="button"
                                                            onClick={() => {
                                                                setAuditFilter(lvl);
                                                                setAuditPage(1);
                                                            }}
                                                            className="rounded-full px-3 py-1 text-xs font-semibold capitalize"
                                                            style={{
                                                                backgroundColor:
                                                                    auditFilter === lvl
                                                                        ? "var(--accent)"
                                                                        : "var(--surface-recessed)",
                                                                color:
                                                                    auditFilter === lvl
                                                                        ? "var(--accent-fg)"
                                                                        : "var(--text-secondary)",
                                                            }}
                                                        >
                                                            {lvl}
                                                        </button>
                                                    ))}
                                                    <button
                                                        type="button"
                                                        onClick={() => void loadSecurity()}
                                                        className="rounded-full border border-[var(--border-hover)] px-3 py-1 text-xs font-semibold"
                                                    >
                                                        Refresh
                                                    </button>
                                                </div>
                                            </div>

                                            {(() => {
                                                const AUDIT_PAGE_SIZE = 5;
                                                const totalAuditPages = Math.max(1, Math.ceil(filteredLogs.length / AUDIT_PAGE_SIZE));
                                                const safeAuditPage = Math.min(auditPage, totalAuditPages);
                                                const pagedLogs = filteredLogs.slice(
                                                    (safeAuditPage - 1) * AUDIT_PAGE_SIZE,
                                                    safeAuditPage * AUDIT_PAGE_SIZE
                                                );
                                                return (
                                                    <>
                                                        <div className="flex min-h-0 flex-1 flex-col gap-2">
                                                            {filteredLogs.length === 0 ? (
                                                                <p className="py-10 text-center text-sm text-[var(--text-muted)]">
                                                                    No matching security events.
                                                                </p>
                                                            ) : (
                                                                pagedLogs.map((l) => {
                                                        const t = formatAuditTime(l.createdAt);
                                                        const st = getAuditStyle(l.action, l.level);
                                                        const cleanIp = l.ip.replace(/^::ffff:/i, "");
                                                        return (
                                                            <div
                                                                key={l.id}
                                                                className="rounded-xl border border-[var(--border-color)]/80 bg-[var(--surface-recessed)] px-4 py-3 text-sm transition-colors hover:border-[var(--border-hover)]"
                                                                style={{ borderLeftWidth: "3.5px", borderLeftColor: st.color }}
                                                            >
                                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                                    <span
                                                                        className="inline-flex items-center gap-2 rounded-full border px-2.5 py-0.5 font-mono-code text-[11px] font-bold tracking-wide"
                                                                        style={{
                                                                            color: st.color,
                                                                            backgroundColor: st.bg,
                                                                            borderColor: st.border,
                                                                        }}
                                                                    >
                                                                        <span
                                                                            aria-hidden="true"
                                                                            className="h-1.5 w-1.5 rounded-full"
                                                                            style={{ backgroundColor: st.color }}
                                                                        />
                                                                        {l.action}
                                                                    </span>
                                                                    <div className="flex flex-wrap items-center gap-1.5 font-mono-code text-[11px] tabular-nums">
                                                                        <span className="rounded-full border border-[var(--border-color)] bg-[var(--bg-card-solid)] px-2.5 py-0.5 text-[var(--text-primary)]/90">
                                                                            {t.full}
                                                                        </span>
                                                                        {t.rel && (
                                                                            <span
                                                                                className="rounded-full px-2 py-0.5 font-semibold"
                                                                                style={{ color: st.color, backgroundColor: st.bg }}
                                                                            >
                                                                                {t.rel}
                                                                            </span>
                                                                        )}
                                                                        <span className="rounded-full border border-[var(--border-color)]/70 bg-[var(--bg-card-solid)]/70 px-2 py-0.5 text-[var(--text-muted)]">
                                                                            {cleanIp}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                                <p className="mt-1.5 break-words text-[13px] text-[var(--text-secondary)] sm:text-[13.5px]">
                                                                    {l.detail}
                                                                </p>
                                                            </div>
                                                        );
                                                    })
                                                )}
                                                        </div>
                                                        <AdminPager
                                                            page={safeAuditPage}
                                                            totalItems={filteredLogs.length}
                                                            pageSize={AUDIT_PAGE_SIZE}
                                                            onPageChange={setAuditPage}
                                                            label="events"
                                                        />
                                                    </>
                                                );
                                            })()}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </main>

                    {/* Right-Side Persistent Docked AI Copilot Chat Drawer (Desktop) */}
                    {chatDockOpen && tab !== "assistant" && tab !== "livechat" && (
                        <aside className="hidden h-full w-[328px] shrink-0 lg:block xl:w-[344px] 2xl:w-[384px]">
                            <AdminChatDock
                                messages={chatMessages}
                                busy={chatBusy}
                                mode="dock"
                                onSend={(msg, img) => void handleAssistantSend(msg, img)}
                                onApplyDraft={applyAssistantDraft}
                                onDismissDraft={dismissAssistantDraft}
                                onClear={() => setChatMessages([makeWelcomeMsg()])}
                                onToggleExpand={() => setTab("assistant")}
                                onClose={() => setChatDockOpen(false)}
                            />
                        </aside>
                    )}
                </div>
            </div>

            {/* Mobile Floating AI Chat Drawer */}
            {mobileChatOpen && tab !== "assistant" && tab !== "livechat" && (
                <div
                    className="fixed inset-0 z-50 flex items-end justify-end bg-black/60 backdrop-blur-sm lg:hidden"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setMobileChatOpen(false);
                    }}
                >
                    <div className="h-[84dvh] w-full max-w-md overflow-hidden rounded-t-[24px] border border-[var(--border-hover)] shadow-2xl">
                        <AdminChatDock
                            messages={chatMessages}
                            busy={chatBusy}
                            mode="full"
                            onSend={(msg, img) => void handleAssistantSend(msg, img)}
                            onApplyDraft={applyAssistantDraft}
                            onDismissDraft={dismissAssistantDraft}
                            onClear={() => setChatMessages([makeWelcomeMsg()])}
                            onClose={() => setMobileChatOpen(false)}
                        />
                    </div>
                </div>
            )}

            {/* Quick Jump Command Palette (Ctrl+K) */}
            {paletteOpen && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Quick jump palette"
                    className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-[14vh] backdrop-blur-sm"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setPaletteOpen(false);
                    }}
                >
                    <div className="tab-switch-in w-full max-w-lg overflow-hidden rounded-[22px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)] shadow-2xl">
                        <div className="flex items-center border-b border-[var(--border-color)] pr-3">
                            <input
                                autoFocus
                                value={paletteQuery}
                                onChange={(e) => setPaletteQuery(e.target.value)}
                                placeholder="Jump to a section, project, or action..."
                                className="h-14 min-w-0 flex-1 bg-transparent px-5 text-[15px] outline-none placeholder:text-[var(--text-muted)]"
                            />
                            <button
                                type="button"
                                onClick={() => setPaletteOpen(false)}
                                aria-label="Close quick jump"
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] text-[var(--text-primary)] transition-colors hover:border-rose-400 hover:bg-rose-500/15 hover:text-rose-300"
                            >
                                <CloseIcon size={16} strokeWidth={2.4} />
                            </button>
                        </div>
                        <div className="studio-scroll flex max-h-80 flex-col gap-1 overflow-y-auto p-2.5">
                            {paletteActions.map((act) => (
                                <button
                                    key={act.id}
                                    type="button"
                                    onClick={() => {
                                        act.run();
                                        setPaletteOpen(false);
                                    }}
                                    className="flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm transition-colors hover:bg-[var(--accent-soft)] hover:text-accent"
                                >
                                    <span className="truncate font-medium">{act.label}</span>
                                    <span className="shrink-0 text-[11px] text-[var(--text-muted)]">
                                        {act.group}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Smart Add Skill Modal (1-click Presets + Smooth Custom Form) */}
            {addSkillOpen && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Add skill"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setAddSkillOpen(false);
                    }}
                >
                    <div className="tab-switch-in flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-[24px] border border-[var(--border-hover)] bg-[var(--bg-card-solid)] shadow-2xl">
                        <div className="flex items-start justify-between gap-4 border-b border-[var(--border-color)] px-6 py-4">
                            <div>
                                <h3 className="font-heading text-lg font-bold text-[var(--text-primary)]">
                                    Add Skill
                                </h3>
                                <p className="text-sm text-[var(--text-muted)]">
                                    Pick a preset in 1 click or add any custom tool below.
                                </p>
                            </div>
                            <button
                                type="button"
                                aria-label="Close add skill modal"
                                onClick={() => setAddSkillOpen(false)}
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hover)] bg-[var(--surface-recessed)] text-[var(--text-primary)] transition-colors hover:border-rose-400 hover:bg-rose-500/15 hover:text-rose-300"
                            >
                                <CloseIcon size={16} strokeWidth={2.4} />
                            </button>
                        </div>

                        <div className="studio-scroll flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-6">
                            {/* Quick Preset Library */}
                            <div className="flex flex-col gap-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-xs font-semibold text-[var(--text-secondary)]">
                                        1-Click Popular Presets
                                    </span>
                                    <input
                                        type="search"
                                        value={presetQuery}
                                        onChange={(e) => setPresetQuery(e.target.value)}
                                        placeholder="Filter presets..."
                                        className="h-9 w-48 rounded-full border border-[var(--border-color)] bg-[var(--surface-recessed)] px-3.5 text-xs outline-none focus:border-[var(--accent)]"
                                    />
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {SKILL_PRESETS.filter((p) =>
                                        !presetQuery.trim()
                                            ? true
                                            : p.name.toLowerCase().includes(presetQuery.trim().toLowerCase()) ||
                                              p.category.toLowerCase().includes(presetQuery.trim().toLowerCase())
                                    ).map((preset) => {
                                        const exists = skills.some(
                                            (s) => s.name.toLowerCase() === preset.name.toLowerCase()
                                        );
                                        const pPath = iconPaths[preset.icon];
                                        return (
                                            <button
                                                key={preset.name}
                                                type="button"
                                                disabled={exists}
                                                onClick={async () => {
                                                    let toAdd: Skill = preset;
                                                    if (!toAdd.iconPath && (!toAdd.icon || toAdd.icon === "monogram")) {
                                                        try {
                                                            const res = await fetch("/api/admin/ai/skill-magic", {
                                                                method: "POST",
                                                                headers: { "Content-Type": "application/json" },
                                                                body: JSON.stringify({ lookupName: preset.name }),
                                                            });
                                                            const data = await res.json();
                                                            if (res.ok && data.icon) {
                                                                toAdd = {
                                                                    ...toAdd,
                                                                    icon: data.icon.slug || toAdd.icon,
                                                                    ...(data.icon.iconPath ? { iconPath: data.icon.iconPath } : {}),
                                                                    color: data.icon.color || toAdd.color,
                                                                };
                                                            }
                                                        } catch {
                                                            // fallback monogram
                                                        }
                                                    }
                                                    setSkills((prev) => [toAdd, ...prev]);
                                                    setSkillRowIds((prev) => [
                                                        nextSkillRowId(),
                                                        ...prev,
                                                    ]);
                                                    notify(
                                                        toAdd.iconPath
                                                            ? `Added ${toAdd.name} with real SVG icon!`
                                                            : `Added ${toAdd.name} — remember to Save Skills!`
                                                    );
                                                }}
                                                className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors ${
                                                    exists
                                                        ? "cursor-default border-[var(--border-color)] bg-[var(--surface-recessed)] text-[var(--text-muted)] opacity-55"
                                                        : "border-[var(--border-hover)] bg-[var(--surface-recessed)] text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-accent"
                                                }`}
                                            >
                                                <span
                                                    className="flex h-5 w-5 items-center justify-center rounded-md"
                                                    style={{
                                                        color:
                                                            preset.color.toUpperCase() === "#FFFFFF"
                                                                ? "var(--text-primary)"
                                                                : preset.color,
                                                    }}
                                                >
                                                    {pPath ? (
                                                        <svg width={13} height={13} viewBox="0 0 24 24" fill="currentColor">
                                                            <path d={pPath} />
                                                        </svg>
                                                    ) : (
                                                        <span className="font-heading text-[10px] font-extrabold">
                                                            {preset.name.slice(0, 2).toUpperCase()}
                                                        </span>
                                                    )}
                                                </span>
                                                <span>{preset.name}</span>
                                                <span className="text-[10px] text-[var(--text-muted)]">
                                                    {exists ? "Added" : preset.category}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Custom Skill Form */}
                            <form
                                onSubmit={async (e) => {
                                    e.preventDefault();
                                    const cleanName = newSkillDraft.name.trim();
                                    if (!cleanName) return;
                                    let created: Skill = { ...newSkillDraft, name: cleanName };
                                    // Auto-fetch real brand SVG vector if user didn't pick one manually
                                    if (!created.iconPath && (!created.icon || created.icon === "monogram")) {
                                        setLookupBusy(true);
                                        try {
                                            const res = await fetch("/api/admin/ai/skill-magic", {
                                                method: "POST",
                                                headers: { "Content-Type": "application/json" },
                                                body: JSON.stringify({ lookupName: cleanName }),
                                            });
                                            const data = await res.json();
                                            if (res.ok && data.icon) {
                                                created = {
                                                    ...created,
                                                    icon: data.icon.slug || created.icon,
                                                    ...(data.icon.iconPath ? { iconPath: data.icon.iconPath } : {}),
                                                    color: data.icon.color || created.color,
                                                };
                                            }
                                        } finally {
                                            setLookupBusy(false);
                                        }
                                    }
                                    setSkills((prev) => [created, ...prev]);
                                    setSkillRowIds((prev) => [nextSkillRowId(), ...prev]);
                                    setNewSkillDraft({
                                        name: "",
                                        icon: "monogram",
                                        category: newSkillDraft.category,
                                        level: 80,
                                        color: "#d9526f",
                                    });
                                    setAddSkillOpen(false);
                                    notify(
                                        created.iconPath
                                            ? `Added ${created.name} with real SVG icon! Click Save Skills (Ctrl+S).`
                                            : `Added ${created.name} — remember to Save Skills!`
                                    );
                                }}
                                className="flex flex-col gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-recessed)] p-4"
                            >
                                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                                    Or create a custom skill
                                </span>
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <label className="flex flex-col gap-1">
                                        <span className="text-xs text-[var(--text-muted)]">Skill name</span>
                                        <input
                                            autoFocus
                                            value={newSkillDraft.name}
                                            onChange={(e) =>
                                                setNewSkillDraft((d) => ({ ...d, name: e.target.value }))
                                            }
                                            placeholder="e.g. Cursor, Docker, PostgreSQL"
                                            className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--bg-card-solid)] px-3.5 text-sm outline-none focus:border-[var(--accent)]"
                                        />
                                    </label>
                                    <label className="flex flex-col gap-1">
                                        <span className="text-xs text-[var(--text-muted)]">Category</span>
                                        <select
                                            value={newSkillDraft.category}
                                            onChange={(e) =>
                                                setNewSkillDraft((d) => ({
                                                    ...d,
                                                    category: e.target.value as Skill["category"],
                                                }))
                                            }
                                            className="h-11 rounded-xl border border-[var(--border-hover)] bg-[var(--bg-card-solid)] px-3 text-sm outline-none"
                                        >
                                            <option value="Frontend">Frontend</option>
                                            <option value="Backend">Backend</option>
                                            <option value="Tools">Tools</option>
                                            <option value="AI">AI</option>
                                        </select>
                                    </label>
                                    <div className="flex flex-col gap-1">
                                        <span className="text-xs text-[var(--text-muted)]">Icon style (auto-fetch real brand SVG)</span>
                                        <div className="flex items-center gap-2">
                                            <select
                                                value={ICON_OPTIONS.includes(newSkillDraft.icon) ? newSkillDraft.icon : "monogram"}
                                                onChange={(e) =>
                                                    setNewSkillDraft((d) => ({ ...d, icon: e.target.value, iconPath: undefined }))
                                                }
                                                className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--border-hover)] bg-[var(--bg-card-solid)] px-3 text-sm outline-none"
                                            >
                                                <option value="monogram">Monogram (2 letters)</option>
                                                {ICON_OPTIONS.map((k) => (
                                                    <option key={k} value={k}>
                                                        {k}
                                                    </option>
                                                ))}
                                            </select>
                                            <button
                                                type="button"
                                                disabled={lookupBusy || !newSkillDraft.name.trim()}
                                                onClick={async () => {
                                                    setLookupBusy(true);
                                                    try {
                                                        const res = await fetch("/api/admin/ai/skill-magic", {
                                                            method: "POST",
                                                            headers: { "Content-Type": "application/json" },
                                                            body: JSON.stringify({ lookupName: newSkillDraft.name.trim() }),
                                                        });
                                                        const data = await res.json();
                                                        if (res.ok && data.icon) {
                                                            setNewSkillDraft((d) => ({
                                                                ...d,
                                                                icon: data.icon.slug || d.icon,
                                                                iconPath: data.icon.iconPath,
                                                                color: data.icon.color || d.color,
                                                            }));
                                                            notify(
                                                                data.icon.iconPath
                                                                    ? `Fetched real ${newSkillDraft.name} SVG icon!`
                                                                    : "No exact SVG found — using clean monogram."
                                                            );
                                                        }
                                                    } finally {
                                                        setLookupBusy(false);
                                                    }
                                                }}
                                                className="h-11 shrink-0 rounded-xl border border-[var(--accent)]/50 bg-[var(--accent-soft)] px-3 text-xs font-bold text-accent disabled:opacity-45"
                                            >
                                                {lookupBusy ? "..." : "Fetch Icon"}
                                            </button>
                                        </div>
                                    </div>
                                    <div className="flex items-end gap-2.5">
                                        <label className="flex flex-col gap-1">
                                            <span className="text-xs text-[var(--text-muted)]">Color</span>
                                            <input
                                                type="color"
                                                value={newSkillDraft.color}
                                                onChange={(e) =>
                                                    setNewSkillDraft((d) => ({ ...d, color: e.target.value }))
                                                }
                                                className="h-11 w-14 cursor-pointer rounded-xl border border-[var(--border-hover)] bg-transparent p-1"
                                            />
                                        </label>
                                        <label className="flex flex-1 flex-col gap-1">
                                            <span className="text-xs text-[var(--text-muted)]">
                                                Level: <strong className="text-accent">{newSkillDraft.level}%</strong>
                                            </span>
                                            <input
                                                type="range"
                                                min={1}
                                                max={100}
                                                value={newSkillDraft.level}
                                                onChange={(e) =>
                                                    setNewSkillDraft((d) => ({
                                                        ...d,
                                                        level: Number(e.target.value),
                                                    }))
                                                }
                                                style={{ accentColor: "var(--accent)" }}
                                                className="h-11"
                                            />
                                        </label>
                                    </div>
                                </div>
                                <div className="mt-1 flex justify-end gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setAddSkillOpen(false)}
                                        className="rounded-full border border-[var(--border-hover)] px-4 py-2 text-xs font-semibold"
                                    >
                                        Done
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={!newSkillDraft.name.trim()}
                                        className="rounded-full px-5 py-2 font-heading text-xs font-bold disabled:opacity-45"
                                        style={{
                                            backgroundColor: "var(--accent)",
                                            color: "var(--accent-fg)",
                                        }}
                                    >
                                        Add to Skills
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {/* Toast Notice */}
            {notice && (
                <div
                    role="status"
                    className="tab-switch-in fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full border px-5 py-2.5 text-sm font-medium shadow-2xl backdrop-blur-xl"
                    style={{
                        borderColor:
                            notice.tone === "err"
                                ? "rgba(244,63,94,0.5)"
                                : "var(--accent)",
                        backgroundColor: "var(--bg-card-solid)",
                        color: notice.tone === "err" ? "#fda4af" : "var(--text-primary)",
                    }}
                >
                    {notice.msg}
                </div>
            )}
        </div>
    );
}
