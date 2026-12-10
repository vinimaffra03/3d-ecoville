import { and, asc, eq, isNull, lte, or, gt, sql } from "drizzle-orm";
import { oferta, produto } from "@/db/schema";
import type { ProdutoCatalogo } from "@/components/painel/EditorPedido";
import type { Db } from "./db";
import { saldosDePecas } from "./estoque";

/** Oferta no ar agora (ativa, começou e não terminou). */
export const ofertaNoAr = () =>
  and(eq(oferta.ativo, true), lte(oferta.inicio, sql`now()`), or(isNull(oferta.fim), gt(oferta.fim, sql`now()`)));

/** Catálogo para o editor de pedido: preço da vitrine (com oferta no ar), lote, cores e saldo pronto. */
export async function catalogoDoEditor(db: Db): Promise<ProdutoCatalogo[]> {
  const [prods, ofertas, saldos] = await Promise.all([
    db.select({ id: produto.id, nome: produto.nome, preco: produto.precoCentavos, lote: produto.loteCentavos, loteMin: produto.loteMin, peso: produto.pesoGramas, cores: produto.cores }).from(produto).orderBy(asc(produto.ordem), asc(produto.nome)),
    db.select({ produtoId: oferta.produtoId, preco: sql<number>`min(${oferta.precoCentavos})::int` }).from(oferta).where(ofertaNoAr()).groupBy(oferta.produtoId),
    saldosDePecas(db),
  ]);
  const promo = new Map(ofertas.map((o) => [o.produtoId, o.preco]));
  return prods.map((p) => {
    const o = promo.get(p.id);
    const preco = p.preco == null ? null : o != null && o < p.preco ? o : p.preco;
    return { id: p.id, nome: p.nome, precoCentavos: preco, loteCentavos: p.lote, loteMin: p.loteMin, pesoGramas: p.peso, cores: p.cores.map((c) => c.nome), saldo: saldos[p.id] ?? {} };
  });
}
