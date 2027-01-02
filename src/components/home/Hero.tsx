import React from "react";
import Link from "next/link";
import Image from "next/image";
import TypingText from "./TypingText";
import HeroTechOrbit from "./HeroTechOrbit";
import EngineerCat from "./EngineerCat";
import { getPortfolioBundleCached } from "@/lib/portfolio-data";
import { computePortfolioMetrics } from "@/lib/portfolio-metrics";

const Hero = async () => {
    const { siteConfig, aboutData, projects, skills } = await getPortfolioBundleCached();
    const roles = siteConfig.profile.headlineRoles;
    const leftStack = siteConfig.highlights;
    const { heroMetrics: recruiterMetrics } = computePortfolioMetrics({
        projects,
        skills,
        aboutData,
        siteConfig,
    });
    const heroWordmark = (siteConfig.brand.heroWordmark?.trim() || "ENGINEER").toUpperCase();
    const catSleep = siteConfig.sections?.catSleep !== false;
    const catGreet = siteConfig.sections?.catGreet !== false;
    const catPlay = siteConfig.sections?.catPlay !== false;
    const showCat =
        siteConfig.sections?.engineerCat !== false &&
        (catSleep || catGreet || catPlay);
    const wordmarkSizeClass =
        heroWordmark.length >= 11
            ? "text-[min(7.8vw,11svh)] sm:text-[min(8.6vw,12svh)] lg:text-[min(7.8vw,13.5svh)] xl:text-[min(6.8rem,14svh)] 2xl:text-[min(7.9rem,14.5svh)]"
            : heroWordmark.length >= 9
              ? "text-[min(9.2vw,12.5svh)] sm:text-[min(10.3vw,13.5svh)] lg:text-[min(9.2vw,15svh)] xl:text-[min(8.1rem,15.5svh)] 2xl:text-[min(9.4rem,16svh)]"
              : "text-[min(10.6vw,13.5svh)] sm:text-[min(12vw,14.5svh)] lg:text-[min(10.8vw,15.8svh)] xl:text-[min(9.5rem,16.8svh)] 2xl:text-[min(10.8rem,17.5svh)]";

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
            className="hero-section container-studio relative flex min-h-[calc(100svh-5.25rem)] flex-col justify-between pb-3 pt-1.5 sm:pb-3.5 sm:pt-2 lg:min-h-0 lg:flex-1 lg:pb-4 lg:pt-2.5"
        >
            {/* UPPER FUTURISTIC ORBITRON MOTTO */}
            <div className="hero-motto animate-poster-rise relative z-30 flex shrink-0 flex-col items-center pt-2 text-center sm:pt-2.5">
                <span className="font-mono-code text-[10.5px] font-semibold uppercase tracking-[0.22em] text-accent sm:text-[11px] sm:tracking-[0.24em]">
                    <TypingText words={roles} />
                </span>
                <p className="hero-motto-title font-poster mt-1 text-[1.45rem] font-extrabold leading-[1.06] tracking-[0.01em] text-[var(--text-primary)] sm:text-[2.1rem] lg:text-[min(2.55rem,5.2svh)] xl:text-[min(2.85rem,5.6svh)]">
                    {mottoLead}
                    {mottoAccent && (
                        <>
                            {" "}
                            <span className="text-accent">{mottoAccent}</span>
                        </>
                    )}
                </p>
                <p className="mt-2 max-w-[64ch] text-[13px] font-medium leading-snug tracking-[0.01em] text-[var(--text-secondary)] sm:mt-2.5 sm:text-[14px] lg:text-[15px]">
                    Great ideas die in drafts.{" "}
                    <span className="font-semibold text-[var(--text-primary)]">
                        Hire me, and watch yours{" "}
                        <span className="text-accent">go live.</span>
                    </span>
                </p>
            </div>

            {/* CENTER SOLAR ECLIPSE HALO STAGE */}
            <div className="hero-stage-shell relative flex min-h-0 w-full flex-1 flex-col items-center justify-end">
                <div className="relative flex w-full items-end justify-center">
                    {/* Soft Studio Portrait Halo (full depth in Light, whisper-subtle in Dark) */}
                    <div
                        className="studio-ambient-wash pointer-events-none absolute left-1/2 top-[50%] -z-10 h-[340px] w-[380px] -translate-x-1/2 -translate-y-1/2 rounded-full transition-opacity duration-300 sm:h-[540px] sm:w-[620px] 2xl:h-[640px] 2xl:w-[720px]"
                        style={{
                            background:
                                "radial-gradient(circle at center, color-mix(in srgb, var(--accent) 24%, transparent) 0%, color-mix(in srgb, var(--accent-2) 12%, transparent) 42%, transparent 72%)",
                        }}
                        aria-hidden="true"
                    />

                    {/* Single Outer Dashed Orbit Ring + Rotating Upright Code Glyphs */}
                    <HeroTechOrbit />

                    {/* Crisp Solar Eclipse Hairline Ring Behind Portrait */}
                    <div
                        aria-hidden="true"
                        className="hero-eclipse-ring pointer-events-none absolute left-1/2 top-[48%] z-0 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[var(--accent)]/25"
                        style={{
                            boxShadow: "0 -1.5px 0 0 var(--poster-fill-bottom)",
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

                    {/* LAYER 1 (BACK): Futuristic Orbitron Wordmark — raised slightly for balanced framing */}
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex select-none justify-center overflow-hidden sm:bottom-5 lg:bottom-6"
                    >
                        <span className={`poster-wordmark-back whitespace-nowrap uppercase leading-[0.82] ${wordmarkSizeClass}`}>
                            {heroWordmark}
                        </span>
                    </div>

                    {/* LAYER 2 (MIDGROUND): Dual-Theme Portrait — height-aware fluid scaling keeps name & buttons above fold on ALL laptops! */}
                    <div
                        data-cursor="soft"
                        className="hero-portrait-stage animate-poster-rise relative z-20 mx-auto aspect-[3/3.45]"
                        style={{
                            WebkitMaskImage:
                                "linear-gradient(to bottom, #000 0%, #000 82%, transparent 100%)",
                            maskImage:
                                "linear-gradient(to bottom, #000 0%, #000 82%, transparent 100%)",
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
                        className="pointer-events-none absolute inset-x-0 bottom-4 z-30 flex select-none justify-center overflow-hidden sm:bottom-5 lg:bottom-6"
                    >
                        <span className={`poster-wordmark-front whitespace-nowrap uppercase leading-[0.82] ${wordmarkSizeClass}`}>
                            {heroWordmark}
                        </span>
                    </div>

                    {/* Wordmark Last-Letter Cat Anchor & Interactive Black Cat Companion (synced with raised wordmark!) */}
                    {showCat && (
                        <div className="pointer-events-none absolute inset-x-0 bottom-4 flex select-none justify-center sm:bottom-5 lg:bottom-6">
                            <div className="relative inline-block">
                                <span
                                    aria-hidden="true"
                                    className={`poster-wordmark-back invisible whitespace-nowrap uppercase leading-[0.82] ${wordmarkSizeClass}`}
                                >
                                    {heroWordmark}
                                </span>
                                <EngineerCat
                                    key={`${catSleep ? 1 : 0}-${catGreet ? 1 : 0}-${catPlay ? 1 : 0}`}
                                    allowSleep={catSleep}
                                    allowGreet={catGreet}
                                    allowPlay={catPlay}
                                />
                            </div>
                        </div>
                    )}

                    {/* Seamless hairline anchor keeps Hero grounded without painting an opaque band over micro-dots */}
                </div>
            </div>

            {/* MOBILE / TABLET STATS (grounded cleanly directly beneath the ENGINEER ledge!) */}
            <div className="mb-4 mt-0 grid w-full grid-cols-3 divide-x divide-[var(--border-color)] border-y border-[var(--border-color)] bg-[var(--bg-card)]/70 py-2.5 lg:hidden">
                {recruiterMetrics.map((stat) => (
                    <div
                        key={stat.label}
                        className="flex flex-col items-center px-1.5 text-center"
                    >
                        <span className="font-heading text-base font-extrabold tabular-nums text-accent sm:text-xl">
                            {stat.value}
                        </span>
                        <span className="mt-0.5 text-[9.5px] font-medium leading-tight text-[var(--text-secondary)] sm:text-[10px]">
                            {stat.label}
                        </span>
                    </div>
                ))}
            </div>

            {/* BOTTOM SIGNATURE & ACTION BAR */}
            <div className="hero-bottom-bar flex shrink-0 flex-col items-center justify-between gap-3 pt-2.5 sm:flex-row sm:items-center sm:gap-5 lg:border-t lg:border-[var(--border-color)] lg:pt-3">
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

                <div className="grid w-full grid-cols-2 gap-2.5 sm:flex sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-end sm:gap-3">
                    <Link
                        href="#projects"
                        className="btn-atelier-primary col-span-2 inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full px-6 py-3 text-xs font-bold uppercase tracking-[0.12em] sm:col-span-1"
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

                    {(aboutData.cvUrl || aboutData.resumeUrl) && (
                        <a
                            href="/api/document/cv"
                            download="Jahirul_Islam_Redoy_CV.pdf"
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

                    <a
                        href={`mailto:${aboutData.email}?subject=${encodeURIComponent("Hiring Inquiry — Full Stack Developer")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-atelier-contrast inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 py-3 text-xs font-bold uppercase tracking-[0.12em]"
                    >
                        Hire Me
                    </a>
                </div>
            </div>
        </section>
    );
};

export default Hero;
