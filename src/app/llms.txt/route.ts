import { NextResponse } from "next/server";
import { getPortfolioBundleCached } from "@/lib/portfolio-data";

export async function GET() {
    const bundle = await getPortfolioBundleCached();
    const { siteConfig, aboutData, projects, skills, certificates, contactLinks } = bundle;
    const base = (siteConfig.seo?.siteUrl || "https://md-jahirul-islam-redoy.vercel.app").replace(/\/+$/, "");

    const skillNames = skills.map((s) => `${s.name} (${s.category})`).join(", ");
    const projectLines = projects
        .map(
            (p) =>
                `- **${p.title}** (${p.category || "Web App"}): ${p.description} Stack: ${p.tech.join(", ")}.${p.liveUrl ? ` Live: ${p.liveUrl}` : ""}${p.githubUrl ? ` Source: ${p.githubUrl}` : ""}`
        )
        .join("\n");
    const eduLines = aboutData.education
        .map((e) => `- ${e.degree} — ${e.institution} (${e.period}, ${e.grade})`)
        .join("\n");
    const certLines = certificates
        .map((c) => `- ${c.title} — ${c.issuer} (${c.issueDate}${c.credentialId ? `, ID: ${c.credentialId}` : ""})`)
        .join("\n");
    const linkLines = contactLinks
        .filter((c) => c.url.startsWith("https://"))
        .map((c) => `- ${c.label}: ${c.url}`)
        .join("\n");

    const md = `# ${siteConfig.brand.fullName} (${siteConfig.brand.first} ${siteConfig.brand.last})

> Official portfolio of ${siteConfig.brand.fullName}, a Full Stack Web Developer based in ${siteConfig.profile.locationLabel}, specializing in Next.js, React, TypeScript, Node.js, and MongoDB.

- Website: ${base}/
- Portrait (1:1): ${base}/md-jahirul-islam-redoy.jpg
- Portrait (4:3): ${base}/md-jahirul-islam-redoy-4x3.jpg
- Social Preview: ${base}/og-image.png
- Resume (PDF): ${base}${siteConfig.profile.resumeUrl.startsWith("/") ? siteConfig.profile.resumeUrl : `/${siteConfig.profile.resumeUrl}`}
- Alternate Name Spellings: JI REDOY, Jahirul Islam Redoy, Md Jahirul Islam Redoy, MD Zahirul Islam Redoy, Jahirul Islam Hridoy, Jahirul Islam Ridoy
- Location: ${siteConfig.profile.locationLabel}
- Availability: ${siteConfig.profile.availabilityText}
- Email: ${siteConfig.profile.email}

## Biography
${aboutData.bio1}

${aboutData.bio2}

## Core Technologies (${skills.length})
${skillNames}

## Featured Projects (${projects.length})
${projectLines}

## Education
${eduLines}

## Verified Credentials (${certificates.length})
${certLines}

## Official Profiles
${linkLines}
`;

    return new NextResponse(md, {
        headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        },
    });
}
