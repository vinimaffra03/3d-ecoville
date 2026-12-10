import { and, eq, or, sql } from "drizzle-orm";
import { pedido } from "@/db/schema";
import type { Db } from "./db";

/** O pedido é desta conta? (feito por ela, ou lançado pelo painel na ficha ligada a ela) */
export async function pedidoDaConta(db: Db, codigo: string, userId: string) {
  const [p] = await db
    .select()
    .from(pedido)
    .where(and(eq(pedido.codigo, codigo), or(eq(pedido.userId, userId), sql`${pedido.clienteId} in (select id from cliente where user_id = ${userId})`)))
    .limit(1);
  return p ?? null;
}
