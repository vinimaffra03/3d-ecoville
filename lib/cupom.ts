// Regras do cupom (puras, sem banco). O servidor confere tudo de novo antes de gravar o pedido.

export type Cupom = {
  codigo: string;
  tipo: "percentual" | "valor";
  /** percentual: 1 a 100; valor: centavos */
  valor: number;
  minimoCentavos: number | null;
  inicio: Date | string | null;
  fim: Date | string | null;
  limiteTotal: number | null;
  limiteCliente: number | null;
  /** vazio = vale para todos os produtos */
  produtos: string[];
  ativo: boolean;
};

export type ItemCupom = { peca: string; qtd: number; precoCentavos?: number | null };

export type ResultadoCupom = { ok: true; descontoCentavos: number; msg: string } | { ok: false; msg: string };

export const normalizaCodigo = (c: string) => c.trim().toUpperCase().replace(/\s+/g, "");

/** Valida o cupom e calcula o desconto. `usos`: total já usado; `usosCliente`: pelo mesmo cliente. */
export function aplicarCupom(
  c: Cupom | null | undefined,
  itens: ItemCupom[],
  usos: { total: number; cliente: number },
  agora = new Date(),
): ResultadoCupom {
  if (!c || !c.ativo) return { ok: false, msg: "Cupom não encontrado." };
  if (c.inicio && new Date(c.inicio) > agora) return { ok: false, msg: "Este cupom ainda não começou." };
  if (c.fim && new Date(c.fim) <= agora) return { ok: false, msg: "Este cupom venceu." };
  if (c.limiteTotal != null && usos.total >= c.limiteTotal) return { ok: false, msg: "Este cupom já foi usado o máximo de vezes." };
  if (c.limiteCliente != null && usos.cliente >= c.limiteCliente) return { ok: false, msg: "Você já usou este cupom." };
  if (itens.some((i) => i.precoCentavos == null)) return { ok: false, msg: "O cupom entra quando o pedido tiver preço: confirmamos no WhatsApp." };
  const valem = c.produtos.length ? itens.filter((i) => c.produtos.includes(i.peca)) : itens;
  if (!valem.length) return { ok: false, msg: "Este cupom não vale para estes produtos." };
  const base = valem.reduce((s, i) => s + (i.precoCentavos ?? 0) * i.qtd, 0);
  const totalItens = itens.reduce((s, i) => s + (i.precoCentavos ?? 0) * i.qtd, 0);
  if (c.minimoCentavos != null && totalItens < c.minimoCentavos) {
    return { ok: false, msg: `Este cupom vale para pedidos a partir de ${(c.minimoCentavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}.` };
  }
  const bruto = c.tipo === "percentual" ? Math.round((base * Math.min(Math.max(c.valor, 0), 100)) / 100) : c.valor;
  const descontoCentavos = Math.min(Math.max(bruto, 0), base);
  if (descontoCentavos <= 0) return { ok: false, msg: "Este cupom não dá desconto neste pedido." };
  const txt = c.tipo === "percentual" ? `${c.valor}% de desconto` : `${(c.valor / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} de desconto`;
  return { ok: true, descontoCentavos, msg: `Cupom ${c.codigo}: ${txt}.` };
}
