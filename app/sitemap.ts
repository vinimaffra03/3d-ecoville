import type { MetadataRoute } from "next";
import { SITE_URL } from "@/data/site";
import { loja } from "@/lib/loja";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const hoje = new Date();
  const { pecas } = await loja();
  const abs = (src: string) => (src.startsWith("http") ? src : `${SITE_URL}${src}`);
  return [
    { url: SITE_URL, lastModified: hoje, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/impressao-3d-curitiba`, lastModified: hoje, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/produtos`, lastModified: hoje, changeFrequency: "weekly", priority: 0.9 },
    ...pecas.map((p) => ({ url: `${SITE_URL}/produtos/${p.id}`, lastModified: hoje, changeFrequency: "weekly" as const, priority: 0.8, images: [abs(p.foto)] })),
  ];
}
