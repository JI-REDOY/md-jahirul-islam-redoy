"use client";

/**
 * Shared Nimo JARVIS-inspired male voice engine:
 * 1) Primary: Server-side Gemini 3.8 Flash-Lite TTS (/api/nimo/tts, voice "Charon")
 *    — speaks English, Japanese, Chinese, Bangla, Hindi, Arabic, Korean, etc.
 *    natively in ONE consistent deep male voice on every OS/browser (no OS pack needed!),
 *    with client-side Blob URL caching for instant zero-cost replays.
 * 2) Graceful fallback: Browser SpeechSynthesis with deep male voice selector
 *    if offline or TTS API quota is momentarily unavailable.
 */

const PREFERRED_MALE_VOICES = [
    "google uk english male",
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
    "en-gb-x-gba",
    "en-gb-x-gbb",
    "en-gb-x-gbc",
    "en-gb-x-fis",
    "en-us-x-sfg",
    "en-us-x-tpc",
    "en-us-x-tpf",
    "en-us-x-iog",
];

const BANGLA_MALE_HINTS = ["pradeep", "bashkar", "bn-bd-x-bng", "male"];
const HINDI_MALE_HINTS = ["madhur", "prabhat", "male"];
const CHINESE_MALE_HINTS = ["yunxi", "yunyang", "yunjian", "kangkang", "zhiwei", "danny", "google 普通话", "male"];
const JAPANESE_MALE_HINTS = ["keita", "otoya", "daichi", "male"];
const KOREAN_MALE_HINTS = ["injoon", "hyunjun", "male"];

interface PickedVoice {
    voice: SpeechSynthesisVoice | null;
    confirmedMale: boolean;
}

const MAX_CLIENT_CACHE = 24;
const clientAudioCache = new Map<string, string>();

let activeAudioEl: HTMLAudioElement | null = null;
let activeFetchCtrl: AbortController | null = null;
let cachedConfirmedMale: SpeechSynthesisVoice | null = null;
let pendingWaitTimer: ReturnType<typeof setTimeout> | null = null;
let pendingVoicesHandler: (() => void) | null = null;
let playSessionId = 0;

function isFemaleVoice(v: SpeechSynthesisVoice): boolean {
    const n = `${v.name} ${v.voiceURI}`.toLowerCase();
    if (n.includes("male") && !n.includes("female")) return false;
    return KNOWN_FEMALE_HINTS.some((hint) => n.includes(hint));
}

function detectReplyLang(text: string): "bn" | "hi" | "ar" | "ja" | "zh" | "ko" | "en" {
    if (/[\u0980-\u09FF]/.test(text)) return "bn";
    if (/[\u0900-\u097F]/.test(text)) return "hi";
    if (/[\u0600-\u06FF]/.test(text)) return "ar";
    if (/[\u3040-\u30FF]/.test(text)) return "ja";
    if (/[\u4E00-\u9FFF]/.test(text)) return "zh";
    if (/[\uAC00-\uD7AF]/.test(text)) return "ko";
    return "en";
}

function pickJarvisVoice(): PickedVoice {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        return { voice: null, confirmedMale: false };
    }
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return { voice: null, confirmedMale: false };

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

    const gbMale = voices.find((v) => {
        const id = `${v.name} ${v.voiceURI}`.toLowerCase();
        return v.lang.toLowerCase().startsWith("en-gb") && id.includes("male") && !id.includes("female");
    });
    if (gbMale) {
        cachedConfirmedMale = gbMale;
        return { voice: gbMale, confirmedMale: true };
    }

    const enMale = voices.find((v) => {
        const id = `${v.name} ${v.voiceURI}`.toLowerCase();
        return v.lang.toLowerCase().startsWith("en") && id.includes("male") && !id.includes("female");
    });
    if (enMale) {
        cachedConfirmedMale = enMale;
        return { voice: enMale, confirmedMale: true };
    }

    const gbNonFemale = voices.find(
        (v) => v.lang.toLowerCase().startsWith("en-gb") && !isFemaleVoice(v)
    );
    if (gbNonFemale) return { voice: gbNonFemale, confirmedMale: false };

    const enNonFemale = voices.find(
        (v) => v.lang.toLowerCase().startsWith("en") && !isFemaleVoice(v)
    );
    if (enNonFemale) return { voice: enNonFemale, confirmedMale: false };

    const firstEn = voices.find((v) => v.lang.toLowerCase().startsWith("en")) || null;
    return { voice: firstEn, confirmedMale: false };
}

function pickVoiceForLang(langCode: "bn" | "hi" | "ar" | "ja" | "zh" | "ko"): PickedVoice {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        return { voice: null, confirmedMale: false };
    }
    const voices = window.speechSynthesis.getVoices();
    const candidates = voices.filter((v) => v.lang.toLowerCase().startsWith(langCode));
    if (candidates.length === 0) return { voice: null, confirmedMale: false };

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
    playSessionId += 1;
    clearPendingWait();
    if (activeFetchCtrl) {
        try {
            activeFetchCtrl.abort();
        } catch {
            // ignore
        }
        activeFetchCtrl = null;
    }
    if (activeAudioEl) {
        try {
            activeAudioEl.pause();
            activeAudioEl.currentTime = 0;
        } catch {
            // ignore
        }
        activeAudioEl = null;
    }
    try {
        window.speechSynthesis?.cancel();
    } catch {
        // ignore
    }
}

function cacheObjectUrl(text: string, url: string): void {
    if (clientAudioCache.has(text)) clientAudioCache.delete(text);
    clientAudioCache.set(text, url);
    if (clientAudioCache.size > MAX_CLIENT_CACHE) {
        const oldestKey = clientAudioCache.keys().next().value;
        if (oldestKey) {
            const oldUrl = clientAudioCache.get(oldestKey);
            clientAudioCache.delete(oldestKey);
            if (oldUrl) {
                try {
                    URL.revokeObjectURL(oldUrl);
                } catch {
                    // ignore
                }
            }
        }
    }
}

function playBlobUrl(
    url: string,
    sessionId: number,
    callbacks?: { onEnd?: () => void; onError?: () => void }
): boolean {
    if (sessionId !== playSessionId) return false;
    try {
        const audio = new Audio(url);
        audio.playbackRate = 1.05;
        audio.volume = 1;
        activeAudioEl = audio;
        audio.onended = () => {
            if (activeAudioEl === audio) activeAudioEl = null;
            callbacks?.onEnd?.();
        };
        audio.onerror = () => {
            if (activeAudioEl === audio) activeAudioEl = null;
            callbacks?.onError?.();
        };
        void audio.play().catch(() => {
            if (activeAudioEl === audio) activeAudioEl = null;
            callbacks?.onError?.();
        });
        return true;
    } catch {
        callbacks?.onError?.();
        return false;
    }
}

function speakWithBrowserFallback(
    cleaned: string,
    sessionId: number,
    callbacks?: { onEnd?: () => void; onError?: () => void }
): boolean {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        callbacks?.onError?.();
        return false;
    }
    const run = () => {
        if (sessionId !== playSessionId) return;
        try {
            window.speechSynthesis.cancel();
            const detected = detectReplyLang(cleaned);
            const picked =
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
        } catch {
            callbacks?.onError?.();
        }
    };

    const voicesNow = window.speechSynthesis.getVoices();
    if (!voicesNow || voicesNow.length === 0) {
        let fired = false;
        const go = () => {
            if (fired) return;
            fired = true;
            clearPendingWait();
            run();
        };
        pendingVoicesHandler = go;
        window.speechSynthesis.addEventListener?.("voiceschanged", go);
        pendingWaitTimer = setTimeout(go, 420);
        return true;
    }
    run();
    return true;
}

export function speakAsNimo(
    rawText: string,
    callbacks?: {
        onEnd?: () => void;
        onError?: () => void;
    }
): boolean {
    if (typeof window === "undefined") return false;
    const cleaned = rawText
        .replace(/[*_`#]+/g, "")
        .replace(/https?:\/\/\S+/g, "the link")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 550);
    if (!cleaned) return false;

    stopNimoVoice();
    const mySession = playSessionId;

    // Instant replay if already fetched during this tab session
    const cachedUrl = clientAudioCache.get(cleaned);
    if (cachedUrl) {
        cacheObjectUrl(cleaned, cachedUrl);
        return playBlobUrl(cachedUrl, mySession, {
            onEnd: callbacks?.onEnd,
            onError: () => speakWithBrowserFallback(cleaned, mySession, callbacks),
        });
    }

    // Call server-side Gemini 3.8 Flash-Lite TTS ("Charon" deep male voice across ALL languages!)
    const ctrl = new AbortController();
    activeFetchCtrl = ctrl;

    void fetch("/api/nimo/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: cleaned }),
        signal: ctrl.signal,
    })
        .then(async (res) => {
            if (mySession !== playSessionId) return;
            if (!res.ok) throw new Error("tts_http");
            const blob = await res.blob();
            if (!blob.size || mySession !== playSessionId) throw new Error("tts_empty");
            const url = URL.createObjectURL(blob);
            cacheObjectUrl(cleaned, url);
            playBlobUrl(url, mySession, {
                onEnd: callbacks?.onEnd,
                onError: () => speakWithBrowserFallback(cleaned, mySession, callbacks),
            });
        })
        .catch(() => {
            if (mySession !== playSessionId || ctrl.signal.aborted) return;
            speakWithBrowserFallback(cleaned, mySession, callbacks);
        })
        .finally(() => {
            if (activeFetchCtrl === ctrl) activeFetchCtrl = null;
        });

    return true;
}
