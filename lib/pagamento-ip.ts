import { and, eq, sql } from "drizzle-orm";
import { cobranca, pagamento, pedido, pedidoEvento, registro } from "@/db/schema";
import type { Db } from "./db";
import { reais } from "./dinheiro";
import { conferir, formaDoMetodo, handleValido, lerNsu, type Aviso } from "./infinitepay";
import { loja } from "./loja";
import { NOME_STATUS } from "./pedidos";

export type Resposta = { estado: "pago" | "ja_registrado" | "nao_pago" | "valor_abaixo" | "desconhecido" | "erro"; codigo?: string; valorCentavos?: number };

/**
 * Aviso ou volta do checkout: confere na InfinitePay e, se pago, registra o pagamento uma vez só (NSU único),
 * marca a cobrança como paga e confirma o pedido que estava em orçamento ou aguardando pagamento.
 */
export async function receberPagamento(db: Db, a: Aviso, f?: typeof fetch): Promise<Resposta> {
  const ref = lerNsu(a.order_nsu);
  if (!ref) return { estado: "desconhecido" };
  const [c] = await db.select().from(cobranca).where(eq(cobranca.nsu, a.order_nsu)).limit(1);
  const [p] = await db.select().from(pedido).where(eq(pedido.codigo, ref.codigo)).limit(1);
  if (!c || !p || c.pedidoId !== p.id) return { estado: "desconhecido" };
  const [ja] = await db.select({ id: pagamento.id }).from(pagamento).where(eq(pagamento.nsu, a.transaction_nsu)).limit(1);
  if (ja) return { estado: "ja_registrado", codigo: p.codigo };
  const handle = handleValido((await loja()).vendas.infinitepay);
  if (!handle) return { estado: "erro", codigo: p.codigo };
  let ok;
  try {
    ok = await conferir(handle, a, f);
  } catch {
    return { estado: "erro", codigo: p.codigo };
  }
  if (!ok.paid) return { estado: "nao_pago", codigo: p.codigo };
  // Qualquer um cria link na InfinitePay com a InfiniteTag da loja: o valor conferido (nunca o do aviso) tem de cobrir a cobrança.
  // amount é o preço do link; paid_amount pode ser maior (juros do parcelamento pagos pelo cliente).
  const conferido = ok.amount ?? ok.paid_amount;
  if (conferido == null || conferido + 1 < c.valorCentavos) {
    const detalhe = `${conferido == null ? "valor não informado" : reais(conferido)} para uma cobrança de ${reais(c.valorCentavos)} · NSU ${a.transaction_nsu}`;
    const [visto] = await db.select({ id: registro.id }).from(registro).where(and(eq(registro.alvo, p.codigo), eq(registro.detalhe, detalhe))).limit(1);
    if (!visto)
      await db.batch([
        db.insert(registro).values({ autorNome: "InfinitePay", acao: "PAGAMENTO ABAIXO DA COBRANÇA, não entrou no pedido", alvo: p.codigo, detalhe }),
        db.insert(pedidoEvento).values({ pedidoId: p.id, tipo: "nota", texto: `Pagamento abaixo da cobrança: ${detalhe}. Não entrou sozinho; confira na InfinitePay antes de lançar à mão.`, publico: false, autorNome: "InfinitePay" }),
      ]);
    return { estado: "valor_abaixo", codigo: p.codigo };
  }
  // o valor que entra é o da cobrança (o paid_amount pode trazer os juros do parcelamento, que ficam com a maquininha)
  const valor = c.valorCentavos;
  const pago = ok.paid_amount ?? a.paid_amount;
  const forma = formaDoMetodo(ok.capture_method ?? a.capture_method);
  const parcelas = Math.min(Math.max(Math.round(ok.installments ?? a.installments ?? 1), 1), 24);
  const inseridos = await db
    .insert(pagamento)
    .values({
      pedidoId: p.id, valorCentavos: valor, taxaCentavos: 0, forma, parcelas, nsu: a.transaction_nsu, reciboUrl: a.receipt_url ?? null,
      obs: `InfinitePay · link ${ref.n}${pago && pago !== valor ? ` · cliente pagou ${reais(pago)}` : ""}`, autorNome: "InfinitePay",
    })
    .onConflictDoNothing({ target: pagamento.nsu })
    .returning({ id: pagamento.id });
  if (!inseridos.length) return { estado: "ja_registrado", codigo: p.codigo };
  const confirma = p.status === "orcamento" || p.status === "aguardando_pagamento";
  await db.batch([
    db.update(cobranca).set({ pago: true }).where(eq(cobranca.id, c.id)),
    db.insert(pedidoEvento).values({ pedidoId: p.id, tipo: "pagamento", texto: `Pagamento de ${reais(valor)} recebido pela InfinitePay (${forma === "pix" ? "Pix" : forma === "cartao" ? `cartão${parcelas > 1 ? `, ${parcelas}x` : ""}` : "link"}).`, publico: true, autorNome: "InfinitePay" }),
    ...(confirma
      ? [
          db.update(pedido).set({ status: "pago", confirmadoEm: new Date(), atualizadoEm: new Date(), atualizadoPor: "InfinitePay" }).where(and(eq(pedido.id, p.id), sql`${pedido.status} in ('orcamento','aguardando_pagamento')`)),
          db.insert(pedidoEvento).values({ pedidoId: p.id, tipo: "status", texto: `${NOME_STATUS[p.status]} → ${NOME_STATUS.pago}`, publico: true, autorNome: "InfinitePay" }),
        ]
      : []),
    db.insert(registro).values({ autorNome: "InfinitePay", acao: "recebeu pagamento do pedido", alvo: p.codigo, detalhe: reais(valor) }),
  ]);
  return { estado: "pago", codigo: p.codigo, valorCentavos: valor };
}
