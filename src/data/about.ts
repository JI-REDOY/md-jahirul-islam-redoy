import { AboutData } from "@/types/about.types";

export const aboutData: AboutData = {
    bio1: "I'm MD JAHIRUL ISLAM REDOY, a passionate Full Stack Web Developer based in Dhaka, Bangladesh. I specialize in architecting fast, scalable, and visually engaging web applications using Next.js, React, TypeScript, Node.js, and MongoDB.",
    bio2: "Computer Science graduate (BSc in CSE, Bangladesh University) trained through Programming Hero's Full Stack program. I combine engineering discipline with a deep love for clean UI, responsive motion, and real-world problem solving.",
    outsideCoding:
        "When I'm not shipping features or optimizing architectures, I love playing cricket, exploring emerging web & AI trends, reading engineering blogs, and traveling to discover new places.",
    interests: [
        { icon: "cricket", label: "Cricket" },
        { icon: "sparkles", label: "Tech & AI Trends" },
        { icon: "book", label: "Engineering Blogs" },
        { icon: "compass", label: "Traveling" },
    ],
    stats: [
        { value: "5+", label: "Live Apps" },
        { value: "14+", label: "Core Tech" },
        { value: "BSc", label: "CSE · BU" },
    ],
    info: [
        { icon: "location", label: "Location", value: "Dhaka, Bangladesh" },
        {
            icon: "briefcase",
            label: "Experience",
            value: "Computer Operator (2025–26)\nMobile Mechanic (2021–24)",
        },
        {
            icon: "graduation",
            label: "Education",
            value: "BSc in CSE — Bangladesh University\nHSC — Govt. Science College",
        },
        { icon: "mail", label: "Email", value: "aridoy102536@gmail.com" },
    ],
    education: [
        {
            degree: "BSc in Computer Science & Engineering (CSE)",
            institution: "Bangladesh University, Dhaka",
            period: "2022 – 2026",
            grade: "CGPA: 3.21 / 4.00",
            highlight: "Software Engineering, Data Structures & Full Stack Web Development",
        },
        {
            degree: "HSC in Science",
            institution: "Govt. Science College, Tejgaon",
            period: "2019 – 2021",
            grade: "GPA: 5.00 / 5.00",
            highlight: "Achieved perfect GPA 5.00 in Higher Secondary Certificate",
        },
    ],
    experience: [
        {
            role: "Computer Operator",
            organization: "Unique Library & Stationery",
            period: "2025 – 2026",
            bullets: [
                "Managed daily data entry, documentation workflows, and client support.",
                "Operated office software suites and maintained accurate digital inventory records.",
            ],
        },
        {
            role: "Mobile Mechanic (Part-time)",
            organization: "Bismillah Solutions BD",
            period: "2021 – 2024",
            bullets: [
                "Diagnosed and resolved hardware & component-level issues for diverse clients.",
                "Balanced multiple parallel repair jobs under tight turnaround deadlines.",
            ],
        },
    ],
    resumeUrl: "/Jahirul_Islam_Redoy_Resume.pdf",
    cvUrl: "/Jahirul_Islam_Redoy_Resume.pdf",
    email: "aridoy102536@gmail.com",
};
