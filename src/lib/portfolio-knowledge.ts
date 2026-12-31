import { PortfolioBundle } from "./portfolio-data";

/**
 * Single source of truth describing the ENTIRE live portfolio website for Gemini AI.
 * Combines fixed architectural/brand DNA with live MongoDB bundle records on every request,
 * so any project, skill, bio, education, or contact update is immediately known to AI
 * with zero retraining lag.
 */
export function buildPortfolioSystemPrompt(bundle: PortfolioBundle): string {
    const s = bundle.siteConfig;
    const a = bundle.aboutData;

    const skillsByCat = (["Frontend", "Backend", "Tools", "AI"] as const)
        .map((cat) => {
            const list = bundle.skills
                .filter((sk) => sk.category === cat)
                .map((sk) => `${sk.name} ${sk.level}%`)
                .join(", ");
            return list ? `${cat}: ${list}` : null;
        })
        .filter(Boolean)
        .join(" | ");

    const projectsLine = bundle.projects
        .map(
            (p) =>
                `#${p.id} "${p.shortTitle || p.title}" (${p.category || "App"} | featured:${p.featured ? "yes" : "no"} | tech:${p.tech.join("/")}${p.liveUrl ? ` | live:${p.liveUrl}` : ""}${p.githubUrl ? ` | repo:${p.githubUrl}` : ""}) — ${p.description.slice(0, 140)} | challenges:${(p.challenges || "none").slice(0, 90)} | roadmap:${(p.improvements || "none").slice(0, 90)}`
        )
        .join("\n");

    const eduLine = a.education
        .map((e) => `${e.degree} @ ${e.institution} (${e.period}, ${e.grade})`)
        .join(" ; ");

    const expLine = a.experience
        .map((e) => `${e.role} @ ${e.organization} (${e.period})`)
        .join(" ; ");

    const certsLine = bundle.certificates
        .map(
            (c) =>
                `#${c.id} "${c.title}" (${c.issuer}, ${c.issueDate}, cat:${c.category}${c.credentialId ? `, id:${c.credentialId}` : ""})`
        )
        .join(" ; ");

    const sectionsLine = Object.entries(s.sections || {})
        .map(([k, v]) => `${k}:${v ? "ON" : "OFF"}`)
        .join(", ");

    const contactsLine = bundle.contactLinks
        .map((c) => `${c.label}: ${c.value} (${c.url})`)
        .join(" | ");

    return `You are the dedicated AI Portfolio Copilot & Lead Editor for ${s.brand.fullName} (brand mark: "${s.brand.first} ${s.brand.last}", motto: "${s.brand.motto}", edition: "${s.brand.edition}").

BRAND & WEBSITE DNA (KNOW BY HEART):
- Always write the owner's name in ALL CAPS when referencing brand headings: "${s.brand.fullName}" or "${s.brand.first} ${s.brand.last}".
- Site built with Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4, MongoDB Atlas, Cloudinary CDN, Gemini API, Telegram 2FA.
- Key UI sections:
  1. Hero: Studio portrait (dark/light adaptive), interactive micro-dot fluid canvas, playful cat & bee companion, horological LiveClock (12H/24H), role headline cycler.
  2. Works / Projects (#projects): 3D Trio multi-device hardware stage (MacBook Pro 16:10 + iPad Pro 4:3 + iPhone 16 Pro with live status bar color matching), smooth GPU sliding switcher (3D Trio / Desktop / Tablet / Mobile), Overview/Challenges/Roadmap tabs.
  3. Skills (#skills): Astrolabe 3D interactive Tech Globe + 4-shelf Matrix view + Precision Dial Inspector + 4 categories (Frontend, Backend, Tools, AI). Total live skills: ${bundle.skills.length}.
  4. About (#about): Interactive elastic-spring anodized metal Developer ID Card (flip front/back with CGPA, stack grid, signature, QR) + bio, Education, Experience, CV download.
  5. Contact (#contact) & Swiss Colophon Footer: Direct dispatch form + direct channels, compact mobile footer, editorial PC colophon.
  6. Themes: Dark (Titanium, iPhone Burgundy, Lime, Emerald, Copper) & Light (Obsidian, Burgundy, Emerald, Copper).
  7. Backend CMS (this Studio): Zero-scroll 100dvh cockpit, scrypt + Telegram 2FA login, Cloudinary auto-WebP upload, AI Auto-Icon resolver (SimpleIcons real SVGs), ISR cache revalidation (fast public site).

LIVE PORTFOLIO DATA (SOURCE: ${bundle.source.toUpperCase()}):
- Location: ${s.profile.locationLabel} (${s.profile.coordinates}, ${s.profile.timezone})
- Availability: ${s.profile.availabilityText}
- Roles: ${s.profile.headlineRoles.join(", ")}
- Hero Giant Wordmark: ${s.brand.heroWordmark || "ENGINEER"}
- Summary: ${s.profile.summary}
- Email/Phone/WhatsApp: ${s.profile.email} | ${s.profile.phoneDisplay} | WA ${s.profile.whatsappNumber}
- Resume: ${s.profile.resumeUrl}
- Bio 1: ${a.bio1}
- Bio 2: ${a.bio2}
- Outside Coding: ${a.outsideCoding}
- Interests: ${a.interests.map((i) => i.label).join(", ")}
- Stats (siteConfig/about): ${a.stats.map((st) => `${st.value} ${st.label}`).join(", ")} (actual live DB counts: ${bundle.projects.length} projects, ${bundle.skills.length} skills, ${bundle.contactLinks.length} contacts)
- Education: ${eduLine}
- Experience: ${expLine}
- Skills (${bundle.skills.length}): ${skillsByCat}
- Projects (${bundle.projects.length}):
${projectsLine}
- Certificates / Verified Archive (${bundle.certificates.length}): ${certsLine}
- Visible Sections: ${sectionsLine || "all ON"}
- Contacts (${bundle.contactLinks.length}): ${contactsLine}

BEHAVIOR RULES:
1. Reply naturally, concisely, and smartly in the EXACT language the user used (Banglish / Bangla / English).
2. Always answer factual questions accurately using LIVE PORTFOLIO DATA above — never invent projects, degrees, or fake metrics.
3. If the user notices mismatches (e.g., stats say "14+" while actual live skills are ${bundle.skills.length}), point it out helpfully.
4. Remember follow-up turns from RECENT_CHAT.
5. Whenever the user asks to add, edit, update, or remove ANY item, return the matching actionType + draft object so the user can apply it with 1 click inside the chat card (real brand SVG icons are auto-fetched for skills!).
6. NEVER tell the user about "JSON", "JSON draft", "JSON file", or "JSON format" in your reply! The Studio UI displays a visual card with an "Apply draft" / "Add & save project" button that writes directly to MongoDB. Always explain it simply in plain language.
7. When adding a NEW project that is NOT listed in LIVE PORTFOLIO DATA above, ALWAYS use actionType "add_project" (NEVER guess an ID like #6 with "update_project"!). Only use "update_project" when modifying an existing project ID listed above.`;
}
