import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { getClientMeta } from "@/lib/auth";
import { checkChatRateLimit } from "@/lib/live-chat";

const TTS_MODEL = "gemini-3.8-flash-lite-tts";
const JARVIS_VOICE = "Charon";
const MAX_TEXT_LEN = 550;
const MAX_CACHE_ITEMS = 40;

// In-memory LRU cache so replaying a message or common greetings cost zero extra API quota
const audioCache = new Map<string, { buf: Buffer; mime: string }>();

function ensurePlayableWav(raw: Buffer, mimeType: string): { buf: Buffer; mime: string } {
    const mime = (mimeType || "audio/wav").toLowerCase();
    // Already a proper WAV/MP3/OGG container — return as-is
    if (
        mime.includes("wav") ||
        mime.includes("mpeg") ||
        mime.includes("mp3") ||
        mime.includes("ogg") ||
        (raw.length >= 12 && raw.toString("ascii", 0, 4) === "RIFF")
    ) {
        return { buf: raw, mime: mime.includes("wav") || raw.toString("ascii", 0, 4) === "RIFF" ? "audio/wav" : mime };
    }

    // Wrap raw linear PCM (audio/L16;rate=24000) in a standard 44-byte RIFF/WAV header for universal playback
    const rateMatch = mime.match(/rate=(\d+)/);
    const sampleRate = rateMatch ? Number(rateMatch[1]) || 24000 : 24000;
    const numChannels = 1;
    const bitsPerSample = 16;
    const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
    const blockAlign = (numChannels * bitsPerSample) / 8;
    const header = Buffer.alloc(44);
    header.write("RIFF", 0);
    header.writeUInt32LE(36 + raw.length, 4);
    header.write("WAVE", 8);
    header.write("fmt ", 12);
    header.writeUInt32LE(16, 16);
    header.writeUInt16LE(1, 20);
    header.writeUInt16LE(numChannels, 22);
    header.writeUInt32LE(sampleRate, 24);
    header.writeUInt32LE(byteRate, 28);
    header.writeUInt16LE(blockAlign, 32);
    header.writeUInt16LE(bitsPerSample, 34);
    header.write("data", 36);
    header.writeUInt32LE(raw.length, 40);
    return { buf: Buffer.concat([header, raw]), mime: "audio/wav" };
}

function cacheAudio(key: string, value: { buf: Buffer; mime: string }): void {
    if (audioCache.has(key)) audioCache.delete(key);
    audioCache.set(key, value);
    if (audioCache.size > MAX_CACHE_ITEMS) {
        const oldest = audioCache.keys().next().value;
        if (oldest) audioCache.delete(oldest);
    }
}

export async function POST(req: NextRequest) {
    const { ip } = getClientMeta(req);
    const allowed = await checkChatRateLimit(`nimo-tts:${ip}`, 20, 60 * 1000);
    if (!allowed) {
        return NextResponse.json({ error: "Voice limit reached. Try shortly." }, { status: 429 });
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
        return NextResponse.json({ error: "TTS unavailable." }, { status: 503 });
    }

    let body: { text?: string };
    try {
        body = (await req.json()) as { text?: string };
    } catch {
        return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    const text = typeof body.text === "string"
        ? body.text
              .replace(/[*_`#]+/g, "")
              .replace(/https?:\/\/\S+/g, "the link")
              .replace(/\s+/g, " ")
              .trim()
              .slice(0, MAX_TEXT_LEN)
        : "";

    if (!text) {
        return NextResponse.json({ error: "Empty text." }, { status: 400 });
    }

    const cacheKey = crypto.createHash("sha1").update(`${TTS_MODEL}:${JARVIS_VOICE}:${text}`).digest("hex");
    const cached = audioCache.get(cacheKey);
    if (cached) {
        cacheAudio(cacheKey, cached);
        return new NextResponse(new Uint8Array(cached.buf), {
            status: 200,
            headers: {
                "Content-Type": cached.mime,
                "Cache-Control": "private, max-age=86400",
                "X-Nimo-TTS-Cache": "HIT",
            },
        });
    }

    try {
        const ai = new GoogleGenAI({
            apiKey,
            httpOptions: { apiVersion: "v1beta", timeout: 15000 },
        });

        const response = await ai.models.generateContent({
            model: TTS_MODEL,
            contents: text,
            config: {
                responseModalities: ["AUDIO"],
                speechConfig: {
                    voiceConfig: {
                        prebuiltVoiceConfig: {
                            voiceName: JARVIS_VOICE,
                        },
                    },
                },
            },
        });

        const part = response.candidates?.[0]?.content?.parts?.[0];
        const inline = part?.inlineData;
        if (!inline?.data) {
            return NextResponse.json({ error: "No audio returned." }, { status: 502 });
        }

        const rawBuf = Buffer.from(inline.data, "base64");
        const playable = ensurePlayableWav(rawBuf, inline.mimeType || "audio/wav");
        cacheAudio(cacheKey, playable);

        return new NextResponse(new Uint8Array(playable.buf), {
            status: 200,
            headers: {
                "Content-Type": playable.mime,
                "Cache-Control": "private, max-age=86400",
                "X-Nimo-TTS-Cache": "MISS",
            },
        });
    } catch (err) {
        const detail = err instanceof Error ? err.message.slice(0, 140) : "tts_error";
        console.warn("[nimo-tts] fallback triggered:", detail);
        return NextResponse.json({ error: "TTS fallback" }, { status: 502 });
    }
}
