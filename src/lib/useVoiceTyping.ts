"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface BrowserSpeechRecognitionResult extends ArrayLike<{ transcript: string }> {
    isFinal?: boolean;
}
interface BrowserSpeechRecognition extends EventTarget {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    maxAlternatives: number;
    onresult: ((ev: { resultIndex?: number; results: ArrayLike<BrowserSpeechRecognitionResult> }) => void) | null;
    onerror: ((ev: { error?: string }) => void) | null;
    onend: (() => void) | null;
    start: () => void;
    stop: () => void;
    abort: () => void;
}

export function useVoiceTyping({
    getBaseText,
    onTranscript,
    onError,
}: {
    getBaseText: () => string;
    onTranscript: (nextText: string) => void;
    onError: (msg: string | null) => void;
}) {
    const [listening, setListening] = useState(false);
    const [lang, setLang] = useState<"en-US" | "bn-BD">("en-US");
    const recRef = useRef<BrowserSpeechRecognition | null>(null);
    const onTranscriptRef = useRef(onTranscript);
    const onErrorRef = useRef(onError);
    const getBaseTextRef = useRef(getBaseText);

    useEffect(() => {
        onTranscriptRef.current = onTranscript;
        onErrorRef.current = onError;
        getBaseTextRef.current = getBaseText;
    }, [onTranscript, onError, getBaseText]);

    const stop = useCallback(() => {
        try {
            recRef.current?.stop();
        } catch {
            // ignore
        }
        setListening(false);
    }, []);

    useEffect(() => {
        return () => {
            try {
                recRef.current?.abort();
            } catch {
                // ignore
            }
        };
    }, []);

    const toggle = useCallback(() => {
        if (typeof window === "undefined") return;
        if (listening && recRef.current) {
            stop();
            return;
        }
        onErrorRef.current(null);
        if (!window.isSecureContext) {
            onErrorRef.current("Mic requires HTTPS (or localhost).");
            return;
        }
        const w = window as unknown as {
            SpeechRecognition?: new () => BrowserSpeechRecognition;
            webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
        };
        const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
        if (!Rec) {
            onErrorRef.current("Voice typing requires Chrome, Edge, or Safari.");
            return;
        }
        try {
            recRef.current?.abort();
        } catch {
            // ignore
        }

        const rec = new Rec();
        rec.lang = lang;
        rec.continuous = false;
        rec.interimResults = true;
        rec.maxAlternatives = 1;

        let finalText = getBaseTextRef.current().trim();
        rec.onresult = (ev) => {
            let interim = "";
            const start = typeof ev.resultIndex === "number" ? ev.resultIndex : 0;
            for (let i = start; i < ev.results.length; i++) {
                const res = ev.results[i];
                const seg = res?.[0]?.transcript?.trim();
                if (!seg) continue;
                if (res?.isFinal) {
                    finalText = `${finalText} ${seg}`.trim();
                } else {
                    interim = `${interim} ${seg}`.trim();
                }
            }
            const combined = `${finalText} ${interim}`.trim();
            onTranscriptRef.current(combined);
        };
        rec.onerror = (ev) => {
            setListening(false);
            const code = ev?.error || "";
            if (code === "not-allowed" || code === "service-not-allowed") {
                onErrorRef.current("Mic blocked — allow microphone access in browser settings.");
            } else if (code === "audio-capture") {
                onErrorRef.current("No microphone found on this device.");
            } else if (code === "network") {
                onErrorRef.current("Speech service unreachable — check internet.");
            } else if (code === "no-speech") {
                onErrorRef.current("Didn't catch that — tap mic and speak clearly.");
            } else if (code && code !== "aborted") {
                onErrorRef.current("Voice typing failed — try again.");
            }
        };
        rec.onend = () => {
            setListening(false);
            recRef.current = null;
        };

        recRef.current = rec;
        try {
            rec.start();
            setListening(true);
        } catch {
            setListening(false);
            onErrorRef.current("Could not start microphone — try again.");
        }
    }, [lang, listening, stop]);

    const toggleLang = useCallback(() => {
        setLang((l) => (l === "en-US" ? "bn-BD" : "en-US"));
    }, []);

    return { listening, lang, toggle, stop, toggleLang };
}
