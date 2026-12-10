import type { ReactNode } from "react";
import { BarraImpressao } from "@/components/BarraImpressao";
import { Faiscas } from "@/components/Faiscas";
import { FaixaAviso } from "@/components/FaixaAviso";
import { empresa, JsonLd, SITE } from "@/components/JsonLd";
import { ProvedorSite } from "@/components/ProvedorSite";
import { Rodape } from "@/components/Rodape";
import { Suporte } from "@/components/Suporte";
import { Topo } from "@/components/Topo";
import { faixaNoAr, loja } from "@/lib/loja";

// Moldura das páginas públicas: topo, rodapé, chat e os dados do site (do banco, com cache).
export default async function LayoutSite({ children }: { children: ReactNode }) {
  const l = await loja();
  const faixa = faixaNoAr(l.faixa);
  return (
    <ProvedorSite dados={{ contato: l.contato, vendas: l.vendas, faixa, duvidas: l.duvidas, pecas: l.pecas, categorias: l.categorias }}>
      <JsonLd dados={[empresa(l.contato), SITE]} />
      <BarraImpressao />
      {faixa ? <FaixaAviso texto={faixa.texto} link={faixa.link} /> : null}
      <div className="pag">
        <Topo />
        {children}
        <Rodape contato={l.contato} />
      </div>
      <Suporte />
      <Faiscas />
    </ProvedorSite>
  );
}
