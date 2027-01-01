import Hero from "@/components/home/Hero";
import TechMarquee from "@/components/shared/TechMarquee";
import Projects from "@/components/home/Projects";
import Skills from "@/components/home/Skills";
import Certificates from "@/components/home/Certificates";
import About from "@/components/home/About";
import PublicChromeShell from "@/components/shared/PublicChromeShell";
import { getPortfolioBundleCached } from "@/lib/portfolio-data";

export default async function Home() {
    const { siteConfig } = await getPortfolioBundleCached();
    const s = siteConfig.sections ?? {
        projects: true,
        skills: true,
        certificates: true,
        about: true,
        contact: true,
        liveClock: true,
        engineerCat: true,
    };

    return (
        <PublicChromeShell>
            <div className="flex flex-col lg:h-[calc(100svh-86px)] lg:min-h-[540px]">
                <Hero />
                <TechMarquee />
            </div>
            {s.projects && <Projects />}
            {s.skills && <Skills />}
            {s.certificates && <Certificates />}
            {s.about && <About />}
        </PublicChromeShell>
    );
}
