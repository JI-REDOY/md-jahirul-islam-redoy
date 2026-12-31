import sharp from "sharp";

interface FloodOptions {
    tolerance?: number;
    trim?: boolean;
    pad?: number;
}

/**
 * Fast, border-connected BFS flood-fill background remover using sharp.
 * Ideal for logos on solid white/black boxes (and clean fallback for portraits):
 * - Only removes background connected to the outer border, so white shirts & inner logo counters stay 100% intact
 * - Adds 1px anti-aliased edge feathering to prevent jagged stair-step halos
 * - Skips automatically if the image already has a transparent background
 */
export async function removeSolidBgServer(
    inputBuf: Buffer,
    options: FloodOptions = {}
): Promise<{ buffer: Buffer; removed: boolean }> {
    const tolerance = options.tolerance ?? 38;
    const shouldTrim = options.trim ?? false;
    const pad = options.pad ?? 12;

    const { data, info } = await sharp(inputBuf)
        .rotate()
        .resize(1200, 1500, { fit: "inside", withoutEnlargement: true })
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

    const { width, height, channels } = info;
    const totalPx = width * height;
    if (totalPx === 0) return { buffer: inputBuf, removed: false };

    let borderSamples = 0;
    let transparentBorder = 0;
    const rs: number[] = [];
    const gs: number[] = [];
    const bs: number[] = [];

    const sample = (x: number, y: number) => {
        const i = (y * width + x) * channels;
        const a = data[i + 3];
        borderSamples += 1;
        if (a < 180) {
            transparentBorder += 1;
        } else {
            rs.push(data[i]);
            gs.push(data[i + 1]);
            bs.push(data[i + 2]);
        }
    };

    const stepX = Math.max(1, Math.floor(width / 60));
    const stepY = Math.max(1, Math.floor(height / 60));
    for (let x = 0; x < width; x += stepX) {
        sample(x, 0);
        sample(x, height - 1);
    }
    for (let y = 0; y < height; y += stepY) {
        sample(0, y);
        sample(width - 1, y);
    }

    if (borderSamples > 0 && transparentBorder / borderSamples > 0.3) {
        return { buffer: inputBuf, removed: false };
    }
    if (rs.length === 0) return { buffer: inputBuf, removed: false };

    const median = (arr: number[]) => {
        arr.sort((a, b) => a - b);
        return arr[Math.floor(arr.length / 2)];
    };
    const bgR = median(rs);
    const bgG = median(gs);
    const bgB = median(bs);

    const distAt = (idx: number) => {
        const i = idx * channels;
        const dr = data[i] - bgR;
        const dg = data[i + 1] - bgG;
        const db = data[i + 2] - bgB;
        return Math.sqrt(dr * dr + dg * dg + db * db);
    };

    const visited = new Uint8Array(totalPx);
    const isBg = new Uint8Array(totalPx);
    const queue = new Int32Array(totalPx);
    let qHead = 0;
    let qTail = 0;

    const pushIfBg = (x: number, y: number) => {
        const idx = y * width + x;
        if (visited[idx]) return;
        visited[idx] = 1;
        if (distAt(idx) <= tolerance) {
            isBg[idx] = 1;
            queue[qTail++] = idx;
        }
    };

    for (let x = 0; x < width; x++) {
        pushIfBg(x, 0);
        pushIfBg(x, height - 1);
    }
    for (let y = 1; y < height - 1; y++) {
        pushIfBg(0, y);
        pushIfBg(width - 1, y);
    }

    while (qHead < qTail) {
        const idx = queue[qHead++];
        const x = idx % width;
        const y = (idx - x) / width;
        if (x > 0) pushIfBg(x - 1, y);
        if (x < width - 1) pushIfBg(x + 1, y);
        if (y > 0) pushIfBg(x, y - 1);
        if (y < height - 1) pushIfBg(x, y + 1);
    }

    // Require at least 2% background removed so we never destroy intentional full-bleed photos
    if (qTail < totalPx * 0.02) {
        return { buffer: inputBuf, removed: false };
    }

    const out = Buffer.from(data);
    const softMax = tolerance * 1.65;

    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const idx = y * width + x;
            const o = idx * 4;
            if (isBg[idx]) {
                out[o + 3] = 0;
                continue;
            }
            // Subtle 1px edge feathering for crisp anti-aliased cutout
            const touchesBg =
                (x > 0 && isBg[idx - 1]) ||
                (x < width - 1 && isBg[idx + 1]) ||
                (y > 0 && isBg[idx - width]) ||
                (y < height - 1 && isBg[idx + width]);
            if (touchesBg) {
                const d = distAt(idx);
                if (d < softMax) {
                    const ratio = Math.max(0, Math.min(1, (d - tolerance * 0.7) / (softMax - tolerance * 0.7)));
                    out[o + 3] = Math.round(out[o + 3] * ratio);
                }
            }
        }
    }

    let pngBuf = await sharp(out, {
        raw: { width, height, channels: 4 },
    })
        .png({ compressionLevel: 9 })
        .toBuffer();

    if (shouldTrim) {
        try {
            pngBuf = await sharp(pngBuf)
                .trim({ threshold: 10 })
                .extend({
                    top: pad,
                    bottom: pad,
                    left: pad,
                    right: pad,
                    background: { r: 0, g: 0, b: 0, alpha: 0 },
                })
                .png({ compressionLevel: 9 })
                .toBuffer();
        } catch {
            // keep untrimmed PNG if trim edge case occurs
        }
    }

    return { buffer: pngBuf, removed: true };
}
