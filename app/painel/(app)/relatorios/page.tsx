import { and, desc, eq, gte, lt, lte, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import type { Metadata } from "next";
import Link from "next/link";
import { GraficoColunas, type Coluna } from "@/components/painel/GraficoColunas";
import { cliente, despesa, estoqueItem, pagamento, pedido } from "@/db/schema";
import { exigirSocio } from "@/lib/admin";
import { reais } from "@/lib/dinheiro";
import { NOMES_ORIGEM } from "@/lib/nomes";
import { NOMES_DESPESA } from "@/lib/nomes-financeiro";
import { hojeBr, pedidoReal } from "@/lib/painel";
import { fatias, periodo } from "@/lib/periodo";

export const metadata: Metadata = { title: "Relatórios" };

type Q = { p?: string; de?: string; ate?: string };
const PERIODOS: [string, string][] = [["7d", "7 dias"], ["30d", "30 dias"], ["mes", "Este mês"], ["mes-anterior", "Mês passado"], ["ano", "Este ano"]];
const CONFIRMADOS = sql.raw(`('pago','imprimindo','pronto','entregue')`);
const linhas = <T,>(r: unknown) => ((r as { rows?: T[] }).rows ?? (r as T[]));

/** Barras horizontais com o valor na ponta (todos os valores à vista, sem depender do mouse). */
function Ranking({ itens, vazio }: { itens: { nome: string; valor: number; texto: string; href?: string }[]; vazio: string }) {
  if (!itens.length) return <p className="pn-vazio">{vazio}</p>;
  const max = Math.max(1, ...itens.map((i) => i.valor));
  return (
    <div className="pn-funil">
      {itens.map((i) => (
        <div key={i.nome}>
          <span title={i.nome} style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{i.href ? <Link href={i.href}>{i.nome}</Link> : i.nome}</span>
          <i style={{ width: `${Math.max(1, (i.valor / max) * 100)}%` }} />
          <b style={{ textAlign: "right", whiteSpace: "nowrap" }}>{i.texto}</b>
        </div>
      ))}
    </div>
  );
}

export default async function Relatorios({ searchParams }: { searchParams: Promise<Q> }) {
  const q = await searchParams;
  const eu = await exigirSocio("/painel/relatorios");
  const db = eu.db;
  const per = periodo(q, hojeBr());
  const noPeriodo = (col: AnyPgColumn) => and(gte(col, per.inicio), lt(col, per.fim));

  const [porDia, criados, confirmados, produtos, clientesTop, novos, recorrentes, origens, cupons, despesas, baixos, taxas] = await Promise.all([
    db.select({ dia: sql<string>`to_char(${pagamento.pagoEm} at time zone 'America/Sao_Paulo', 'YYYY-MM-DD')`, total: sql<number>`sum(${pagamento.valorCentavos})::int`, n: sql<number>`count(*)::int` })
      .from(pagamento).innerJoin(pedido, eq(pedido.id, pagamento.pedidoId)).where(and(noPeriodo(pagamento.pagoEm), pedidoReal)).groupBy(sql`1`),
    db.select({ status: pedido.status, n: sql<number>`count(*)::int` }).from(pedido).where(and(noPeriodo(pedido.criadoEm), pedidoReal)).groupBy(pedido.status),
    db.select({ n: sql<number>`count(*)::int`, valor: sql<number>`coalesce(sum(${pedido.valorCentavos}), 0)::int` })
      .from(pedido).where(and(noPeriodo(pedido.confirmadoEm), sql`${pedido.status} in ${CONFIRMADOS}`, pedidoReal)),
    db.execute(sql`
      select i->>'peca' as peca, max(i->>'titulo') as titulo, sum((i->>'qtd')::int)::int as qtd,
             sum(coalesce((i->>'precoCentavos')::int, 0) * (i->>'qtd')::int)::int as valor
      from pedido, jsonb_array_elements(pedido.itens) i
      where pedido.confirmado_em >= ${per.inicio} and pedido.confirmado_em < ${per.fim} and pedido.status in ${CONFIRMADOS} and ${pedidoReal}
      group by 1 order by valor desc, qtd desc limit 8`),
    db.select({ id: cliente.id, nome: cliente.nome, total: sql<number>`sum(${pagamento.valorCentavos})::int` })
      .from(pagamento).innerJoin(pedido, eq(pedido.id, pagamento.pedidoId)).innerJoin(cliente, eq(cliente.id, pedido.clienteId))
      .where(and(noPeriodo(pagamento.pagoEm), eq(cliente.teste, false))).groupBy(cliente.id, cliente.nome).orderBy(desc(sql`3`)).limit(8),
    db.select({ n: sql<number>`count(*)::int` }).from(cliente).where(and(noPeriodo(cliente.criadoEm), eq(cliente.teste, false))),
    db.execute(sql`
      select count(*)::int as compraram, count(*) filter (where antes > 0)::int as voltaram from (
        select pd.cliente_id, (select count(*) from pedido p2 where p2.cliente_id = pd.cliente_id and p2.status in ${CONFIRMADOS} and p2.confirmado_em < ${per.inicio}) as antes
        from pedido pd join cliente c on c.id = pd.cliente_id
        where pd.confirmado_em >= ${per.inicio} and pd.confirmado_em < ${per.fim} and pd.status in ${CONFIRMADOS} and not c.teste
        group by pd.cliente_id) x`),
    db.select({ origem: pedido.origem, n: sql<number>`count(*)::int`, valor: sql<number>`coalesce(sum(${pedido.valorCentavos}) filter (where ${pedido.status} in ${CONFIRMADOS}), 0)::int` })
      .from(pedido).where(and(noPeriodo(pedido.criadoEm), sql`${pedido.status} <> 'cancelado'`, pedidoReal)).groupBy(pedido.origem).orderBy(desc(sql`2`)),
    db.select({ cupom: pedido.cupom, n: sql<number>`count(*)::int`, desconto: sql<number>`sum(${pedido.descontoCentavos})::int` })
      .from(pedido).where(and(noPeriodo(pedido.criadoEm), sql`${pedido.cupom} is not null`, sql`${pedido.status} <> 'cancelado'`, pedidoReal)).groupBy(pedido.cupom).orderBy(desc(sql`2`)),
    db.select({ categoria: despesa.categoria, total: sql<number>`sum(${despesa.valorCentavos})::int` }).from(despesa).where(and(gte(despesa.data, per.de), lte(despesa.data, per.ate))).groupBy(despesa.categoria).orderBy(desc(sql`2`)),
    db.select({ n: sql<number>`count(*)::int` }).from(estoqueItem).where(and(eq(estoqueItem.ativo, true), sql`${estoqueItem.minimo} > 0 and ${estoqueItem.saldo} <= ${estoqueItem.minimo}`)),
    db.select({ t: sql<number>`coalesce(sum(${pagamento.taxaCentavos}), 0)::int` }).from(pagamento).innerJoin(pedido, eq(pedido.id, pagamento.pedidoId)).where(and(noPeriodo(pagamento.pagoEm), pedidoReal)),
  ]);

  const mapaDia = new Map(porDia.map((d) => [d.dia, d]));
  const recebido = porDia.reduce((s, d) => s + d.total, 0);
  const pagamentos = porDia.reduce((s, d) => s + d.n, 0);
  const semanal = per.dias > 62;
  const colunas: Coluna[] = fatias(per).map((f) => {
    let v = 0, n = 0;
    for (let d = new Date(`${f.de}T00:00:00Z`); d.toISOString().slice(0, 10) <= f.ate; d.setUTCDate(d.getUTCDate() + 1)) {
      const x = mapaDia.get(d.toISOString().slice(0, 10));
      if (x) { v += x.total; n += x.n; }
    }
    const dia = f.de.split("-").reverse().join("/");
    return { chave: f.chave, rotulo: f.rotulo, valor: v, detalhe: reais(v), dica: `${semanal ? `semana de ${dia}` : dia} · ${n} pagamento${n === 1 ? "" : "s"}` };
  });
  const conta = (s: string[]) => criados.filter((c) => s.includes(c.status)).reduce((x, c) => x + c.n, 0);
  const totalCriados = conta(["orcamento", "aguardando_pagamento", "pago", "imprimindo", "pronto", "entregue", "cancelado"]);
  const viraram = conta(["pago", "imprimindo", "pronto", "entregue"]);
  const entregues = conta(["entregue"]);
  const cancelados = conta(["cancelado"]);
  const vendido = confirmados[0]?.valor ?? 0;
  const nConf = confirmados[0]?.n ?? 0;
  const gasto = despesas.reduce((s, d) => s + d.total, 0);
  const rec = linhas<{ compraram: number; voltaram: number }>(recorrentes)[0] ?? { compraram: 0, voltaram: 0 };
  const prods = linhas<{ peca: string; titulo: string; qtd: number; valor: number }>(produtos);
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");
  const link = (m: Q) => `/painel/relatorios?${new URLSearchParams(Object.entries(m).filter(([, v]) => v) as [string, string][]).toString()}`;
  const csv = (t: string) => `/painel/exportar/${t}?de=${per.de}&ate=${per.ate}`;

  return (
    <main>
      <header className="pn-cab">
        <div><p className="mono">Números</p><h1 className="pn-tit">Relatórios</h1><p className="pn-sub">Vendas, clientes e custos do período. Clientes de teste ficam de fora.</p></div>
      </header>
      <div className="pn-periodo">
        <div className="pn-filtros" style={{ margin: 0 }}>
          {PERIODOS.map(([k, v]) => <Link key={k} href={link({ p: k })} aria-current={per.chave === k ? "true" : undefined}>{v}</Link>)}
        </div>
        <form action="/painel/relatorios">
          <input type="hidden" name="p" value="datas" />
          <label>De<input type="date" name="de" defaultValue={per.de} /></label>
          <label>Até<input type="date" name="ate" defaultValue={per.ate} /></label>
          <button className="pn-botao" type="submit">Ver</button>
        </form>
      </div>
      <p className="mono" style={{ marginBottom: 12 }}>{per.nome}</p>

      <div className="pn-nums">
        <div className="pn-num"><span>Vendido</span><b>{reais(vendido)}</b><small>{nConf} pedido{nConf === 1 ? "" : "s"} confirmado{nConf === 1 ? "" : "s"}</small></div>
        <div className="pn-num"><span>Recebido</span><b>{reais(recebido)}</b><small>{pagamentos} pagamento{pagamentos === 1 ? "" : "s"}</small></div>
        <div className="pn-num"><span>Ticket médio</span><b>{nConf ? reais(Math.round(vendido / nConf)) : "—"}</b><small>por pedido confirmado</small></div>
        <div className="pn-num"><span>Pedidos novos</span><b>{totalCriados}</b><small>{pct(viraram, totalCriados)} viraram venda</small></div>
        <div className="pn-num"><span>Clientes novos</span><b>{novos[0]?.n ?? 0}</b><small>{rec.voltaram} de {rec.compraram} que compraram já eram clientes</small></div>
        <div className={recebido - (taxas[0]?.t ?? 0) - gasto < 0 ? "pn-num alerta" : "pn-num"}><span>Resultado</span><b>{reais(recebido - (taxas[0]?.t ?? 0) - gasto)}</b><small>recebido − taxas − despesas</small></div>
      </div>

      <section className="pn-cartao" style={{ marginBottom: 16 }}>
        <div className="pn-cartao-topo"><h2>Recebido por {semanal ? "semana" : "dia"}</h2><a className="cinza" href={csv("recebimentos")}>CSV</a></div>
        {recebido ? <GraficoColunas colunas={colunas} titulo={`Recebido por ${semanal ? "semana" : "dia"}, ${per.nome}`} /> : <p className="pn-vazio">Nenhum pagamento em {per.nome}.</p>}
        {recebido ? (
          <details className="pn-tabela-ver">
            <summary>Ver em tabela</summary>
            <div className="pn-tabela-caixa">
              <table className="pn-tabela">
                <thead><tr><th>{semanal ? "Semana de" : "Dia"}</th><th className="num">Recebido</th></tr></thead>
                <tbody>{colunas.filter((c) => c.valor).map((c) => <tr key={c.chave}><td>{c.chave.split("-").reverse().join("/")}</td><td className="num">{c.detalhe}</td></tr>)}</tbody>
              </table>
            </div>
          </details>
        ) : null}
      </section>

      <div className="pn-grade">
        <section className="pn-cartao">
          <h2>Do orçamento à entrega</h2>
          <p className="pn-dica" style={{ marginBottom: 10 }}>Pedidos criados em {per.nome}, pela situação de hoje.</p>
          <Ranking vazio="Nenhum pedido no período." itens={totalCriados ? [
            { nome: "Criados", valor: totalCriados, texto: String(totalCriados) },
            { nome: "Confirmados", valor: viraram, texto: `${viraram} · ${pct(viraram, totalCriados)}` },
            { nome: "Entregues", valor: entregues, texto: `${entregues} · ${pct(entregues, totalCriados)}` },
            { nome: "Cancelados", valor: cancelados, texto: `${cancelados} · ${pct(cancelados, totalCriados)}` },
          ] : []} />
        </section>
        <section className="pn-cartao">
          <h2>Produtos mais vendidos</h2>
          <p className="pn-dica" style={{ marginBottom: 10 }}>Em pedidos confirmados, pelo valor.</p>
          <Ranking vazio="Nenhuma venda confirmada no período." itens={prods.map((p) => ({ nome: p.titulo || p.peca, valor: p.valor || p.qtd, texto: `${p.qtd} un · ${reais(p.valor)}` }))} />
        </section>
        <section className="pn-cartao">
          <h2>Clientes que mais pagaram</h2>
          <Ranking vazio="Nenhum pagamento no período." itens={clientesTop.map((c) => ({ nome: c.nome, valor: c.total, texto: reais(c.total), href: `/painel/clientes/${c.id}` }))} />
        </section>
        <section className="pn-cartao">
          <h2>De onde vieram os pedidos</h2>
          <Ranking vazio="Nenhum pedido no período." itens={origens.map((o) => ({ nome: NOMES_ORIGEM[o.origem], valor: o.n, texto: `${o.n} · ${reais(o.valor)} vendido` }))} />
        </section>
        <section className="pn-cartao">
          <div className="pn-cartao-topo"><h2>Cupons</h2><Link className="cinza" href="/painel/cupons">Cupons →</Link></div>
          <Ranking vazio="Nenhum cupom usado no período." itens={cupons.map((c) => ({ nome: c.cupom!, valor: c.n, texto: `${c.n} uso${c.n === 1 ? "" : "s"} · −${reais(c.desconto)}` }))} />
        </section>
        <section className="pn-cartao">
          <div className="pn-cartao-topo"><h2>Despesas</h2><a className="cinza" href={csv("despesas")}>CSV</a></div>
          <Ranking vazio="Nenhuma despesa no período." itens={despesas.map((d) => ({ nome: NOMES_DESPESA[d.categoria] ?? d.categoria, valor: d.total, texto: reais(d.total) }))} />
          {baixos[0]?.n ? <p className="pn-erro" style={{ marginTop: 12 }}><Link href="/painel/estoque?f=baixo">{baixos[0].n} ite{baixos[0].n === 1 ? "m" : "ns"} de estoque no mínimo</Link></p> : null}
        </section>
      </div>

      <section className="pn-cartao" style={{ marginTop: 16 }}>
        <h2>Planilhas</h2>
        <p className="pn-dica" style={{ marginBottom: 10 }}>CSV com ";" e vírgula nos centavos: abre direto no Excel. Pedidos, recebimentos, despesas e movimentos usam o período acima.</p>
        <div className="pn-acoes" style={{ justifyContent: "flex-start", flexWrap: "wrap" }}>
          {[["pedidos", "Pedidos"], ["recebimentos", "Recebimentos"], ["despesas", "Despesas"], ["movimentos", "Movimentos de estoque"]].map(([t, n]) => <a key={t} className="pn-link-botao contorno" href={csv(t)}>{n}</a>)}
          <a className="pn-link-botao contorno" href="/painel/exportar/clientes">Clientes</a>
          <a className="pn-link-botao contorno" href="/painel/exportar/estoque">Estoque</a>
        </div>
      </section>
    </main>
  );
}
