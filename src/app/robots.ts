import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "") ||
    "https://payondrop.com";

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/how-it-works", "/login", "/legal", "/terms", "/privacy"],
        disallow: [
          "/admin",
          "/dashboard",
          "/api/",
          "/auth/",
          "/p/",
          "/verify/",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
