import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "JLn SpeakSmart",
    short_name: "JLn SpeakSmart",
    description: "Your personal AI coach for interviews and presentations.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#061545",
    theme_color: "#061545",
    icons: [
      { src: "/brand/logo-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/logo-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/logo-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
