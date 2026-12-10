import { and, desc, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { cliente, pedido, STATUS, type Status } from "@/db/schema";
import { exigirSocio } from "@/lib/admin";
import { NOME_SITUACAO, reais } from "@/lib/dinheiro";
import { contas, dataBr, diaBr, hojeBr, pagoDoPedido, STATUS_ABERTOS } from "@/lib/painel";
import { NOME_STATUS } from "@/lib/pedidos";

export const metadata: Metadata = { title: "Pedidos" };

type Busca = { status?: string; q?: string; ver?: string };

export default async function Pedidos({ searchParams }: { searchParams: Promise<Busca> }) {
  const { status = "abertos", q = "", ver } = await searchParams;
  const eu = await exigirSocio("/painel/pedidos");
  const quadro = ver === "quadro";
  const filtros: SQL[] = [];
  if (quadro || status === "abertos") filtros.push(inArray(pedido.status, STATUS_ABERTOS));
  else if ((STATUS as readonly string[]).includes(status)) filtros.push(eq(pedido.status, status as Status));
  const termo = q.trim().slice(0, 60);
  if (termo) {
    const like = `%${termo.replace(/[%_\\]/g, (c) => "\\" + c)}%`;
    const digitos = termo.replace(/\D/g, "");
    filtros.push(
      or(
        sql`${pedido.codigo} ilike ${like}`,
        sql`${cliente.nome} ilike ${like}`,
        sql`${cliente.email} ilike ${like}`,
        digitos.length >= 4 ? sql`regexp_replace(coalesce(${cliente.telefone}, ''), '\\D', '', 'g') like ${"%" + digitos + "%"}` : undefined,
      )!,
    );
  }
  const linhas = await eu.db
    .select({
      id: pedido.id, codigo: pedido.codigo, status: pedido.status, itens: pedido.itens, prazo: pedido.prazo, origem: pedido.origem,
      valorCentavos: pedido.valorCentavos, descontoCentavos: pedido.descontoCentavos, freteCentavos: pedido.freteCentavos,
      criadoEm: pedido.criadoEm, nome: cliente.nome, teste: cliente.teste, pago: pagoDoPedido,
    })
    .from(pedido)
    .leftJoin(cliente, eq(cliente.id, pedido.clienteId))
    .where(filtros.length ? and(...filtros) : undefined)
    .orderBy(desc(pedido.criadoEm))
    .limit(300);
  const ps = linhas.map((p) => ({ ...p, ...contas({ itens: p.itens, descontoCentavos: p.descontoCentavos, freteCentavos: p.freteCentavos, valorCentavos: p.valorCentavos, pagoCentavos: p.pago }) }));
  const hoje = hojeBr();
  const link = (m: Partial<Busca>) => {
    const u = new URLSearchParams();
    const s = { status, q: termo, ver, ...m };
    if (s.status && s.status !== "abertos") u.set("status", s.status);
    if (s.q) u.set("q", s.q);
    if (s.ver) u.set("ver", s.ver);
    const t = u.toString();
    return "/painel/pedidos" + (t ? "?" + t : "");
  };

  return (
    <main>
      <header className="pn-cab">
        <div><p className="mono">Vendas</p><h1 className="pn-tit">Pedidos</h1><p className="pn-sub">Do site, do WhatsApp e do balcão, todos no mesmo lugar. Abra um pedido para mudar o status, registrar pagamento ou mandar mensagem.</p></div>
        <div className="pn-acoes">
          <Link className="pn-link-botao contorno" href={link({ ver: quadro ? undefined : "quadro" })}>{quadro ? "Ver em lista" : "Ver em quadro"}</Link>
          <Link className="pn-link-botao" href="/painel/pedidos/novo">+ Novo pedido</Link>
        </div>
      </header>

      <div className="pn-filtros">
        {!quadro ? (
          <>
            <Link href={link({ status: "abertos" })} aria-current={status === "abertos" ? "true" : undefined}>Abertos</Link>
            {STATUS.map((s) => <Link key={s} href={link({ status: s })} aria-current={status === s ? "true" : undefined}>{NOME_STATUS[s]}</Link>)}
            <Link href={link({ status: "todos" })} aria-current={status === "todos" ? "true" : undefined}>Todos</Link>
          </>
        ) : null}
        <form action="/painel/pedidos" role="search">
          {status !== "abertos" ? <input type="hidden" name="status" value={status} /> : null}
          {quadro ? <input type="hidden" name="ver" value="quadro" /> : null}
          <input type="search" name="q" defaultValue={termo} placeholder="Código, nome, telefone ou e-mail" aria-label="Buscar pedido" />
          <button className="pn-botao" type="submit">Buscar</button>
        </form>
      </div>

      {quadro ? (
        <div className="pn-quadro">
          {STATUS_ABERTOS.map((s) => {
            const col = ps.filter((p) => p.status === s);
            return (
              <section key={s} className="pn-coluna" aria-label={NOME_STATUS[s]}>
                <h2><span className={`pn-chip st-${s}`}>{NOME_STATUS[s]}</span> <span className="cinza">{col.length}</span></h2>
                {col.length ? col.map((p) => (
                  <Link key={p.id} className="pn-ficha" href={`/painel/pedidos/${p.codigo}`}>
                    <span className="cod mono">{p.codigo}{p.teste ? " · teste" : ""}</span>
                    <b>{p.nome ?? "Sem cliente"}</b>
                    <span className="cinza">{p.itens.map((i) => `${i.qtd}× ${i.titulo}`).join(", ")}</span>
                    <span className="pn-ficha-pe">
                      <span>{p.total != null ? reais(p.total) : "sem valor"}</span>
                      {p.prazo ? <span className={p.prazo < hoje ? "pn-erro" : "cinza"}>prazo {diaBr(p.prazo)}</span> : null}
                    </span>
                  </Link>
                )) : <p className="pn-vazio">Nenhum.</p>}
              </section>
            );
          })}
        </div>
      ) : (
        <section className="pn-cartao">
          {ps.length ? (
            <ul className="pn-lista" style={{ ["--cols" as string]: "minmax(0,1fr) auto" }}>
              {ps.map((p) => (
                <li key={p.id}>
                  <Link className="pn-linha" href={`/painel/pedidos/${p.codigo}`}>
                    <span className="cod mono">{p.codigo}</span> <b>{p.nome ?? "Sem cliente"}</b>
                    {p.teste ? <> <span className="pn-chip teste neutro">teste</span></> : null}
                    <br />
                    <span className="cinza">{p.itens.map((i) => `${i.qtd}× ${i.titulo}`).join(", ")} · {dataBr(p.criadoEm)}{p.prazo ? ` · prazo ${diaBr(p.prazo)}` : ""}</span>
                    {p.prazo && p.prazo < hoje && STATUS_ABERTOS.includes(p.status) ? <span className="pn-erro"> · prazo vencido</span> : null}
                  </Link>
                  <span style={{ display: "grid", gap: 4, justifyItems: "end" }}>
                    <b className="dir">{p.total != null ? reais(p.total) : "—"}</b>
                    <span style={{ display: "flex", gap: 4, flexWrap: "wrap", justifyContent: "end" }}>
                      <span className={`pn-chip st-${p.status}`}>{NOME_STATUS[p.status]}</span>
                      {p.situacao !== "sem_valor" && p.status !== "cancelado" ? <span className={`pn-chip sit-${p.situacao}`}>{NOME_SITUACAO[p.situacao]}</span> : null}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="pn-vazio">{termo ? `Nada encontrado para "${termo}".` : "Nenhum pedido aqui ainda."} <Link href="/painel/pedidos/novo">Criar um pedido</Link></p>
          )}
          {ps.length === 300 ? <p className="pn-dica">Mostrando os 300 mais recentes. Use a busca para achar um pedido antigo.</p> : null}
        </section>
      )}
    </main>
  );
}
