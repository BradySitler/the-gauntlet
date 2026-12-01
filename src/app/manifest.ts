import type { MetadataRoute } from "next";

// iPhones only allow push for sites added to the home screen, which needs this manifest.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Finding Glinda",
    short_name: "Glinda",
    start_url: "/",
    display: "standalone",
    background_color: "#0c080b",
    theme_color: "#0c080b",
    icons: [{ src: "/favicon.ico", sizes: "any", type: "image/x-icon" }],
  };
}
