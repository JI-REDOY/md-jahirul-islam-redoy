import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
    return {
        name: "MD JAHIRUL ISLAM REDOY",
        short_name: "JI REDOY",
        description:
            "Official portfolio of MD JAHIRUL ISLAM REDOY (JI REDOY), Full Stack Web Developer from Dhaka, Bangladesh specializing in Next.js, React, TypeScript, and MongoDB.",
        start_url: "/",
        display: "standalone",
        background_color: "#09090b",
        theme_color: "#d9526f",
        icons: [
            {
                src: "/icon-192.png",
                sizes: "192x192",
                type: "image/png",
            },
            {
                src: "/icon-512.png",
                sizes: "512x512",
                type: "image/png",
            },
        ],
    };
}
