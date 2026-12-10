import type { Contato } from "@/lib/loja";
import { SITE_URL } from "@/data/site";

/** Dados estruturados (schema.org) para o Google. Só fatos: sem nota, avaliação ou preço inventados. */
export function JsonLd({ dados }: { dados: object | object[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dados).replace(/</g, "\\u003c") }} />;
}

export const empresa = (CONTATO: Pick<Contato, "telefoneIntl" | "cep" | "instagram">) => ({
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  "@id": `${SITE_URL}/#empresa`,
  name: "3D Ecoville",
  alternateName: ["Ecoville 3D", "3D Ecoville Curitiba", "3D Ecoville Impressão 3D"],
  description: "Impressão 3D em Curitiba: peças sob medida, brindes com logo, chaveiros, porta-latas, porta-medalhas e peças de carro. Fábrica no Ecoville (Mossunguê).",
  url: SITE_URL,
  logo: `${SITE_URL}/img/logo.png`,
  image: `${SITE_URL}/opengraph-image`,
  telephone: CONTATO.telefoneIntl,
  address: {
    "@type": "PostalAddress",
    addressLocality: "Curitiba",
    addressRegion: "PR",
    postalCode: CONTATO.cep,
    addressCountry: "BR",
  },
  areaServed: [
    { "@type": "City", name: "Curitiba" },
    { "@type": "AdministrativeArea", name: "Região Metropolitana de Curitiba" },
  ],
  knowsAbout: ["Impressão 3D", "Peças sob medida", "Brindes personalizados", "Chaveiro personalizado"],
  sameAs: [CONTATO.instagram],
});

export const SITE = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SITE_URL}/#site`,
  name: "3D Ecoville",
  alternateName: "Ecoville 3D",
  url: SITE_URL,
  inLanguage: "pt-BR",
  publisher: { "@id": `${SITE_URL}/#empresa` },
};
