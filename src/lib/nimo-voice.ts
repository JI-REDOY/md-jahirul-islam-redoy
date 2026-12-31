"use client";

/**
 * Shared JARVIS-inspired refined male English voice selector for Nimo
 * (uses built-in OS/browser SpeechSynthesis — zero external API cost).
 */

const PREFERRED_MALE_VOICES = [
    "google uk english male",
    "microsoft ryan",
    "microsoft george",
    "arthur",
    "oliver",
    "daniel",
    "microsoft guy",
    "microsoft mark",
    "microsoft david",
    "aaron",
    "alex",
    "fred",
    "reed",
    "gordon",
    "james",
    "liam",
];

const KNOWN_FEMALE_HINTS = [
    "female",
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
    "heera",
    "neerja",
    "kalpana",
    "priya",
    "kate",
    "serena",
    "allison",
    "ava",
    "nora",
    "google uk english female",
    "google us english",
];

let cachedVoice: SpeechSynthesisVoice | null = null;

function pickJarvisVoice(): SpeechSynthesisVoice | null {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;

    // 1. Exact priority match against curated refined male voices (British first!)
    for (const target of PREFERRED_MALE_VOICES) {
        const found = voices.find((v) => v.name.toLowerCase().includes(target));
        if (found) {
            cachedVoice = found;
            return found;
        }
    }

    // 2. Any en-GB voice that isn't explicitly female
    const gbMale = voices.find((v) => {
        const n = v.name.toLowerCase();
        return (
            v.lang.toLowerCase().startsWith("en-gb") &&
            !KNOWN_FEMALE_HINTS.some((f) => n.includes(f))
        );
    });
    if (gbMale) {
        cachedVoice = gbMale;
        return gbMale;
    }

    // 3. Any English voice explicitly mentioning "male" or not matching known female voices
    const anyEnMale = voices.find((v) => {
        const n = v.name.toLowerCase();
        return (
            v.lang.toLowerCase().startsWith("en") &&
            (n.includes("male") || !KNOWN_FEMALE_HINTS.some((f) => n.includes(f)))
        );
    });
    if (anyEnMale) {
        cachedVoice = anyEnMale;
        return anyEnMale;
    }

    // 4. Fallback to first English voice
    const firstEn = voices.find((v) => v.lang.toLowerCase().startsWith("en")) || null;
    cachedVoice = firstEn;
    return firstEn;
}

if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.addEventListener?.("voiceschanged", () => {
        cachedVoice = null;
        pickJarvisVoice();
    });
}

export function stopNimoVoice(): void {
    try {
        window.speechSynthesis?.cancel();
    } catch {
        // ignore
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

    try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(cleaned);
        const voice = cachedVoice || pickJarvisVoice();
        if (voice) {
            utter.voice = voice;
            utter.lang = voice.lang;
        } else {
            utter.lang = "en-GB";
        }
        // Refined calm JARVIS-like male cadence (deeper pitch, crisp measured pace)
        utter.pitch = 0.86;
        utter.rate = 0.96;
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
