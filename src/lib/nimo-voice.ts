"use client";

/**
 * Shared JARVIS-inspired deep British male voice engine for Nimo.
 * Waits briefly for async browser voices (fixes Chrome's first-click female default),
 * recognizes Windows/Edge/macOS/Android Google TTS male voice IDs,
 * and drops pitch dynamically if a device lacks a confirmed male voice.
 */

const PREFERRED_MALE_VOICES = [
    // Chrome Desktop British Male (best free JARVIS tone!)
    "google uk english male",
    // Edge / Windows 11 Natural British & US Male voices
    "microsoft ryan",
    "microsoft thomas",
    "microsoft george",
    "microsoft alfie",
    "microsoft elliot",
    "microsoft oliver",
    "microsoft noah",
    "microsoft christopher",
    "microsoft andrew",
    "microsoft brian",
    "microsoft guy",
    "microsoft eric",
    "microsoft roger",
    "microsoft steffan",
    "microsoft mark",
    "microsoft david",
    "microsoft richard",
    "microsoft william",
    "microsoft liam",
    "microsoft connor",
    "microsoft sean",
    "microsoft sam",
    "microsoft prabhat",
    "microsoft ravi",
    // macOS / iOS refined male voices
    "daniel",
    "arthur",
    "oliver",
    "aaron",
    "gordon",
    "jamie",
    "alex",
    "fred",
    "reed",
    "james",
    "liam",
    "evan",
    "nathan",
    "tom",
    // Android Chrome Google TTS male voice IDs
    "en-gb-x-gbd",
    "en-gb-x-rjs",
    "en-us-x-tpd",
    "en-us-x-iom",
    "en-us-x-iob",
    "en-us-x-iol",
];

const KNOWN_FEMALE_HINTS = [
    "female",
    "woman",
    "girl",
    "zira",
    "hazel",
    "susan",
    "samantha",
    "victoria",
    "karen",
    "moira",
    "tessa",
    "fiona",
    "aria",
    "jenny",
    "sonia",
    "libby",
    "maisie",
    "heera",
    "neerja",
    "kalpana",
    "priya",
    "kate",
    "serena",
    "allison",
    "ava",
    "emma",
    "michelle",
    "ana",
    "ashley",
    "cora",
    "elizabeth",
    "molly",
    "monica",
    "elena",
    "eva",
    "grace",
    "chloe",
    "sophia",
    "olivia",
    "isabella",
    "emily",
    "natasha",
    "clara",
    "claire",
    "laura",
    "lucy",
    "martha",
    "catherine",
    "rachel",
    "hannah",
    "sarah",
    "linda",
    "kathy",
    "nora",
    "zoe",
    "veena",
    "lekha",
    "sangeeta",
    "google uk english female",
    "google us english",
    // Android Google TTS known female IDs
    "en-gb-x-gba",
    "en-gb-x-gbb",
    "en-gb-x-gbc",
    "en-gb-x-fis",
    "en-us-x-sfg",
    "en-us-x-tpc",
    "en-us-x-tpf",
    "en-us-x-iog",
];

interface PickedVoice {
    voice: SpeechSynthesisVoice | null;
    confirmedMale: boolean;
}

let cachedConfirmedMale: SpeechSynthesisVoice | null = null;
let pendingWaitTimer: ReturnType<typeof setTimeout> | null = null;
let pendingVoicesHandler: (() => void) | null = null;

function isFemaleVoice(v: SpeechSynthesisVoice): boolean {
    const n = `${v.name} ${v.voiceURI}`.toLowerCase();
    if (n.includes("male") && !n.includes("female")) return false;
    return KNOWN_FEMALE_HINTS.some((hint) => n.includes(hint));
}

function pickJarvisVoice(): PickedVoice {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        return { voice: null, confirmedMale: false };
    }
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) {
        return { voice: null, confirmedMale: false };
    }

    // 1. Exact priority match against curated deep male voices (British JARVIS first!)
    for (const target of PREFERRED_MALE_VOICES) {
        const found = voices.find((v) => {
            const id = `${v.name} ${v.voiceURI}`.toLowerCase();
            return id.includes(target) && !isFemaleVoice(v);
        });
        if (found) {
            cachedConfirmedMale = found;
            return { voice: found, confirmedMale: true };
        }
    }

    // 2. Any en-GB voice explicitly labeled male
    const gbExplicitMale = voices.find((v) => {
        const id = `${v.name} ${v.voiceURI}`.toLowerCase();
        return (
            v.lang.toLowerCase().startsWith("en-gb") &&
            id.includes("male") &&
            !id.includes("female")
        );
    });
    if (gbExplicitMale) {
        cachedConfirmedMale = gbExplicitMale;
        return { voice: gbExplicitMale, confirmedMale: true };
    }

    // 3. Any English voice explicitly labeled male
    const anyExplicitMale = voices.find((v) => {
        const id = `${v.name} ${v.voiceURI}`.toLowerCase();
        return (
            v.lang.toLowerCase().startsWith("en") &&
            id.includes("male") &&
            !id.includes("female")
        );
    });
    if (anyExplicitMale) {
        cachedConfirmedMale = anyExplicitMale;
        return { voice: anyExplicitMale, confirmedMale: true };
    }

    // 4. Any en-GB voice that isn't known female (don't permanently lock cache!)
    const gbNonFemale = voices.find(
        (v) => v.lang.toLowerCase().startsWith("en-gb") && !isFemaleVoice(v)
    );
    if (gbNonFemale) {
        return { voice: gbNonFemale, confirmedMale: false };
    }

    // 5. Any English voice that isn't known female (don't permanently lock cache!)
    const enNonFemale = voices.find(
        (v) => v.lang.toLowerCase().startsWith("en") && !isFemaleVoice(v)
    );
    if (enNonFemale) {
        return { voice: enNonFemale, confirmedMale: false };
    }

    // 6. Last-resort English voice — caller drops pitch sharply for deep masculine register
    const firstEn = voices.find((v) => v.lang.toLowerCase().startsWith("en")) || null;
    return { voice: firstEn, confirmedMale: false };
}

if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.addEventListener?.("voiceschanged", () => {
        cachedConfirmedMale = null;
        pickJarvisVoice();
    });
}

function clearPendingWait(): void {
    if (pendingWaitTimer) {
        clearTimeout(pendingWaitTimer);
        pendingWaitTimer = null;
    }
    if (pendingVoicesHandler && typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.removeEventListener?.("voiceschanged", pendingVoicesHandler);
        pendingVoicesHandler = null;
    }
}

export function stopNimoVoice(): void {
    clearPendingWait();
    try {
        window.speechSynthesis?.cancel();
    } catch {
        // ignore
    }
}

const BANGLA_MALE_HINTS = ["pradeep", "bashkar", "bn-bd-x-bng", "male"];
const HINDI_MALE_HINTS = ["madhur", "prabhat", "male"];
const CHINESE_MALE_HINTS = ["yunxi", "yunyang", "yunjian", "kangkang", "zhiwei", "danny", "google 普通话", "male"];
const JAPANESE_MALE_HINTS = ["keita", "otoya", "daichi", "male"];
const KOREAN_MALE_HINTS = ["injoon", "hyunjun", "male"];

function detectReplyLang(text: string): "bn" | "hi" | "ar" | "ja" | "zh" | "ko" | "en" {
    if (/[\u0980-\u09FF]/.test(text)) return "bn";
    if (/[\u0900-\u097F]/.test(text)) return "hi";
    if (/[\u0600-\u06FF]/.test(text)) return "ar";
    // Check Japanese kana BEFORE Han/CJK so pure Chinese gets zh-CN instead of ja-JP!
    if (/[\u3040-\u30FF]/.test(text)) return "ja";
    if (/[\u4E00-\u9FFF]/.test(text)) return "zh";
    if (/[\uAC00-\uD7AF]/.test(text)) return "ko";
    return "en";
}

function pickVoiceForLang(langCode: "bn" | "hi" | "ar" | "ja" | "zh" | "ko"): PickedVoice {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        return { voice: null, confirmedMale: false };
    }
    const voices = window.speechSynthesis.getVoices();
    const candidates = voices.filter((v) => v.lang.toLowerCase().startsWith(langCode));
    if (candidates.length === 0) {
        return { voice: null, confirmedMale: false };
    }
    const hints =
        langCode === "bn"
            ? BANGLA_MALE_HINTS
            : langCode === "hi"
              ? HINDI_MALE_HINTS
              : langCode === "zh"
                ? CHINESE_MALE_HINTS
                : langCode === "ja"
                  ? JAPANESE_MALE_HINTS
                  : langCode === "ko"
                    ? KOREAN_MALE_HINTS
                    : ["hamed", "shakir", "naayf", "tarik", "male"];
    for (const h of hints) {
        const hit = candidates.find((v) => {
            const id = `${v.name} ${v.voiceURI}`.toLowerCase();
            return id.includes(h) && !isFemaleVoice(v);
        });
        if (hit) return { voice: hit, confirmedMale: true };
    }
    const nonFemale = candidates.find((v) => !isFemaleVoice(v));
    return { voice: nonFemale || candidates[0], confirmedMale: false };
}

function fireUtterance(
    cleaned: string,
    callbacks?: { onEnd?: () => void; onError?: () => void }
): boolean {
    try {
        window.speechSynthesis.cancel();
        const detected = detectReplyLang(cleaned);
        const picked: PickedVoice =
            detected === "en"
                ? cachedConfirmedMale
                    ? { voice: cachedConfirmedMale, confirmedMale: true }
                    : pickJarvisVoice()
                : pickVoiceForLang(detected);

        const utter = new SpeechSynthesisUtterance(cleaned);
        if (picked.voice) {
            utter.voice = picked.voice;
            utter.lang = picked.voice.lang;
        } else {
            utter.lang =
                detected === "bn"
                    ? "bn-BD"
                    : detected === "hi"
                      ? "hi-IN"
                      : detected === "ar"
                        ? "ar-SA"
                        : detected === "ja"
                          ? "ja-JP"
                          : detected === "zh"
                            ? "zh-CN"
                            : detected === "ko"
                              ? "ko-KR"
                              : "en-GB";
        }

        // Natural crisp human speaking pace (slightly faster) + deep composed male register
        const isKnownFemale = picked.voice ? isFemaleVoice(picked.voice) : false;
        if (picked.confirmedMale && !isKnownFemale) {
            utter.pitch = 0.8;
            utter.rate = 1.06;
        } else {
            utter.pitch = 0.66;
            utter.rate = 1.02;
        }
        utter.volume = 1;
        utter.onend = () => callbacks?.onEnd?.();
        utter.onerror = () => callbacks?.onError?.();
        window.speechSynthesis.speak(utter);
        return true;
    } catch {
        callbacks?.onError?.();
        return false;
    }
}

export function speakAsNimo(
    rawText: string,
    callbacks?: {
        onEnd?: () => void;
        onError?: () => void;
    }
): boolean {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
    const cleaned = rawText
        .replace(/[*_`#]+/g, "")
        .replace(/https?:\/\/\S+/g, "the link")
        .replace(/\s+/g, " ")
        .trim();
    if (!cleaned) return false;

    clearPendingWait();

    // Wait briefly if Chrome hasn't loaded OS voices yet so the FIRST line never defaults female!
    const voicesNow = window.speechSynthesis.getVoices();
    if (!voicesNow || voicesNow.length === 0) {
        let spoken = false;
        const go = () => {
            if (spoken) return;
            spoken = true;
            clearPendingWait();
            fireUtterance(cleaned, callbacks);
        };
        pendingVoicesHandler = go;
        window.speechSynthesis.addEventListener?.("voiceschanged", go);
        pendingWaitTimer = setTimeout(go, 420);
        return true;
    }

    return fireUtterance(cleaned, callbacks);
}
