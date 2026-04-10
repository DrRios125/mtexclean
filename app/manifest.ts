import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "M-Tex Field Proposal App",
    short_name: "M-Tex Field",
    description:
      "Local-first proposal prep workspace for M-Tex Cleaning field teams.",
    start_url: "/dashboard",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F9F6EF",
    theme_color: "#0F5C5B",
    icons: [
      {
        src: "/branding/mtx-mark.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
