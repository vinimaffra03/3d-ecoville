import { and, asc, desc, eq, gte, inArray, isNotNull, lte, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { cliente, estoqueItem, pagamento, pedido, registro } from "@/db/schema";
import { exigirSocio } from "@/lib/admin";
import { reais } from "@/lib/dinheiro";
import { contas, dataHoraBr, diaBr, hojeBr, inicioDoMes, pagoDoPedido, pedidoReal, STATUS_ABERTOS } from "@/lib/painel";
import { NOME_STATUS } from "@/lib/pedidos";
import { NOME_SITUACAO } from "@/lib/dinheiro";

export const metadata: Metadata = { title: "Início" };

/** Saudação pela hora de Brasília. */
function periodo() {
  const h = Number(new Date().toLocaleString("en-US", { hour: "numeric", hour12: false, timeZone: "America/Sao_Paulo" }));
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

export default async function Inicio({ searchParams }: { searchParams: Promise<{ senha?: string }> }) {
  const { senha } = await searchParams;
  const eu = await exigirSocio();
  const { db } = eu;
  const hoje = hojeBr();
  const mes = inicioDoMes();

  const [abertos, porStatus, recebidoMes, baixos, retornos, atividade] = await Promise.all([
    db
      .select({ id: pedido.id, codigo: pedido.codigo, status: pedido.status, itens: pedido.itens, prazo: pedido.prazo, valorCentavos: pedido.valorCentavos, descontoCentavos: pedido.descontoCentavos, freteCentavos: pedido.freteCentavos, criadoEm: pedido.criadoEm, nome: cliente.nome, teste: cliente.teste, pago: pagoDoPedido })
      .from(pedido)
      .leftJoin(cliente, eq(cliente.id, pedido.clienteId))
      .where(inArray(pedido.status, STATUS_ABERTOS))
      .orderBy(asc(pedido.prazo), desc(pedido.criadoEm))
      .limit(200),
    db.select({ status: pedido.status, n: sql<number>`count(*)::int` }).from(pedido).where(pedidoReal).groupBy(pedido.status),
    db
      .select({ v: sql<number>`coalesce(sum(${pagamento.valorCentavos}), 0)::int`, n: sql<number>`count(*)::int` })
      .from(pagamento)
      .innerJoin(pedido, eq(pedido.id, pagamento.pedidoId))
      .where(and(gte(pagamento.pagoEm, mes), pedidoReal)),
    db.select().from(estoqueItem).where(and(eq(estoqueItem.ativo, true), sql`${estoqueItem.saldo} <= ${estoqueItem.minimo}`, sql`${estoqueItem.minimo} > 0`)).orderBy(asc(estoqueItem.nome)),
    db.select().from(cliente).where(and(isNotNull(cliente.proximoContato), lte(cliente.proximoContato, hoje))).orderBy(asc(cliente.proximoContato)).limit(20),
    db.select().from(registro).orderBy(desc(registro.criadoEm)).limit(12),
  ]);

  const reais_ = abertos.filter((p) => !p.teste);
  const comContas = reais_.map((p) => ({ ...p, ...contas({ itens: p.itens, descontoCentavos: p.descontoCentavos, freteCentavos: p.freteCentavos, valorCentavos: p.valorCentavos, pagoCentavos: p.pago }) }));
  const aReceber = comContas.reduce((s, p) => s + (p.total != null ? Math.max(0, p.total - p.pago) : 0), 0);
  const atrasados = comContas.filter((p) => p.prazo && p.prazo < hoje);
  const n = (s: string) => porStatus.find((x) => x.status === s)?.n ?? 0;

  return (
    <main>
      {senha === "ok" ? <p className="pn-aviso" role="status">Senha trocada. A partir de agora, entre com a senha nova.</p> : null}
      <section className="pn-ola">
        <div>
          <h1>Bem-vindo, <span>{eu.primeiroNome}</span></h1>
          <p>{periodo()}! {reais_.length ? `${reais_.length} ${reais_.length === 1 ? "pedido aberto" : "pedidos abertos"} na bancada.` : "Nenhum pedido aberto agora."}</p>
        </div>
        <Link className="pn-link-botao" href="/painel/pedidos/novo">+ Novo pedido</Link>
      </section>

      <div className="pn-nums">
        <Link className="pn-num" href="/painel/pedidos?status=orcamento"><span>Orçamentos</span><b>{n("orcamento")}</b><small>esperando valor</small></Link>
        <Link className="pn-num" href="/painel/pedidos?status=aguardando_pagamento"><span>Aguardando pagamento</span><b>{n("aguardando_pagamento")}</b></Link>
        <Link className="pn-num" href="/painel/pedidos?status=imprimindo"><span>Na impressora</span><b>{n("pago") + n("imprimindo")}</b><small>confirmados e imprimindo</small></Link>
        <Link className="pn-num" href="/painel/pedidos?status=pronto"><span>Prontos</span><b>{n("pronto")}</b><small>para entregar</small></Link>
        <Link className="pn-num" href="/painel/financeiro"><span>A receber</span><b>{reais(aReceber)}</b><small>dos pedidos abertos</small></Link>
        <Link className="pn-num" href="/painel/financeiro"><span>Recebido no mês</span><b>{reais(recebidoMes[0]?.v ?? 0)}</b><small>{recebidoMes[0]?.n ?? 0} pagamentos</small></Link>
        <Link className={baixos.length ? "pn-num alerta" : "pn-num"} href="/painel/estoque"><span>Estoque baixo</span><b>{baixos.length}</b><small>{baixos.length ? "itens no mínimo" : "tudo acima do mínimo"}</small></Link>
        <Link className={atrasados.length ? "pn-num alerta" : "pn-num"} href="/painel/pedidos"><span>Prazo vencido</span><b>{atrasados.length}</b><small>pedidos abertos</small></Link>
      </div>

      <div className="pn-grade-2">
        <section className="pn-cartao">
          <div className="pn-cartao-topo"><h2>Na bancada</h2><Link className="cinza" href="/painel/pedidos">Ver todos →</Link></div>
          {comContas.length ? (
            <ul className="pn-lista" style={{ ["--cols" as string]: "auto minmax(0,1fr) auto" }}>
              {comContas.slice(0, 12).map((p) => (
                <li key={p.id}>
                  <Link className="cod" href={`/painel/pedidos/${p.codigo}`}>{p.codigo}</Link>
                  <span>
                    <b>{p.nome ?? "Sem cliente"}</b>
                    <span className="cinza"> · {p.itens.map((i) => `${i.qtd}× ${i.titulo}`).join(", ")}</span>
                    {p.prazo ? <span className={p.prazo < hoje ? "pn-erro" : "cinza"}> · prazo {diaBr(p.prazo)}</span> : null}
                  </span>
                  <span style={{ display: "grid", gap: 4, justifyItems: "end" }}>
                    <span className={`pn-chip st-${p.status}`}>{NOME_STATUS[p.status]}</span>
                    {p.situacao !== "sem_valor" ? <span className={`pn-chip sit-${p.situacao}`}>{NOME_SITUACAO[p.situacao]}</span> : null}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="pn-vazio">Nada na bancada. Pedido novo do site ou do WhatsApp aparece aqui.</p>
          )}
        </section>

        <div style={{ display: "grid", gap: 16 }}>
          <section className="pn-cartao">
            <div className="pn-cartao-topo"><h2>Retornos para hoje</h2><Link className="cinza" href="/painel/clientes">Clientes →</Link></div>
            {retornos.length ? (
              <ul className="pn-lista">
                {retornos.map((c) => (
                  <li key={c.id}>
                    <Link href={`/painel/clientes/${c.id}`}><b>{c.nome}</b><br /><span className="cinza">{c.proximoMotivo || "Retornar contato"}</span></Link>
                    <span className={c.proximoContato! < hoje ? "pn-erro" : "cinza"}>{diaBr(c.proximoContato)}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="pn-vazio">Nenhum retorno marcado para hoje.</p>}
          </section>

          {baixos.length ? (
            <section className="pn-cartao">
              <div className="pn-cartao-topo"><h2>Estoque no mínimo</h2><Link className="cinza" href="/painel/estoque">Estoque →</Link></div>
              <ul className="pn-lista">
                {baixos.map((i) => (
                  <li key={i.id}><span>{i.nome}{i.variante ? ` · ${i.variante}` : ""}</span><span className="pn-erro">{i.saldo} {i.unidade} (mín. {i.minimo})</span></li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="pn-cartao">
            <h2>Atividade</h2>
            {atividade.length ? (
              <ol className="pn-tempo">
                {atividade.map((a) => (
                  <li key={a.id}>
                    <b>{a.autorNome}</b> {a.acao}{a.alvo ? <> <span className="cod mono">{a.alvo}</span></> : null}
                    {a.detalhe ? <span className="cinza"> · {a.detalhe}</span> : null}
                    <div className="quando">{dataHoraBr(a.criadoEm)}</div>
                  </li>
                ))}
              </ol>
            ) : <p className="pn-vazio">O que cada sócio fizer no painel aparece aqui.</p>}
          </section>
        </div>
      </div>
    </main>
  );
}
