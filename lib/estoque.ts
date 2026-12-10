import { and, asc, eq, sql } from "drizzle-orm";
import { estoqueItem, estoqueMov, pedido, type ItemPedido } from "@/db/schema";
import type { Db } from "./db";

// Estoque (servidor): todo movimento grava quem fez, o motivo e o pedido, e ajusta o saldo no mesmo lote.

export const MOTIVOS = {
  entrada: "Entrada",
  producao: "Produção",
  venda: "Venda (baixa do pedido)",
  estorno: "Estorno da baixa",
  uso: "Uso em pedido",
  ajuste: "Ajuste de contagem",
  perda: "Perda ou defeito",
} as const;
export type Motivo = keyof typeof MOTIVOS;

type Autor = { id: string; primeiroNome: string };

/** Lança um movimento e ajusta o saldo (as duas coisas juntas, no mesmo lote do Neon). */
export async function lancar(db: Db, itemId: number, delta: number, motivo: Motivo, autor: Autor, extra: { pedidoId?: number | null; obs?: string | null } = {}) {
  if (!delta) return;
  await db.batch([
    db.insert(estoqueMov).values({ itemId, delta, motivo, pedidoId: extra.pedidoId ?? null, obs: extra.obs ?? null, autorId: autor.id, autorNome: autor.primeiroNome }),
    db.update(estoqueItem).set({ saldo: sql`${estoqueItem.saldo} + ${delta}`, atualizadoEm: new Date() }).where(eq(estoqueItem.id, itemId)),
  ]);
}

/** Peça pronta do item do pedido: mesmo produto e mesma cor; sem cor cadastrada, a variante vazia. */
async function pecaDoItem(db: Db, item: ItemPedido) {
  const linhas = await db
    .select()
    .from(estoqueItem)
    .where(and(eq(estoqueItem.tipo, "peca"), eq(estoqueItem.produtoId, item.peca), eq(estoqueItem.ativo, true)))
    .orderBy(asc(estoqueItem.id));
  const cor = (item.cor ?? "").trim().toLowerCase();
  return linhas.find((l) => (l.variante ?? "").trim().toLowerCase() === cor) ?? (cor ? null : linhas.find((l) => !l.variante) ?? null);
}

/** Saldo das peças prontas por produto e cor (para o editor de pedido sugerir "sai do estoque"). */
export async function saldosDePecas(db: Db) {
  const linhas = await db
    .select({ produtoId: estoqueItem.produtoId, variante: estoqueItem.variante, saldo: estoqueItem.saldo })
    .from(estoqueItem)
    .where(and(eq(estoqueItem.tipo, "peca"), eq(estoqueItem.ativo, true)));
  const m: Record<string, Record<string, number>> = {};
  for (const l of linhas) {
    if (!l.produtoId) continue;
    (m[l.produtoId] ??= {})[(l.variante ?? "").trim().toLowerCase()] = l.saldo;
  }
  return m;
}

/**
 * Baixa das peças prontas marcadas "sai do estoque" (quando o pedido vira Entregue).
 * Devolve o que saiu e o que não tinha cadastro no estoque.
 */
export async function darBaixa(db: Db, p: { id: number; codigo: string; itens: ItemPedido[] }, autor: Autor) {
  const saiu: string[] = [];
  const semCadastro: string[] = [];
  for (const item of p.itens) {
    if (!item.estoque || item.peca === "sob-medida") continue;
    const e = await pecaDoItem(db, item);
    if (!e) {
      semCadastro.push(item.titulo + (item.cor ? ` (${item.cor})` : ""));
      continue;
    }
    await lancar(db, e.id, -item.qtd, "venda", autor, { pedidoId: p.id, obs: p.codigo });
    saiu.push(`${item.qtd}× ${e.nome}${e.variante ? ` ${e.variante}` : ""}`);
  }
  await db.update(pedido).set({ baixaFeita: true }).where(eq(pedido.id, p.id));
  return { saiu, semCadastro };
}

/** Desfaz a baixa do pedido: devolve ao estoque o que saiu por venda e ainda não foi estornado. */
export async function desfazerBaixa(db: Db, p: { id: number; codigo: string }, autor: Autor) {
  const movs = await db
    .select({ itemId: estoqueMov.itemId, total: sql<number>`sum(${estoqueMov.delta})::int` })
    .from(estoqueMov)
    .where(and(eq(estoqueMov.pedidoId, p.id), sql`${estoqueMov.motivo} in ('venda', 'estorno')`))
    .groupBy(estoqueMov.itemId);
  let voltou = 0;
  for (const m of movs) {
    if (m.total >= 0) continue;
    await lancar(db, m.itemId, -m.total, "estorno", autor, { pedidoId: p.id, obs: p.codigo });
    voltou += -m.total;
  }
  await db.update(pedido).set({ baixaFeita: false }).where(eq(pedido.id, p.id));
  return voltou;
}
