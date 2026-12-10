import type { Metadata, Viewport } from "next";
import { DM_Mono, Gabarito, Instrument_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { SITE_URL } from "@/data/site";
import { loja } from "@/lib/loja";
import "./globals.css";

const titulo = Gabarito({ subsets: ["latin"], weight: ["500", "700", "800", "900"], variable: "--f-titulo", display: "swap" });
const texto = Instrument_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--f-texto", display: "swap" });
const mono = DM_Mono({ subsets: ["latin"], weight: ["500"], variable: "--f-mono", display: "swap" });

const DESCRICAO = "Impressão 3D em Curitiba, no Ecoville: peças sob medida, brindes com o seu logo, chaveiros, porta-latas, porta-medalhas e peças de carro. Peça pelo WhatsApp e pague em até 12x.";

const BASE: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Impressão 3D em Curitiba | 3D Ecoville", template: "%s | 3D Ecoville" },
  description: DESCRICAO,
  applicationName: "3D Ecoville",
  alternates: { canonical: "/" },
  openGraph: { type: "website", locale: "pt_BR", siteName: "3D Ecoville", title: "Impressão 3D em Curitiba | 3D Ecoville", description: DESCRICAO, url: "/" },
  twitter: { card: "summary_large_image", title: "Impressão 3D em Curitiba | 3D Ecoville", description: DESCRICAO },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  other: { "geo.region": "BR-PR", "geo.placename": "Curitiba" },
};
export async function generateMetadata(): Promise<Metadata> {
  const { googleVerificacao } = await loja();
  return googleVerificacao ? { ...BASE, verification: { google: googleVerificacao } } : BASE;
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#EDF1EF" },
    { media: "(prefers-color-scheme: dark)", color: "#1E2422" },
  ],
};

// Aplica o tema escolhido antes de pintar (sem piscar). Sem escolha, o CSS segue o sistema.
const SCRIPT_TEMA = `try{var t=localStorage.getItem("eco-tema");if(t==="dark"||t==="light")document.documentElement.dataset.theme=t}catch(e){}`;

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={`${titulo.variable} ${texto.variable} ${mono.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} /></head>
      <body>{children}</body>
    </html>
  );
}
