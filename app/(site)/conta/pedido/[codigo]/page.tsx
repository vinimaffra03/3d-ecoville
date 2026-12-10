import { and, asc, desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { cobranca, pagamento, pedidoEvento } from "@/db/schema";
import { sessao } from "@/lib/auth";
import { db } from "@/lib/db";
import { falta as faltaPagar, reais, subtotal, total as totalItens } from "@/lib/dinheiro";
import { linkZapDe, loja } from "@/lib/loja";
import { pedidoDaConta } from "@/lib/meu-pedido";
import { NOMES_ENTREGA, NOMES_FORMA } from "@/lib/nomes";
import { dataBr, dataHoraBr, diaBr } from "@/lib/painel";
import { NOME_STATUS } from "@/lib/pedidos";
import type { Status } from "@/db/schema";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ codigo: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  return { title: `Pedido ${(await params).codigo}`, robots: { index: false, follow: false } };
}

const ETAPAS: Status[] = ["orcamento", "aguardando_pagamento", "pago", "imprimindo", "pronto", "entregue"];

export default async function MeuPedido({ params }: P) {
  const { codigo } = await params;
  const s = await sessao();
  if (!s) redirect(`/entrar?volta=/conta/pedido/${codigo}`);
  if (!db) notFound();
  const p = await pedidoDaConta(db, codigo, s.user.id);
  if (!p) notFound();
  const [eventos, pagamentos, links, l] = await Promise.all([
    db.select().from(pedidoEvento).where(and(eq(pedidoEvento.pedidoId, p.id), eq(pedidoEvento.publico, true))).orderBy(desc(pedidoEvento.criadoEm)),
    db.select().from(pagamento).where(eq(pagamento.pedidoId, p.id)).orderBy(asc(pagamento.pagoEm)),
    db.select().from(cobranca).where(and(eq(cobranca.pedidoId, p.id), eq(cobranca.pago, false))).orderBy(desc(cobranca.criadoEm)).limit(1),
    loja(),
  ]);
  const sub = subtotal(p.itens);
  const total = totalItens(p.itens, p.descontoCentavos, p.freteCentavos) ?? p.valorCentavos;
  const pago = pagamentos.reduce((x, pg) => x + pg.valorCentavos, 0);
  const falta = faltaPagar(total, pago);
  const etapa = ETAPAS.indexOf(p.status);
  const link = links[0]?.url ?? null;
  const zap = linkZapDe(l.contato.whatsapp, `Oi! Quero falar sobre o pedido ${p.codigo}.`);

  return (
    <main className="minha-conta meu-pedido">
      <Link className="voltar-conta" href="/conta">← Meus pedidos</Link>
      <header className="conta-topo">
        <div>
          <p className="mono">Pedido feito em {dataBr(p.criadoEm)}</p>
          <h1 className="tit mono">{p.codigo}</h1>
          <p><span className={`status st-${p.status}`}>{NOME_STATUS[p.status]}</span></p>
        </div>
      </header>

      {p.status !== "cancelado" ? (
        <ol className="etapas" aria-label="Andamento do pedido">
          {ETAPAS.map((e, i) => <li key={e} className={i < etapa ? "feita" : i === etapa ? "agora" : ""} aria-current={i === etapa ? "step" : undefined}>{NOME_STATUS[e]}</li>)}
        </ol>
      ) : null}

      <div className="mp-grade">
        <section className="mp-caixa">
          <h2>Itens</h2>
          <ul className="mp-itens">
            {p.itens.map((i, n) => (
              <li key={n}><span>{i.qtd}× {i.titulo}{i.cor ? ` · ${i.cor}` : ""}</span><b>{i.precoCentavos != null ? reais(i.precoCentavos * i.qtd) : "a definir"}</b></li>
            ))}
          </ul>
          <dl className="mp-contas">
            {sub != null ? <><dt>Itens</dt><dd>{reais(sub)}</dd></> : null}
            {p.descontoCentavos ? <><dt>Desconto{p.cupom ? ` (${p.cupom})` : ""}</dt><dd>−{reais(p.descontoCentavos)}</dd></> : null}
            {p.freteCentavos ? <><dt>Frete</dt><dd>{reais(p.freteCentavos)}</dd></> : null}
            <dt className="forte">Total</dt><dd className="forte">{total != null ? reais(total) : "a combinar no WhatsApp"}</dd>
            {pago ? <><dt>Pago</dt><dd>{reais(pago)}</dd></> : null}
            {falta ? <><dt className="falta">Falta pagar</dt><dd className="falta">{reais(falta)}</dd></> : null}
          </dl>
          {falta && link ? <a className="botao" href={link} target="_blank" rel="noopener">Pagar {reais(falta)} (cartão ou Pix)</a> : null}
          {falta && !link ? <p className="mp-nota">O link de pagamento chega pelo WhatsApp.</p> : null}
          <p className="mp-nota">Entrega: {NOMES_ENTREGA[p.entrega].toLowerCase()}{p.prazo ? ` · previsão ${diaBr(p.prazo)}` : ""}</p>
          {p.obsCliente ? <p className="mp-recado">{p.obsCliente}</p> : null}
          <div className="mp-acoes">
            <a href={`/recibo/${p.codigo}`} target="_blank" rel="noopener">Recibo</a>
            <a href={zap} target="_blank" rel="noopener">Falar sobre este pedido</a>
          </div>
        </section>
        <section className="mp-caixa">
          <h2>Andamento</h2>
          {eventos.length ? (
            <ol className="mp-tempo">
              {eventos.map((e) => <li key={e.id}>{e.texto}<span>{dataHoraBr(e.criadoEm)}</span></li>)}
            </ol>
          ) : <p className="mp-nota">As novidades do pedido aparecem aqui.</p>}
          {pagamentos.length ? (
            <>
              <h2 style={{ marginTop: 18 }}>Pagamentos</h2>
              <ul className="mp-itens">
                {pagamentos.map((pg) => <li key={pg.id}><span>{dataBr(pg.pagoEm)} · {NOMES_FORMA[pg.forma]}</span><b>{reais(pg.valorCentavos)}</b></li>)}
              </ul>
            </>
          ) : null}
        </section>
      </div>
    </main>
  );
}
