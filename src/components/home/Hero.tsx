import React from "react";
import Link from "next/link";
import Image from "next/image";
import TypingText from "./TypingText";
import HeroTechOrbit from "./HeroTechOrbit";
import EngineerCat from "./EngineerCat";
import { getPortfolioBundleCached } from "@/lib/portfolio-data";

const Hero = async () => {
    const { siteConfig, aboutData } = await getPortfolioBundleCached();
    const roles = siteConfig.profile.headlineRoles;
    const leftStack = siteConfig.highlights;
    const recruiterMetrics = siteConfig.metrics;
    const heroWordmark = (siteConfig.brand.heroWordmark?.trim() || "ENGINEER").toUpperCase();
    const wordmarkSizeClass =
        heroWordmark.length >= 11
            ? "text-[8.2vw] sm:text-[8.6vw] lg:text-[7.8vw] xl:text-[6.8rem] 2xl:text-[7.9rem]"
            : heroWordmark.length >= 9
              ? "text-[9.8vw] sm:text-[10.3vw] lg:text-[9.2vw] xl:text-[8.1rem] 2xl:text-[9.4rem]"
              : "text-[11.5vw] sm:text-[12vw] lg:text-[10.8vw] xl:text-[9.5rem] 2xl:text-[10.8rem]";

    const rawMotto = siteConfig.brand.motto.trim();
    const hasYouMake = rawMotto.includes("You Make.");
    const mottoWords = rawMotto.split(/\s+/);
    const mottoLead = hasYouMake
        ? rawMotto.replace("You Make.", "").trim()
        : mottoWords.length >= 4
          ? mottoWords.slice(0, -2).join(" ")
          : mottoWords.length >= 2
            ? mottoWords.slice(0, -1).join(" ")
            : rawMotto;
    const mottoAccent = hasYouMake
        ? "You Make."
        : mottoWords.length >= 4
          ? mottoWords.slice(-2).join(" ")
          : mottoWords.length >= 2
            ? mottoWords[mottoWords.length - 1]
            : "";

    return (
        <section
            id="home"
            aria-labelledby="hero-heading"
            className="container-studio relative flex min-h-[calc(100svh-6.8rem)] flex-col justify-between pb-3.5 pt-2 sm:pb-4 sm:pt-3 lg:min-h-[calc(100svh-10.9rem)]"
        >
            {/* UPPER FUTURISTIC ORBITRON MOTTO */}
            <div className="animate-poster-rise flex flex-col items-center pt-3 text-center sm:pt-3.5">
                <span className="font-mono-code text-[10.5px] font-semibold uppercase tracking-[0.22em] text-accent sm:text-[11px] sm:tracking-[0.24em]">
                    <TypingText words={roles} />
                </span>
                <p className="font-poster mt-1.5 text-[1.45rem] font-extrabold leading-[1.08] tracking-[0.01em] text-[var(--text-primary)] sm:text-[2.2rem] lg:text-[2.55rem] xl:text-[2.85rem]">
                    {mottoLead}
                    {mottoAccent && (
                        <>
                            {" "}
                            <span className="text-accent">{mottoAccent}</span>
                        </>
                    )}
                </p>
            </div>

            {/* CENTER SOLAR ECLIPSE HALO STAGE */}
            <div className="relative flex w-full flex-1 flex-col items-center justify-end pt-2 sm:pt-2">
                <div className="relative flex w-full items-end justify-center">
                    {/* Soft Atmospheric Radial Glow */}
                    <div
                        className="pointer-events-none absolute left-1/2 top-[50%] -z-10 h-[250px] w-[280px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[110px] transition-colors duration-700 sm:h-[440px] sm:w-[490px] 2xl:h-[520px] 2xl:w-[580px]"
                        style={{
                            background:
                                "radial-gradient(circle, var(--accent) 0%, var(--accent-2) 55%, transparent 80%)",
                            opacity: 0.24,
                        }}
                        aria-hidden="true"
                    />

                    {/* Single Outer Dashed Orbit Ring + Rotating Upright Code Glyphs */}
                    <HeroTechOrbit />

                    {/* Illuminated Solar Eclipse Crescent Ring Behind Portrait */}
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute left-1/2 top-[48%] z-0 h-[270px] w-[270px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[var(--accent)]/20 sm:h-[385px] sm:w-[385px] lg:h-[420px] lg:w-[420px] 2xl:h-[475px] 2xl:w-[475px]"
                        style={{
                            boxShadow:
                                "0 -2px 0 0 var(--poster-fill-bottom), 0 -18px 54px -10px var(--accent-glow), inset 0 2px 22px var(--accent-soft)",
                        }}
                    />

                    {/* DESKTOP LEFT ARCHITECTURAL STACK RAIL */}
                    <div className="absolute left-0 top-1/2 z-30 hidden w-[205px] -translate-y-1/2 flex-col gap-3 lg:flex xl:w-[235px] 2xl:w-[285px]">
                        {leftStack.map((item) => (
                            <div
                                key={item.index}
                                className="flex flex-col border-b border-[var(--border-color)] pb-3 2xl:pb-4"
                            >
                                <span className="font-mono-code text-[9.5px] font-semibold uppercase tracking-[0.18em] text-accent">
                                    {item.index} / {item.label}
                                </span>
                                <span className="font-heading mt-0.5 text-lg font-bold tracking-tight text-[var(--text-primary)] 2xl:text-xl">
                                    {item.value}
                                </span>
                            </div>
                        ))}
                    </div>

                    {/* DESKTOP RIGHT METRICS RAIL */}
                    <div className="absolute right-0 top-1/2 z-30 hidden w-[205px] -translate-y-1/2 flex-col gap-3 text-right lg:flex xl:w-[235px] 2xl:w-[285px]">
                        {recruiterMetrics.map((stat) => (
                            <div
                                key={stat.label}
                                className="flex flex-col border-b border-[var(--border-color)] pb-3 2xl:pb-4"
                            >
                                <span className="font-mono-code text-[9.5px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
                                    {stat.label}
                                </span>
                                <span className="font-heading mt-0.5 text-lg font-bold tabular-nums tracking-tight text-accent 2xl:text-xl">
                                    {stat.value}
                                </span>
                            </div>
                        ))}
                    </div>

                    {/* LAYER 1 (BACK): Futuristic Orbitron Wordmark */}
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-[7%] z-10 flex select-none justify-center overflow-hidden sm:bottom-[8%] lg:bottom-[7%]"
                    >
                        <span className={`poster-wordmark-back whitespace-nowrap uppercase ${wordmarkSizeClass}`}>
                            {heroWordmark}
                        </span>
                    </div>

                    {/* LAYER 2 (MIDGROUND): Dual-Theme Arms-Crossed Cutout Portrait — transparent bottom mask lets micro-dots breathe */}
                    <div
                        data-cursor="soft"
                        className="animate-poster-rise relative z-20 mx-auto aspect-[3/3.45] w-[262px] sm:w-[310px] md:w-[335px] lg:w-[350px] xl:w-[372px] 2xl:w-[418px]"
                        style={{
                            WebkitMaskImage:
                                "linear-gradient(to bottom, #000 0%, #000 84%, transparent 100%)",
                            maskImage:
                                "linear-gradient(to bottom, #000 0%, #000 84%, transparent 100%)",
                        }}
                    >
                        <Image
                            src={siteConfig.profile.portraitDark || "/hero-studio-dark.png"}
                            alt={`${siteConfig.brand.fullName} — Full Stack Developer`}
                            width={864}
                            height={1152}
                            priority
                            sizes="(max-width: 640px) 262px, (max-width: 1024px) 355px, 440px"
                            className="hero-img-dark h-full w-full object-contain object-bottom drop-shadow-[0_24px_46px_rgba(0,0,0,0.68)] transition-opacity duration-500"
                        />
                        <Image
                            src={siteConfig.profile.portraitLight || "/hero-studio-light.png"}
                            alt={`${siteConfig.brand.fullName} — Full Stack Developer`}
                            width={864}
                            height={1152}
                            priority
                            sizes="(max-width: 640px) 262px, (max-width: 1024px) 355px, 440px"
                            className="hero-img-light absolute inset-0 h-full w-full object-contain object-bottom drop-shadow-[0_20px_38px_rgba(15,23,42,0.16)] transition-opacity duration-500"
                        />
                    </div>

                    {/* LAYER 3 (FOREGROUND ECHO): Crisp Hairline Outline Across Sleeves */}
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-[7%] z-30 flex select-none justify-center overflow-hidden sm:bottom-[8%] lg:bottom-[7%]"
                    >
                        <span className={`poster-wordmark-front whitespace-nowrap uppercase ${wordmarkSizeClass}`}>
                            {heroWordmark}
                        </span>
                    </div>

                    {/* Wordmark Last-Letter Cat Anchor & Interactive Black Cat Companion (stage manages z-15 behind portrait vs z-35 on mouse chase) */}
                    <div className="pointer-events-none absolute inset-x-0 bottom-[7%] flex select-none justify-center sm:bottom-[8%] lg:bottom-[7%]">
                        <div className="relative inline-block">
                            <span
                                aria-hidden="true"
                                className={`poster-wordmark-back invisible whitespace-nowrap uppercase ${wordmarkSizeClass}`}
                            >
                                {heroWordmark}
                            </span>
                            <EngineerCat />
                        </div>
                    </div>

                    {/* Seamless hairline anchor keeps Hero grounded without painting an opaque band over micro-dots */}
                </div>
            </div>

            {/* MOBILE / TABLET STATS */}
            <div className="mb-5 mt-3 grid w-full max-w-md grid-cols-3 divide-x divide-[var(--border-color)] self-center rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] py-3 lg:hidden">
                {recruiterMetrics.map((stat) => (
                    <div
                        key={stat.label}
                        className="flex flex-col items-center px-2 text-center"
                    >
                        <span className="font-heading text-lg font-extrabold text-accent sm:text-xl">
                            {stat.value}
                        </span>
                        <span className="mt-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                            {stat.label}
                        </span>
                    </div>
                ))}
            </div>

            {/* BOTTOM SIGNATURE & ACTION BAR */}
            <div className="flex flex-col items-center justify-between gap-4 border-t border-[var(--border-color)] pt-3.5 sm:flex-row sm:items-center sm:gap-5">
                <div className="text-center sm:text-left">
                    <h1
                        id="hero-heading"
                        className="font-heading text-xl font-bold uppercase tracking-[0.02em] text-[var(--text-primary)] sm:text-2xl lg:text-[1.95rem]"
                    >
                        {siteConfig.brand.fullName.toUpperCase().replace(" REDOY", "")}{" "}
                        <span className="text-accent">{siteConfig.brand.last}</span>
                    </h1>
                    <p className="mt-0.5 text-xs font-medium tracking-[0.04em] text-[var(--text-secondary)]">
                        {siteConfig.profile.summary}
                    </p>
                </div>

                <div className="flex w-full flex-col items-stretch justify-center gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-end sm:gap-3">
                    <Link
                        href="#projects"
                        className="btn-atelier-primary inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full px-6 py-3 text-xs font-bold uppercase tracking-[0.12em]"
                    >
                        Explore Works
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="h-3.5 w-3.5"
                        >
                            <line x1="7" y1="17" x2="17" y2="7" />
                            <polyline points="7 7 17 7 17 17" />
                        </svg>
                    </Link>

                    {aboutData.resumeUrl && (
                        <a
                            href={aboutData.resumeUrl}
                            download="Jahirul_Islam_Redoy_Resume.pdf"
                            className="btn-atelier-outline inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 py-3 text-xs font-semibold uppercase tracking-[0.12em]"
                        >
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className="h-3.5 w-3.5 text-accent"
                            >
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                <polyline points="7 10 12 15 17 10" />
                                <line x1="12" y1="15" x2="12" y2="3" />
                            </svg>
                            Download CV
                        </a>
                    )}

                    <Link
                        href="#contact"
                        className="btn-atelier-contrast inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 py-3 text-xs font-bold uppercase tracking-[0.12em]"
                    >
                        Hire Me
                    </Link>
                </div>
            </div>
        </section>
    );
};

export default Hero;
