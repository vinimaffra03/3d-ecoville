import { and, asc, desc, eq, gte, isNull, lt, lte, ne, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { BotaoAcao, Form } from "@/components/painel/Form";
import { CATEGORIAS_DESPESA, cliente, despesa, pagamento, pedido } from "@/db/schema";
import { exigirSocio } from "@/lib/admin";
import { reais } from "@/lib/dinheiro";
import { NOMES_FORMA } from "@/lib/nomes";
import { NOMES_DESPESA } from "@/lib/nomes-financeiro";
import { dataBr, diaBr, diasDesde, hojeBr, pagoDoPedido, pedidoReal, zapPara } from "@/lib/painel";
import { NOME_STATUS } from "@/lib/pedidos";
import { mesVizinho, periodoDoMes } from "@/lib/periodo";
import { anotarNf, apagarDespesa, salvarDespesa } from "../../acoes/financeiro";

export const metadata: Metadata = { title: "Financeiro" };

export default async function Financeiro({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { mes } = await searchParams;
  const eu = await exigirSocio("/painel/financeiro");
  const hoje = hojeBr();
  const per = periodoDoMes(mes, hoje);
  const chaveMes = per.de.slice(0, 7);
  const [recebidos, despesas, abertos, semNf] = await Promise.all([
    eu.db
      .select({ pg: pagamento, codigo: pedido.codigo, cliente: cliente.nome })
      .from(pagamento).innerJoin(pedido, eq(pedido.id, pagamento.pedidoId)).leftJoin(cliente, eq(cliente.id, pedido.clienteId))
      .where(and(gte(pagamento.pagoEm, per.inicio), lt(pagamento.pagoEm, per.fim), pedidoReal))
      .orderBy(desc(pagamento.pagoEm)),
    eu.db.select().from(despesa).where(and(gte(despesa.data, per.de), lte(despesa.data, per.ate))).orderBy(desc(despesa.data), desc(despesa.id)),
    eu.db
      .select({ codigo: pedido.codigo, status: pedido.status, valor: pedido.valorCentavos, pago: pagoDoPedido, desde: sql<Date>`coalesce(${pedido.confirmadoEm}, ${pedido.criadoEm})`, cliente: cliente.nome, telefone: cliente.telefone })
      .from(pedido).leftJoin(cliente, eq(cliente.id, pedido.clienteId))
      .where(and(sql`${pedido.status} not in ('orcamento','cancelado')`, sql`${pedido.valorCentavos} is not null`, sql`${pedido.valorCentavos} > ${pagoDoPedido}`, pedidoReal))
      .orderBy(asc(sql`coalesce(${pedido.confirmadoEm}, ${pedido.criadoEm})`)),
    eu.db
      .select({ codigo: pedido.codigo, valor: pedido.valorCentavos, entregue: pedido.entregueEm, cliente: cliente.nome })
      .from(pedido).leftJoin(cliente, eq(cliente.id, pedido.clienteId))
      .where(and(eq(pedido.status, "entregue"), isNull(pedido.nf), ne(pedido.valorCentavos, 0), gte(pedido.entregueEm, per.inicio), lt(pedido.entregueEm, per.fim), pedidoReal))
      .orderBy(asc(pedido.entregueEm)),
  ]);
  const recebido = recebidos.reduce((s, r) => s + r.pg.valorCentavos, 0);
  const taxas = recebidos.reduce((s, r) => s + r.pg.taxaCentavos, 0);
  const gasto = despesas.reduce((s, d) => s + d.valorCentavos, 0);
  const resultado = recebido - taxas - gasto;
  const aReceber = abertos.reduce((s, a) => s + (a.valor! - a.pago), 0);
  const porCategoria = Object.entries(despesas.reduce<Record<string, number>>((m, d) => ((m[d.categoria] = (m[d.categoria] ?? 0) + d.valorCentavos), m), {})).sort((a, b) => b[1] - a[1]);
  const csv = (t: string) => `/painel/exportar/${t}?de=${per.de}&ate=${per.ate}`;

  return (
    <main>
      <header className="pn-cab">
        <div><p className="mono">Caixa</p><h1 className="pn-tit">Financeiro</h1><p className="pn-sub">O que entrou, o que saiu e quem falta pagar. Pedidos de clientes de teste ficam de fora.</p></div>
        <nav className="pn-acoes" aria-label="Mês">
          <Link className="pn-link-botao contorno" href={`/painel/financeiro?mes=${mesVizinho(chaveMes, -1)}`}>← Mês anterior</Link>
          {chaveMes < hoje.slice(0, 7) ? <Link className="pn-link-botao contorno" href={`/painel/financeiro?mes=${mesVizinho(chaveMes, 1)}`}>Próximo →</Link> : null}
        </nav>
      </header>
      <p className="mono" style={{ marginBottom: 12 }}>{per.nome}</p>
      <div className="pn-nums">
        <div className="pn-num"><span>Recebido</span><b>{reais(recebido)}</b><small>{recebidos.length} pagamento{recebidos.length === 1 ? "" : "s"}</small></div>
        <div className="pn-num"><span>Taxas</span><b>{reais(taxas)}</b><small>maquininha e link</small></div>
        <div className="pn-num"><span>Despesas</span><b>{reais(gasto)}</b><small>{despesas.length} lançamento{despesas.length === 1 ? "" : "s"}</small></div>
        <div className={resultado < 0 ? "pn-num alerta" : "pn-num"}><span>Resultado</span><b>{reais(resultado)}</b><small>recebido − taxas − despesas</small></div>
        <div className="pn-num"><span>A receber</span><b>{reais(aReceber)}</b><small>hoje, de {abertos.length} pedido{abertos.length === 1 ? "" : "s"}</small></div>
      </div>

      <div className="pn-grade-2">
        <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
          <section className="pn-cartao">
            <div className="pn-cartao-topo"><h2>A receber</h2><span className="cinza">confirmados com saldo</span></div>
            {abertos.length ? (
              <ul className="pn-lista">
                {abertos.map((a) => {
                  const falta = a.valor! - a.pago;
                  const z = zapPara(a.telefone, `Oi${a.cliente ? `, ${a.cliente.split(" ")[0]}` : ""}! Passando para lembrar do saldo de ${reais(falta)} do pedido ${a.codigo}. Posso mandar o link de pagamento (Pix ou cartão)?`);
                  const dias = diasDesde(a.desde);
                  return (
                    <li key={a.codigo}>
                      <span>
                        <Link href={`/painel/pedidos/${a.codigo}`}><b>{a.codigo}</b></Link> · {a.cliente ?? "sem cliente"}
                        <br /><span className={dias > 7 ? "pn-erro" : "cinza"}>{NOME_STATUS[a.status]} · {dias === 0 ? "desde hoje" : `há ${dias} dia${dias > 1 ? "s" : ""}`}{a.pago ? ` · pago ${reais(a.pago)}` : ""}</span>
                      </span>
                      <span className="dir">
                        <b>{reais(falta)}</b>
                        {z ? <><br /><a href={z} target="_blank" rel="noopener">Cobrar no WhatsApp</a></> : null}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="pn-vazio">Ninguém devendo. Pedidos em orçamento não entram aqui.</p>}
          </section>

          <section className="pn-cartao">
            <div className="pn-cartao-topo"><h2>Recebimentos</h2><a className="cinza" href={csv("recebimentos")}>CSV</a></div>
            {recebidos.length ? (
              <div className="pn-tabela-caixa">
                <table className="pn-tabela">
                  <thead><tr><th>Dia</th><th>Pedido</th><th>Forma</th><th className="num">Valor</th><th className="num">Taxa</th></tr></thead>
                  <tbody>
                    {recebidos.map(({ pg, codigo, cliente: c }) => (
                      <tr key={pg.id}>
                        <td>{dataBr(pg.pagoEm).slice(0, 5)}</td>
                        <td><Link href={`/painel/pedidos/${codigo}`}>{codigo}</Link><br /><span className="cinza">{c ?? "—"}</span></td>
                        <td>{NOMES_FORMA[pg.forma]}{pg.parcelas > 1 ? ` ${pg.parcelas}×` : ""}</td>
                        <td className="num">{reais(pg.valorCentavos)}</td>
                        <td className="num">{pg.taxaCentavos ? reais(pg.taxaCentavos) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="pn-vazio">Nada recebido em {per.nome}.</p>}
          </section>

          <section className="pn-cartao">
            <div className="pn-cartao-topo"><h2>Nota fiscal</h2><span className="cinza">entregues sem número de NF</span></div>
            {semNf.length ? (
              <ul className="pn-lista">
                {semNf.map((n) => (
                  <li key={n.codigo}>
                    <span><Link href={`/painel/pedidos/${n.codigo}`}><b>{n.codigo}</b></Link> · {n.cliente ?? "—"}<br /><span className="cinza">entregue {dataBr(n.entregue)} · {n.valor != null ? reais(n.valor) : "sem valor"}</span></span>
                    <Form acao={anotarNf} botao="Anotar" className="pn-form-linha">
                      <input type="hidden" name="codigo" value={n.codigo} />
                      <input name="nf" placeholder="nº da NF" aria-label={`Número da NF do ${n.codigo}`} maxLength={40} required style={{ maxWidth: 130 }} />
                    </Form>
                  </li>
                ))}
              </ul>
            ) : <p className="pn-vazio">Tudo anotado em {per.nome}.</p>}
            <p className="pn-dica" style={{ marginTop: 10 }}>A emissão automática fica para quando houver CNPJ e emissor. O recibo de cada pedido diz que não é nota fiscal.</p>
          </section>
        </div>

        <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
          <section className="pn-cartao">
            <h2>Nova despesa</h2>
            <Form acao={salvarDespesa} botao="Lançar despesa" limpar>
              <div className="pn-campos">
                <label>Data<input type="date" name="data" defaultValue={hoje} /></label>
                <label>Categoria<select name="categoria" defaultValue="filamento">{CATEGORIAS_DESPESA.map((c) => <option key={c} value={c}>{NOMES_DESPESA[c]}</option>)}</select></label>
                <label className="largo">Descrição<input name="descricao" required maxLength={200} placeholder="ex.: 3 kg de PLA preto" /></label>
                <label>Valor (R$)<input name="valor" inputMode="decimal" required placeholder="0,00" /></label>
                <label>Pago com<small>opcional</small><input name="forma" maxLength={30} placeholder="ex.: cartão da empresa" /></label>
              </div>
            </Form>
          </section>

          <section className="pn-cartao">
            <div className="pn-cartao-topo"><h2>Despesas de {per.nome.split(" de ")[0]}</h2><a className="cinza" href={csv("despesas")}>CSV</a></div>
            {porCategoria.length ? (
              <div className="pn-funil" style={{ marginBottom: 14 }}>
                {porCategoria.map(([c, v]) => (
                  <div key={c}><span>{NOMES_DESPESA[c] ?? c}</span><i style={{ width: `${Math.max(2, (v / porCategoria[0][1]) * 100)}%` }} /><b style={{ textAlign: "right" }}>{reais(v)}</b></div>
                ))}
              </div>
            ) : null}
            {despesas.length ? (
              <ul className="pn-lista">
                {despesas.map((d) => (
                  <li key={d.id}>
                    <span>{d.descricao}<br /><span className="cinza">{diaBr(d.data).slice(0, 5)} · {NOMES_DESPESA[d.categoria] ?? d.categoria}{d.forma ? ` · ${d.forma}` : ""} · {d.autorNome ?? "—"}</span></span>
                    <span className="dir"><b>{reais(d.valorCentavos)}</b><br /><BotaoAcao acao={apagarDespesa} texto="Apagar" perigo confirmar={`Apagar a despesa "${d.descricao}"?`} dados={{ id: d.id }} /></span>
                  </li>
                ))}
              </ul>
            ) : <p className="pn-vazio">Nenhuma despesa em {per.nome}.</p>}
          </section>

          <section className="pn-cartao">
            <h2>Para o contador</h2>
            <p className="pn-dica" style={{ marginBottom: 10 }}>Planilhas de {per.nome} (abrem no Excel com vírgula nos centavos).</p>
            <div className="pn-acoes" style={{ justifyContent: "flex-start", flexWrap: "wrap" }}>
              <a className="pn-link-botao contorno" href={csv("recebimentos")}>Recebimentos</a>
              <a className="pn-link-botao contorno" href={csv("despesas")}>Despesas</a>
              <a className="pn-link-botao contorno" href={csv("pedidos")}>Pedidos</a>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
