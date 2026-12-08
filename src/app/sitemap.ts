import { MetadataRoute } from "next";
import { SHOW_CATALOGUE, SHOW_PRICING_LINKS } from "@/config/navigation";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://danishsyazwan.vercel.app";

  return [
    {
      url: `${baseUrl}`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/contact`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    ...(SHOW_PRICING_LINKS
      ? [{ url: `${baseUrl}/pricing`, lastModified: new Date(), changeFrequency: "monthly" as const, priority: 0.9 }]
      : []),
    ...(SHOW_CATALOGUE
      ? [{ url: `${baseUrl}/catalogue`, lastModified: new Date(), changeFrequency: "monthly" as const, priority: 0.9 }]
      : []),
  ];
}
