export interface Skill {
    name: string;
    icon: string;
    iconPath?: string;
    category: "Frontend" | "Backend" | "Tools" | "AI";
    level: number;
    color: string;
}
