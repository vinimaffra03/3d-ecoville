import type { MetadataRoute } from "next";
import { PECAS } from "@/data/pecas";
import { SITE_URL } from "@/data/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const hoje = new Date();
  return [
    { url: SITE_URL, lastModified: hoje, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/impressao-3d-curitiba`, lastModified: hoje, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/produtos`, lastModified: hoje, changeFrequency: "weekly", priority: 0.9 },
    ...PECAS.map((p) => ({ url: `${SITE_URL}/produtos/${p.id}`, lastModified: hoje, changeFrequency: "weekly" as const, priority: 0.8, images: [`${SITE_URL}${p.foto}`] })),
  ];
}
