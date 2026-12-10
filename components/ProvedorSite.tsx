"use client";
import { createContext, useContext, type ReactNode } from "react";
import { CONTATO } from "@/data/contato";
import { DUVIDAS, type Duvida } from "@/data/duvidas";
import { OCASIOES, PECAS, type Peca } from "@/data/pecas";
import type { Categoria, Contato, Faixa, Vendas } from "@/lib/loja";

/**
 * Dados do site para os componentes do navegador (chat, topo, compra, conta): vêm do banco pelo layout.
 * Fora do provedor (ex.: painel), valem os arquivos de data/.
 */
export type DadosSite = { contato: Contato; vendas: Vendas; faixa: Faixa | null; duvidas: Duvida[]; pecas: Peca[]; categorias: Categoria[] };

const PADRAO: DadosSite = {
  contato: { ...CONTATO, horario: "" },
  vendas: { parcelasMax: 12, semJuros: false, freteGratis: true, freteRegra: "Curitiba e região", prazo: "2 a 5 dias úteis", loteMin: 10, pix: "", infinitepay: "" },
  faixa: null,
  duvidas: DUVIDAS,
  pecas: PECAS,
  categorias: OCASIOES,
};

const Ctx = createContext<DadosSite>(PADRAO);

export function ProvedorSite({ dados, children }: { dados: DadosSite; children: ReactNode }) {
  return <Ctx.Provider value={dados}>{children}</Ctx.Provider>;
}

export function useSite() {
  const d = useContext(Ctx);
  const zap = (msg: string) => `https://wa.me/${d.contato.whatsapp}?text=${encodeURIComponent(msg)}`;
  return { ...d, zap };
}
