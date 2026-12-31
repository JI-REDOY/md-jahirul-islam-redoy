import Hero from "@/components/home/Hero";
import TechMarquee from "@/components/shared/TechMarquee";
import Projects from "@/components/home/Projects";
import Skills from "@/components/home/Skills";
import Certificates from "@/components/home/Certificates";
import About from "@/components/home/About";
import Contact from "@/components/home/Contact";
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
    };

    return (
        <>
            <Hero />
            <TechMarquee />
            {s.projects && <Projects />}
            {s.skills && <Skills />}
            {s.certificates && <Certificates />}
            {s.about && <About />}
            {s.contact && <Contact />}
        </>
    );
}
