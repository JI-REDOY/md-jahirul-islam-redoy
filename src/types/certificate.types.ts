export type CertificateCategory =
    | "Engineering"
    | "Education"
    | "AI"
    | "Cloud"
    | "Other";

export interface Certificate {
    id: number;
    title: string;
    issuer: string;
    category: CertificateCategory;
    issueDate: string;
    year: string;
    credentialId?: string;
    description: string;
    skills: string[];
    imageUrl?: string | null;
    verifyUrl?: string | null;
    pdfUrl?: string | null;
    verified: boolean;
    featured: boolean;
}
