export interface Project {
    id: number;
    title: string;
    shortTitle?: string;
    displayTitle?: [string, string];
    category?: string;
    description: string;
    image: string | null;
    tabletImage?: string | null;
    mobileImage?: string | null;
    statusBarBg?: string;
    statusBarDarkText?: boolean;
    tech: string[];
    liveUrl: string | null;
    githubUrl: string | null;
    featured: boolean;
    challenges?: string;
    improvements?: string;
}