import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "ModPlatform", short_name: "ModPlatform", description: "Discover and share game mods.", start_url: "/", display: "standalone", background_color: "#08090b", theme_color: "#08090b",
    icons: [48, 96, 192, 512].map((n) => ({ src: `/icons/icon-${n}.png`, sizes: `${n}x${n}`, type: "image/png", purpose: "any" as const })) };
}
