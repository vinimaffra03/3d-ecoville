import type { Metadata, Viewport } from "next";
import { DM_Mono, Gabarito, Instrument_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { BarraImpressao } from "@/components/BarraImpressao";
import { Faiscas } from "@/components/Faiscas";
import { Suporte } from "@/components/Suporte";
import { Topo } from "@/components/Topo";
import "./globals.css";

const titulo = Gabarito({ subsets: ["latin"], weight: ["500", "700", "800", "900"], variable: "--f-titulo", display: "swap" });
const texto = Instrument_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--f-texto", display: "swap" });
const mono = DM_Mono({ subsets: ["latin"], weight: ["500"], variable: "--f-mono", display: "swap" });

export const metadata: Metadata = {
  title: "3D Ecoville · peças impressas em 3D, sob medida",
  description: "Porta-lata que parece cartucho, chaveiro com o seu logo, porta-medalhas e peça de carro. Você conta o que precisa e a gente imprime em 3D.",
  icons: { icon: "/img/logo.png" },
};
export const viewport: Viewport = { themeColor: "#1E3F26" };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={`${titulo.variable} ${texto.variable} ${mono.variable}`}>
      <body>
        <BarraImpressao />
        <div className="pag">
          <Topo />
          {children}
          <footer className="rodape">
            <span>3D Ecoville · peças impressas em 3D, sob medida</span>
            <span>Feito camada por camada</span>
          </footer>
        </div>
        <Suporte />
        <Faiscas />
      </body>
    </html>
  );
}
