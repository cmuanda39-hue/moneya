import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "MONEYA — Votre argent, votre sécurité",
    short_name: "MONEYA",
    description: "Gérez vos revenus, dépenses et économies.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#F5F7F5",
    theme_color: "#0B3D2E",
    lang: "fr",
    icons: [
      {
        src: "/moneya-logo.webp",
        sizes: "any",
        type: "image/webp",
        purpose: "any"
      }
    ]
  };
}
