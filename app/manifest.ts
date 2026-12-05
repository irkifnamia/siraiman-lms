import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: BRAND.name, short_name: BRAND.short, start_url: "/", display: "standalone",
    background_color: "#f8fafc", theme_color: BRAND.colors.theme,
    icons: [
      { src: BRAND.logo("icon-192.png"), sizes: "192x192", type: "image/png" },
      { src: BRAND.logo("logo.png"), sizes: "512x512", type: "image/png" },
      { src: BRAND.logo("icon-maskable-512.png"), sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
