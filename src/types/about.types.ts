export interface AboutInfo {
    icon: string;
    label: string;
    value: string;
}

export interface EducationItem {
    degree: string;
    institution: string;
    period: string;
    grade: string;
    highlight?: string;
}

export interface ExperienceItem {
    role: string;
    organization: string;
    period: string;
    bullets: string[];
}

export interface AboutStat {
    value: string;
    label: string;
}

export interface AboutData {
    bio1: string;
    bio2: string;
    outsideCoding: string;
    interests: { icon: string; label: string }[];
    stats: AboutStat[];
    info: AboutInfo[];
    education: EducationItem[];
    experience: ExperienceItem[];
    resumeUrl: string | null;
    cvUrl?: string | null;
    email: string;
}
