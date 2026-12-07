import type { Metadata, Viewport } from "next";
import { DM_Mono, Gabarito, Instrument_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { BarraImpressao } from "@/components/BarraImpressao";
import { EMPRESA, JsonLd, SITE } from "@/components/JsonLd";
import { GOOGLE_VERIFICACAO, SITE_URL } from "@/data/site";
import { Faiscas } from "@/components/Faiscas";
import { Rodape } from "@/components/Rodape";
import { Suporte } from "@/components/Suporte";
import { Topo } from "@/components/Topo";
import "./globals.css";

const titulo = Gabarito({ subsets: ["latin"], weight: ["500", "700", "800", "900"], variable: "--f-titulo", display: "swap" });
const texto = Instrument_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--f-texto", display: "swap" });
const mono = DM_Mono({ subsets: ["latin"], weight: ["500"], variable: "--f-mono", display: "swap" });

const DESCRICAO = "Impressão 3D em Curitiba, no Ecoville: peças sob medida, brindes com o seu logo, chaveiros, porta-latas, porta-medalhas e peças de carro. Peça pelo WhatsApp e pague em até 12x.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Impressão 3D em Curitiba | 3D Ecoville", template: "%s | 3D Ecoville" },
  description: DESCRICAO,
  applicationName: "3D Ecoville",
  alternates: { canonical: "/" },
  openGraph: { type: "website", locale: "pt_BR", siteName: "3D Ecoville", title: "Impressão 3D em Curitiba | 3D Ecoville", description: DESCRICAO, url: "/" },
  twitter: { card: "summary_large_image", title: "Impressão 3D em Curitiba | 3D Ecoville", description: DESCRICAO },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  ...(GOOGLE_VERIFICACAO ? { verification: { google: GOOGLE_VERIFICACAO } } : {}),
  other: { "geo.region": "BR-PR", "geo.placename": "Curitiba" },
};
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
      <head><script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} /><JsonLd dados={[EMPRESA, SITE]} /></head>
      <body>
        <BarraImpressao />
        <div className="pag">
          <Topo />
          {children}
          <Rodape />
        </div>
        <Suporte />
        <Faiscas />
      </body>
    </html>
  );
}
