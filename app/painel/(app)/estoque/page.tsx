import { and, asc, desc, eq, sql, type SQL } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { CamposEstoque, CamposMovimento } from "@/components/painel/CamposEstoque";
import { Form } from "@/components/painel/Form";
import { estoqueItem, estoqueMov, pedido, produto } from "@/db/schema";
import { exigirSocio } from "@/lib/admin";
import { reais, valorEstoque, custoFilamento } from "@/lib/dinheiro";
import { MOTIVOS } from "@/lib/estoque";
import { NOMES_TIPO, qtdTexto } from "@/lib/estoque-formato";
import { dataHoraBr } from "@/lib/painel";
import { movimentar, salvarItem } from "../../acoes/estoque";

export const metadata: Metadata = { title: "Estoque" };

const FILTROS: [string, string][] = [["", "Todos"], ["peca", "Peças prontas"], ["filamento", "Filamento"], ["insumo", "Insumos"], ["baixo", "No mínimo"], ["inativos", "Desativados"]];

export default async function Estoque({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const { f = "" } = await searchParams;
  const eu = await exigirSocio("/painel/estoque");
  const w: SQL[] = [eq(estoqueItem.ativo, f !== "inativos")];
  if (f === "peca" || f === "filamento" || f === "insumo") w.push(eq(estoqueItem.tipo, f));
  if (f === "baixo") w.push(sql`${estoqueItem.minimo} > 0 and ${estoqueItem.saldo} <= ${estoqueItem.minimo}`);
  const [itens, todos, movs, produtos] = await Promise.all([
    eu.db.select().from(estoqueItem).where(and(...w)).orderBy(asc(estoqueItem.tipo), asc(estoqueItem.nome), asc(estoqueItem.variante)),
    eu.db.select().from(estoqueItem).where(eq(estoqueItem.ativo, true)).orderBy(asc(estoqueItem.nome), asc(estoqueItem.variante)),
    eu.db
      .select({ id: estoqueMov.id, delta: estoqueMov.delta, motivo: estoqueMov.motivo, obs: estoqueMov.obs, quando: estoqueMov.criadoEm, autor: estoqueMov.autorNome, itemId: estoqueItem.id, nome: estoqueItem.nome, variante: estoqueItem.variante, unidade: estoqueItem.unidade, codigo: pedido.codigo })
      .from(estoqueMov).innerJoin(estoqueItem, eq(estoqueItem.id, estoqueMov.itemId)).leftJoin(pedido, eq(pedido.id, estoqueMov.pedidoId))
      .orderBy(desc(estoqueMov.criadoEm)).limit(15),
    eu.db.select({ id: produto.id, nome: produto.nome }).from(produto).orderBy(asc(produto.nome)),
  ]);
  const baixos = todos.filter((i) => i.minimo > 0 && i.saldo <= i.minimo).length;
  const pecas = todos.filter((i) => i.tipo === "peca").reduce((s, i) => s + Math.max(0, i.saldo), 0);
  const gramas = todos.filter((i) => i.tipo === "filamento").reduce((s, i) => s + Math.max(0, i.saldo), 0);
  const nomeDe = (i: { nome: string; variante: string | null }) => `${i.nome}${i.variante ? ` · ${i.variante}` : ""}`;

  return (
    <main>
      <header className="pn-cab">
        <div><p className="mono">Oficina</p><h1 className="pn-tit">Estoque</h1><p className="pn-sub">Peças prontas saem sozinhas quando o pedido vira Entregue. Filamento e insumos saem pelo pedido (Gastou filamento) ou aqui.</p></div>
        <div className="pn-acoes"><a className="pn-link-botao contorno" href="/painel/exportar/estoque">Baixar CSV</a></div>
      </header>
      <div className="pn-nums">
        <div className="pn-num"><span>Valor em estoque</span><b>{reais(valorEstoque(todos))}</b><small>a preço de custo</small></div>
        <Link className={baixos ? "pn-num alerta" : "pn-num"} href="/painel/estoque?f=baixo"><span>No mínimo</span><b>{baixos}</b><small>{baixos ? "itens para repor" : "tudo acima do mínimo"}</small></Link>
        <div className="pn-num"><span>Peças prontas</span><b>{pecas.toLocaleString("pt-BR")}</b><small>unidades</small></div>
        <div className="pn-num"><span>Filamento</span><b>{qtdTexto(gramas, "g")}</b><small>somando as cores</small></div>
      </div>
      <div className="pn-filtros">
        {FILTROS.map(([k, v]) => <Link key={k} href={k ? `/painel/estoque?f=${k}` : "/painel/estoque"} aria-current={f === k ? "true" : undefined}>{v}</Link>)}
      </div>
      <div className="pn-grade-2">
        <section className="pn-cartao">
          {itens.length ? (
            <ul className="pn-lista">
              {itens.map((i) => {
                const baixo = i.minimo > 0 && i.saldo <= i.minimo;
                const valor = i.custoCentavos != null && i.saldo > 0 ? (i.unidade === "g" ? custoFilamento(i.saldo, i.custoCentavos) : i.saldo * i.custoCentavos) : null;
                return (
                  <li key={i.id}>
                    <Link className="pn-linha" href={`/painel/estoque/${i.id}`}>
                      <b>{nomeDe(i)}</b> <span className="pn-chip neutro">{NOMES_TIPO[i.tipo]}</span>
                      <br /><span className="cinza">{[i.material, i.local, i.minimo ? `mínimo ${qtdTexto(i.minimo, i.unidade)}` : null].filter(Boolean).join(" · ") || "sem mínimo"}</span>
                    </Link>
                    <span className="dir">
                      <b className={baixo ? "pn-erro" : undefined}>{qtdTexto(i.saldo, i.unidade)}</b>
                      <br /><span className="cinza">{valor != null ? reais(valor) : "sem custo"}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : <p className="pn-vazio">{f ? "Nada com esse filtro." : "Nenhum item ainda. Cadastre ao lado: peças prontas, filamento e insumos."}</p>}
        </section>
        <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
          {todos.length ? (
            <section className="pn-cartao">
              <h2>Lançar movimento</h2>
              <Form acao={movimentar} botao="Lançar" limpar><CamposMovimento itens={todos.map((i) => ({ id: i.id, nome: `${nomeDe(i)} (${qtdTexto(i.saldo, i.unidade)})` }))} /></Form>
            </section>
          ) : null}
          <section className="pn-cartao">
            <h2>Novo item</h2>
            <Form acao={salvarItem} botao="Cadastrar item" limpar><CamposEstoque produtos={produtos} /></Form>
          </section>
          <section className="pn-cartao">
            <h2>Últimos movimentos</h2>
            {movs.length ? (
              <ul className="pn-lista">
                {movs.map((m) => (
                  <li key={m.id}>
                    <span>
                      <Link href={`/painel/estoque/${m.itemId}`}>{nomeDe(m)}</Link>
                      <br /><span className="cinza">{MOTIVOS[m.motivo as keyof typeof MOTIVOS] ?? m.motivo}{m.codigo ? <> · <Link href={`/painel/pedidos/${m.codigo}`}>{m.codigo}</Link></> : null} · {m.autor ?? "sistema"} · {dataHoraBr(m.quando)}</span>
                    </span>
                    <b className={m.delta < 0 ? "pn-erro" : "pn-ok"}>{m.delta > 0 ? "+" : "−"}{qtdTexto(Math.abs(m.delta), m.unidade)}</b>
                  </li>
                ))}
              </ul>
            ) : <p className="pn-vazio">Nenhum movimento ainda.</p>}
          </section>
        </div>
      </div>
    </main>
  );
}
