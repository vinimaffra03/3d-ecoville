// Regras de dinheiro do painel (puras, sem banco): valores em centavos, totais do pedido e situação do pagamento.
// Testes: node --test lib/*.test.ts

/** "1.234,56", "1234.5", "R$ 12" → centavos. Vazio → null. Inválido ou negativo → NaN. */
export function centavosDeTexto(v: string | null | undefined): number | null {
  const t = String(v ?? "").replace(/R\$|\s/g, "").trim();
  if (!t) return null;
  let n: number;
  if (t.includes(",")) n = Number(t.replace(/\./g, "").replace(",", "."));
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) n = Number(t.replace(/\./g, ""));
  else n = Number(t);
  if (!Number.isFinite(n) || n < 0) return NaN;
  return Math.round(n * 100);
}

/** 123456 → "R$ 1.234,56" */
export const reais = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** 123456 → "1234,56" (para preencher campo de formulário) */
export const campoReais = (c: number | null | undefined) => (c == null ? "" : (c / 100).toFixed(2).replace(".", ","));

export type ItemValor = { qtd: number; precoCentavos?: number | null };

/** Soma dos itens. null se algum item ainda não tem preço (orçamento). */
export function subtotal(itens: ItemValor[]): number | null {
  let s = 0;
  for (const i of itens) {
    if (i.precoCentavos == null) return null;
    s += i.precoCentavos * i.qtd;
  }
  return s;
}

/** Total = itens − desconto + frete (nunca negativo). null enquanto houver item sem preço. */
export function total(itens: ItemValor[], descontoCentavos = 0, freteCentavos = 0): number | null {
  const s = subtotal(itens);
  if (s == null) return null;
  return Math.max(0, s - Math.min(descontoCentavos, s) + freteCentavos);
}

export type Situacao = "sem_valor" | "a_receber" | "parcial" | "pago";

/** Situação do pagamento: compara o total com o que já entrou. */
export function situacao(totalCentavos: number | null, pagoCentavos: number): Situacao {
  if (totalCentavos == null) return "sem_valor";
  if (pagoCentavos <= 0) return totalCentavos === 0 ? "pago" : "a_receber";
  return pagoCentavos >= totalCentavos ? "pago" : "parcial";
}

export const NOME_SITUACAO: Record<Situacao, string> = {
  sem_valor: "Sem valor",
  a_receber: "A receber",
  parcial: "Pago em parte",
  pago: "Pago",
};

/** Quanto falta pagar (nunca negativo). */
export const falta = (totalCentavos: number | null, pagoCentavos: number) =>
  totalCentavos == null ? null : Math.max(0, totalCentavos - pagoCentavos);

/** Custo do filamento: gramas × preço do quilo. */
export const custoFilamento = (gramas: number, precoKgCentavos: number) => Math.round((gramas * precoKgCentavos) / 1000);

/** Valor parado no estoque: peças e insumos por unidade; filamento pelo quilo. */
export function valorEstoque(itens: { unidade: "un" | "g"; saldo: number; custoCentavos: number | null }[]) {
  return itens.reduce((s, i) => {
    if (i.custoCentavos == null || i.saldo <= 0) return s;
    return s + (i.unidade === "g" ? custoFilamento(i.saldo, i.custoCentavos) : i.saldo * i.custoCentavos);
  }, 0);
}
