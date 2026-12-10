import { and, desc, eq, or, sql, type SQL } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { cliente, ORIGENS } from "@/db/schema";
import { exigirSocio } from "@/lib/admin";
import { reais } from "@/lib/dinheiro";
import { NOMES_ORIGEM } from "@/lib/nomes";
import { dataBr, diaBr, hojeBr } from "@/lib/painel";

export const metadata: Metadata = { title: "Clientes" };

type Busca = { q?: string; origem?: string; tag?: string; filtro?: string };

const ABERTOS = sql.raw(`('orcamento','aguardando_pagamento','pago','imprimindo','pronto')`);

export default async function Clientes({ searchParams }: { searchParams: Promise<Busca> }) {
  const { q = "", origem = "", tag = "", filtro = "" } = await searchParams;
  const eu = await exigirSocio("/painel/clientes");
  const hoje = hojeBr();
  const w: SQL[] = [];
  const termo = q.trim().slice(0, 60);
  if (termo) {
    const like = `%${termo.replace(/[%_\\]/g, (c) => "\\" + c)}%`;
    const d = termo.replace(/\D/g, "");
    w.push(or(
      sql`${cliente.nome} ilike ${like}`, sql`${cliente.email} ilike ${like}`, sql`${cliente.empresa} ilike ${like}`,
      d.length >= 4 ? sql`regexp_replace(coalesce(${cliente.telefone}, ''), '\\D', '', 'g') like ${"%" + d + "%"}` : undefined,
    )!);
  }
  if ((ORIGENS as readonly string[]).includes(origem)) w.push(eq(cliente.origem, origem as (typeof ORIGENS)[number]));
  if (tag) w.push(sql`${tag} = any(${cliente.tags})`);
  if (filtro === "abertos") w.push(sql`exists (select 1 from pedido pd where pd.cliente_id = "cliente"."id" and pd.status in ${ABERTOS})`);
  if (filtro === "nunca") w.push(sql`not exists (select 1 from pedido pd where pd.cliente_id = "cliente"."id" and pd.status <> 'cancelado')`);
  if (filtro === "retorno") w.push(sql`${cliente.proximoContato} is not null`);
  if (filtro === "conta") w.push(sql`${cliente.userId} is not null`);
  if (filtro === "teste") w.push(eq(cliente.teste, true));

  const [linhas, tags] = await Promise.all([
    eu.db
      .select({
        id: cliente.id, nome: cliente.nome, telefone: cliente.telefone, email: cliente.email, empresa: cliente.empresa, origem: cliente.origem,
        tags: cliente.tags, teste: cliente.teste, conta: cliente.userId, retorno: cliente.proximoContato, criadoEm: cliente.criadoEm,
        pedidos: sql<number>`(select count(*) from pedido pd where pd.cliente_id = "cliente"."id" and pd.status <> 'cancelado')::int`,
        abertos: sql<number>`(select count(*) from pedido pd where pd.cliente_id = "cliente"."id" and pd.status in ${ABERTOS})::int`,
        gasto: sql<number>`coalesce((select sum(pg.valor_centavos) from pagamento pg join pedido pd on pd.id = pg.pedido_id where pd.cliente_id = "cliente"."id"), 0)::int`,
        ultimo: sql<string | null>`(select max(pd.criado_em) from pedido pd where pd.cliente_id = "cliente"."id")`,
      })
      .from(cliente)
      .where(w.length ? and(...w) : undefined)
      .orderBy(filtro === "retorno" ? sql`${cliente.proximoContato} asc` : desc(cliente.atualizadoEm))
      .limit(300),
    eu.db.select({ t: sql<string>`unnest(${cliente.tags})`.as("t") }).from(cliente).groupBy(sql`1`).orderBy(sql`1`).limit(40),
  ]);
  const link = (m: Partial<Busca>) => {
    const u = new URLSearchParams(Object.entries({ q: termo, origem, tag, filtro, ...m }).filter(([, v]) => v) as [string, string][]);
    const t = u.toString();
    return "/painel/clientes" + (t ? "?" + t : "");
  };
  const FILTROS: [string, string][] = [["", "Todos"], ["abertos", "Com pedido aberto"], ["nunca", "Nunca compraram"], ["retorno", "Com retorno marcado"], ["conta", "Com conta no site"], ["teste", "Teste"]];

  return (
    <main>
      <header className="pn-cab">
        <div><p className="mono">CRM</p><h1 className="pn-tit">Clientes</h1><p className="pn-sub">Quem compra pelo site entra sozinho. Cliente do WhatsApp, do Instagram ou da feira você cadastra aqui ou no pedido.</p></div>
        <div className="pn-acoes"><Link className="pn-link-botao" href="/painel/clientes/novo">+ Cliente</Link></div>
      </header>
      <div className="pn-filtros">
        {FILTROS.map(([k, v]) => <Link key={k} href={link({ filtro: k })} aria-current={filtro === k ? "true" : undefined}>{v}</Link>)}
      </div>
      <div className="pn-filtros">
        <form action="/painel/clientes" role="search">
          {filtro ? <input type="hidden" name="filtro" value={filtro} /> : null}
          <input type="search" name="q" defaultValue={termo} placeholder="Nome, telefone, e-mail ou empresa" aria-label="Buscar cliente" />
          <select name="origem" defaultValue={origem} aria-label="Origem" style={{ maxWidth: 170 }}>
            <option value="">Toda origem</option>
            {ORIGENS.map((o) => <option key={o} value={o}>{NOMES_ORIGEM[o]}</option>)}
          </select>
          {tags.length ? (
            <select name="tag" defaultValue={tag} aria-label="Etiqueta" style={{ maxWidth: 170 }}>
              <option value="">Toda etiqueta</option>
              {tags.map((t) => <option key={t.t} value={t.t}>{t.t}</option>)}
            </select>
          ) : null}
          <button className="pn-botao" type="submit">Filtrar</button>
        </form>
      </div>
      <section className="pn-cartao">
        {linhas.length ? (
          <ul className="pn-lista" style={{ ["--cols" as string]: "minmax(0,1fr) auto" }}>
            {linhas.map((c) => (
              <li key={c.id}>
                <Link className="pn-linha" href={`/painel/clientes/${c.id}`}>
                  <b>{c.nome}</b>{c.empresa ? <span className="cinza"> · {c.empresa}</span> : null}
                  {c.teste ? <> <span className="pn-chip teste neutro">teste</span></> : null}
                  <br />
                  <span className="cinza">
                    {[c.telefone, c.email].filter(Boolean).join(" · ") || "sem contato"} · {NOMES_ORIGEM[c.origem]}
                    {c.conta ? " · conta no site" : ""}{c.tags.length ? ` · ${c.tags.join(", ")}` : ""}
                  </span>
                  {c.retorno ? <><br /><span className={c.retorno <= hoje ? "pn-erro" : "cinza"}>retorno {diaBr(c.retorno)}</span></> : null}
                </Link>
                <span className="dir">
                  <b>{c.gasto ? reais(c.gasto) : "—"}</b><br />
                  <span className="cinza">{c.pedidos} {c.pedidos === 1 ? "pedido" : "pedidos"}{c.abertos ? ` · ${c.abertos} aberto${c.abertos > 1 ? "s" : ""}` : ""}</span>
                  {c.ultimo ? <><br /><span className="cinza">último {dataBr(c.ultimo)}</span></> : null}
                </span>
              </li>
            ))}
          </ul>
        ) : <p className="pn-vazio">{termo || filtro || origem || tag ? "Nenhum cliente com esse filtro." : "Nenhum cliente ainda."} <Link href="/painel/clientes/novo">Cadastrar cliente</Link></p>}
      </section>
    </main>
  );
}
