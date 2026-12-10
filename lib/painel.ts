import { sql } from "drizzle-orm";
import { situacao, total as totalItens, type Situacao } from "./dinheiro";
import type { ItemPedido, Status } from "@/db/schema";

// Consultas e utilidades do painel (servidor). Datas sempre no fuso de Brasília.
export const FUSO = "America/Sao_Paulo";

/** "2026-12-10" no fuso de Brasília. */
export const hojeBr = (d = new Date()) => d.toLocaleDateString("en-CA", { timeZone: FUSO });

/** Início do mês (Brasília) como Date. */
export function inicioDoMes(d = new Date(), deslocar = 0) {
  const [a, m] = hojeBr(d).split("-").map(Number);
  const alvo = new Date(Date.UTC(a, m - 1 + deslocar, 1));
  return new Date(`${alvo.toISOString().slice(0, 7)}-01T00:00:00-03:00`);
}

export const dataBr = (d: Date | string | null | undefined) =>
  d ? new Date(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: FUSO }) : "";
export const dataHoraBr = (d: Date | string) =>
  new Date(d).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: FUSO });
/** "date" do Postgres ("2026-12-10") → "10/12/2026" sem mudar o dia por fuso. */
export const diaBr = (d: string | null | undefined) => (d ? d.split("-").reverse().join("/") : "");

export const diasDesde = (d: Date | string) => Math.max(0, Math.floor((Date.now() - new Date(d).getTime()) / 86_400_000));

/** Link de WhatsApp para um telefone brasileiro qualquer ("(41) 99999-0000" → 5541999990000). */
export function zapPara(telefone: string | null | undefined, msg: string) {
  let d = String(telefone ?? "").replace(/\D/g, "");
  if (!d) return null;
  if (d.length <= 11) d = "55" + d;
  return `https://wa.me/${d}?text=${encodeURIComponent(msg)}`;
}

export type PedidoValores = {
  itens: ItemPedido[];
  descontoCentavos: number;
  freteCentavos: number;
  valorCentavos: number | null;
  pagoCentavos: number;
};

/** Total recalculado dos itens (ou o valor gravado, quando os itens ainda não têm preço) e a situação. */
export function contas(p: PedidoValores): { total: number | null; pago: number; situacao: Situacao } {
  const t = totalItens(p.itens, p.descontoCentavos, p.freteCentavos) ?? p.valorCentavos;
  return { total: t, pago: p.pagoCentavos, situacao: situacao(t, p.pagoCentavos) };
}

/** Soma do que já entrou em cada pedido (subconsulta para os selects). */
export const pagoDoPedido = sql<number>`coalesce((select sum(pg.valor_centavos) from pagamento pg where pg.pedido_id = pedido.id), 0)::int`;

/** Pedido conta nos números só se o cliente não for de teste. */
export const pedidoReal = sql`not exists (select 1 from cliente ct where ct.id = pedido.cliente_id and ct.teste)`;

export const STATUS_ABERTOS: Status[] = ["orcamento", "aguardando_pagamento", "pago", "imprimindo", "pronto"];

/** Mensagens prontas de WhatsApp por status (o sócio revisa antes de mandar). */
export function mensagemStatus(status: Status, codigo: string, nome: string, extra: { falta?: string; link?: string | null; prazo?: string } = {}) {
  const oi = `Oi, ${nome.split(" ")[0] || "tudo bem"}!`;
  switch (status) {
    case "orcamento":
      return `${oi} Recebemos o seu pedido ${codigo} na 3D Ecoville. Já vamos te passar o valor e o prazo.`;
    case "aguardando_pagamento":
      return `${oi} O pedido ${codigo} está pronto para confirmar.${extra.falta ? ` Valor: ${extra.falta}.` : ""}${extra.link ? ` Pague por este link: ${extra.link}` : ""}`;
    case "pago":
      return `${oi} Pagamento do pedido ${codigo} confirmado. Obrigado!${extra.prazo ? ` Previsão: ${extra.prazo}.` : ""} Avisamos quando entrar na impressora.`;
    case "imprimindo":
      return `${oi} O pedido ${codigo} já está na impressora, camada por camada.`;
    case "pronto":
      return `${oi} O pedido ${codigo} ficou pronto! Vamos combinar a entrega?`;
    case "entregue":
      return `${oi} O pedido ${codigo} foi entregue. Obrigado por comprar com a 3D Ecoville! Se puder, mande uma foto da peça em uso.`;
    case "cancelado":
      return `${oi} O pedido ${codigo} foi cancelado. Se quiser, é só chamar para fazer outro.`;
  }
}
