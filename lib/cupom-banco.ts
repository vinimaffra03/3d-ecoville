import { and, eq, ne, sql } from "drizzle-orm";
import { cupom, pedido } from "@/db/schema";
import { aplicarCupom, normalizaCodigo, type ItemCupom, type ResultadoCupom } from "./cupom";
import type { Db } from "./db";

/**
 * Confere o cupom no banco (validade, limites de uso, produtos) e calcula o desconto.
 * Usos = pedidos com o código, menos os cancelados e o próprio pedido (quando é edição).
 */
export async function conferirCupom(
  db: Db, codigo: string, itens: ItemCupom[], clienteId: number | null, semPedidoId?: number, { manter = false } = {},
): Promise<ResultadoCupom & { codigo: string }> {
  const cod = normalizaCodigo(codigo);
  let [c] = await db.select().from(cupom).where(eq(cupom.codigo, cod)).limit(1);
  // pedido que já usava este cupom: editar não perde o desconto se o cupom venceu ou lotou depois
  if (c && manter) c = { ...c, ativo: true, inicio: null, fim: null, limiteTotal: null, limiteCliente: null };
  const base = and(eq(pedido.cupom, cod), ne(pedido.status, "cancelado"), semPedidoId ? ne(pedido.id, semPedidoId) : undefined);
  const [usos] = await db
    .select({
      total: sql<number>`count(*)::int`,
      cliente: sql<number>`count(*) filter (where ${pedido.clienteId} = ${clienteId ?? -1})::int`,
    })
    .from(pedido)
    .where(base);
  const r = aplicarCupom(c ?? null, itens, { total: usos?.total ?? 0, cliente: usos?.cliente ?? 0 });
  return { ...r, codigo: cod };
}
