import { asc, eq } from "drizzle-orm";
import { cliente, pagamento, pedido } from "@/db/schema";
import type { Db } from "./db";
import { loja } from "./loja";

/** Tudo o que o recibo precisa: pedido, cliente, pagamentos e o contato da loja. */
export async function dadosDoRecibo(db: Db, codigo: string) {
  const [p] = await db.select().from(pedido).where(eq(pedido.codigo, codigo)).limit(1);
  if (!p) return null;
  const [cli, pagamentos, l] = await Promise.all([
    p.clienteId ? db.select().from(cliente).where(eq(cliente.id, p.clienteId)).limit(1).then((r) => r[0] ?? null) : Promise.resolve(null),
    db.select().from(pagamento).where(eq(pagamento.pedidoId, p.id)).orderBy(asc(pagamento.pagoEm)),
    loja(),
  ]);
  return { pedido: p, cliente: cli, pagamentos, contato: l.contato };
}
export type DadosRecibo = NonNullable<Awaited<ReturnType<typeof dadosDoRecibo>>>;
