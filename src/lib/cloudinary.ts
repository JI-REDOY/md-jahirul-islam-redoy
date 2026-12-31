import { v2 as cloudinary } from "cloudinary";

let configured = false;

export function isCloudinaryConfigured(): boolean {
    return Boolean(
        process.env.CLOUDINARY_CLOUD_NAME &&
            process.env.CLOUDINARY_API_KEY &&
            process.env.CLOUDINARY_API_SECRET
    );
}

function ensureConfigured() {
    if (configured) return;
    if (!isCloudinaryConfigured()) {
        throw new Error("Cloudinary environment variables are missing.");
    }
    cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET,
        secure: true,
    });
    configured = true;
}

export interface UploadedAsset {
    url: string;
    publicId: string;
    width?: number;
    height?: number;
    bytes: number;
    format: string;
    resourceType: "image" | "raw";
}

export async function uploadBufferToCloudinary(
    buffer: Buffer,
    options: {
        folder: string;
        resourceType?: "image" | "raw";
        publicId?: string;
        format?: string;
    }
): Promise<UploadedAsset> {
    ensureConfigured();
    const resourceType = options.resourceType ?? "image";

    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            {
                folder: `ji-redoy-portfolio/${options.folder}`,
                resource_type: resourceType,
                public_id: options.publicId,
                overwrite: true,
                format: options.format,
                use_filename: false,
                unique_filename: !options.publicId,
            },
            (error, result) => {
                if (error || !result) {
                    reject(error ?? new Error("Cloudinary upload failed."));
                    return;
                }
                resolve({
                    url: result.secure_url,
                    publicId: result.public_id,
                    width: result.width,
                    height: result.height,
                    bytes: result.bytes,
                    format: result.format,
                    resourceType,
                });
            }
        );
        stream.end(buffer);
    });
}

export async function deleteFromCloudinary(
    publicId: string,
    resourceType: "image" | "raw" = "image"
): Promise<void> {
    ensureConfigured();
    await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
}
