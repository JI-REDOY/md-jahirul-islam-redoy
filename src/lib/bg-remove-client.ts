"use client";

export type ClientBgResult =
    | { file: File; status: "removed" }
    | { file: File; status: "already-transparent" }
    | { file: File; status: "fallback-server" };

async function hasTransparentBorder(file: File): Promise<boolean> {
    if (file.type !== "image/png" && file.type !== "image/webp") return false;
    try {
        const bmp = await createImageBitmap(file);
        const w = Math.min(160, bmp.width);
        const h = Math.min(160, bmp.height);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) {
            bmp.close();
            return false;
        }
        ctx.drawImage(bmp, 0, 0, w, h);
        bmp.close();

        const data = ctx.getImageData(0, 0, w, h).data;
        let samples = 0;
        let transparent = 0;
        const check = (x: number, y: number) => {
            const a = data[(y * w + x) * 4 + 3];
            samples += 1;
            if (a < 180) transparent += 1;
        };
        for (let x = 0; x < w; x += Math.max(1, Math.floor(w / 40))) {
            check(x, 0);
            check(x, h - 1);
        }
        for (let y = 0; y < h; y += Math.max(1, Math.floor(h / 40))) {
            check(0, y);
            check(w - 1, y);
        }
        return samples > 0 && transparent / samples > 0.3;
    } catch {
        return false;
    }
}

/**
 * Browser-side Neural AI Background Removal (@imgly/background-removal).
 * - Zero Vercel serverless size bloat (runs entirely in the Admin's own browser via WebAssembly)
 * - Free, unlimited, handles complex rooms, hair edges, and outdoor photos
 * - Skips instantly if image is already transparent
 * - Falls back cleanly to server-side flood-fill if browser blocks WASM/model fetch
 */
export async function removeImageBgClient(
    file: File,
    onProgress?: (pct: number) => void
): Promise<ClientBgResult> {
    if (await hasTransparentBorder(file)) {
        return { file, status: "already-transparent" };
    }

    try {
        onProgress?.(5);
        const { removeBackground } = await import("@imgly/background-removal");
        const blob = await removeBackground(file, {
            model: "isnet_fp16",
            output: { format: "image/png", quality: 0.94 },
            progress: (_key: string, current: number, total: number) => {
                if (total > 0) {
                    onProgress?.(Math.min(99, Math.max(5, Math.round((current / total) * 100))));
                }
            },
        });

        const baseName = file.name.replace(/\.[^.]+$/, "") || "cutout";
        const outFile = new File([blob], `${baseName}-transparent.png`, {
            type: "image/png",
        });
        return { file: outFile, status: "removed" };
    } catch (err) {
        console.warn("[bg-remove-client] Falling back to server flood-fill:", err);
        return { file, status: "fallback-server" };
    }
}
