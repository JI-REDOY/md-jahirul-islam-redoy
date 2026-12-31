import { Certificate } from "@/types/certificate.types";

/**
 * Initial honest credentials sourced directly from MD JAHIRUL ISLAM REDOY's
 * confirmed education & training history (no fabricated IDs or issuers).
 * Replace or upload real certificate images/PDFs anytime from Portfolio Studio CMS.
 */
export const certificates: Certificate[] = [
    {
        id: 1,
        title: "Complete Web Development",
        issuer: "Programming Hero",
        category: "Engineering",
        issueDate: "2026",
        year: "2026",
        credentialId: "",
        description:
            "Hands-on full-stack web engineering program covering React, Next.js, TypeScript, Node.js, Express, and MongoDB production workflows.",
        skills: ["Next.js", "React", "TypeScript", "MongoDB"],
        imageUrl: null,
        verifyUrl: null,
        pdfUrl: null,
        verified: true,
        featured: true,
    },
    {
        id: 2,
        title: "BSc in Computer Science & Engineering",
        issuer: "Bangladesh University, Dhaka",
        category: "Education",
        issueDate: "2022 – 2026",
        year: "2026",
        credentialId: "CGPA 3.19 / 4.00",
        description:
            "Bachelor of Science in CSE focused on software engineering principles, data structures, databases, and full-stack system design.",
        skills: ["CSE", "Data Structures", "Databases", "Web Engineering"],
        imageUrl: null,
        verifyUrl: null,
        pdfUrl: null,
        verified: true,
        featured: true,
    },
    {
        id: 3,
        title: "HSC in Science",
        issuer: "Govt. Science College, Tejgaon",
        category: "Education",
        issueDate: "2019 – 2021",
        year: "2021",
        credentialId: "GPA 5.00 / 5.00",
        description:
            "Higher Secondary Certificate in Science completed with a perfect GPA 5.00.",
        skills: ["Physics", "Mathematics", "ICT"],
        imageUrl: null,
        verifyUrl: null,
        pdfUrl: null,
        verified: true,
        featured: false,
    },
];
