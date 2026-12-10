import { asc, desc, sql } from "drizzle-orm";
import type { Metadata } from "next";
import { BotaoAcao, Form } from "@/components/painel/Form";
import { cupom, produto } from "@/db/schema";
import { exigirSocio } from "@/lib/admin";
import { campoReais, reais } from "@/lib/dinheiro";
import { dataBr, hojeBr } from "@/lib/painel";
import { mexerCupom, salvarCupom } from "../../acoes/cupons";

export const metadata: Metadata = { title: "Cupons" };

type C = typeof cupom.$inferSelect;
const diaCampo = (d: Date | null) => (d ? d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }) : "");

function CamposCupom({ c, produtos }: { c?: C; produtos: { id: string; nome: string }[] }) {
  return (
    <>
      {c ? <input type="hidden" name="id" value={c.id} /> : null}
      <div className="pn-campos tres">
        <label>Código<input name="codigo" defaultValue={c?.codigo ?? ""} required maxLength={30} placeholder="BEMVINDO10" style={{ textTransform: "uppercase" }} /></label>
        <label>Tipo
          <select name="tipo" defaultValue={c?.tipo ?? "percentual"}><option value="percentual">Percentual (%)</option><option value="valor">Valor fixo (R$)</option></select>
        </label>
        <label>Desconto<small>% ou R$, conforme o tipo</small><input name="valor" inputMode="decimal" required defaultValue={c ? (c.tipo === "valor" ? campoReais(c.valor) : String(c.valor)) : ""} /></label>
        <label>Pedido mínimo (R$)<small>opcional</small><input name="minimo" inputMode="decimal" defaultValue={campoReais(c?.minimoCentavos)} /></label>
        <label>Começa em<small>opcional</small><input type="date" name="inicio" defaultValue={diaCampo(c?.inicio ?? null)} /></label>
        <label>Vale até<small>opcional, inclui o dia</small><input type="date" name="fim" defaultValue={diaCampo(c?.fim ?? null)} /></label>
        <label>Limite de usos<small>total, opcional</small><input name="limiteTotal" inputMode="numeric" defaultValue={c?.limiteTotal ?? ""} /></label>
        <label>Por cliente<small>opcional</small><input name="limiteCliente" inputMode="numeric" defaultValue={c?.limiteCliente ?? ""} /></label>
        <label>Descrição interna<small>para que serve</small><input name="descricao" defaultValue={c?.descricao ?? ""} maxLength={200} placeholder="ex.: Feira de dezembro" /></label>
      </div>
      <details className="pn-abrir">
        <summary>Só para alguns produtos ({c?.produtos.length ? `${c.produtos.length} escolhidos` : "hoje vale para todos"})</summary>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0 18px" }}>
          {produtos.map((p) => <label key={p.id} className="marcar"><input type="checkbox" name="produtos" value={p.id} defaultChecked={c?.produtos.includes(p.id)} /> {p.nome}</label>)}
        </div>
      </details>
    </>
  );
}

export default async function Cupons() {
  const eu = await exigirSocio("/painel/cupons");
  const [cupons, produtos] = await Promise.all([
    eu.db
      .select({
        c: cupom,
        usos: sql<number>`(select count(*) from pedido pd where pd.cupom = "cupom"."codigo" and pd.status <> 'cancelado')::int`,
        dado: sql<number>`coalesce((select sum(pd.desconto_centavos) from pedido pd where pd.cupom = "cupom"."codigo" and pd.status <> 'cancelado'), 0)::int`,
      })
      .from(cupom)
      .orderBy(desc(cupom.ativo), desc(cupom.criadoEm)),
    eu.db.select({ id: produto.id, nome: produto.nome }).from(produto).orderBy(asc(produto.ordem)),
  ]);
  const hoje = hojeBr();
  const situacao = (c: C) => {
    if (!c.ativo) return ["desligado", "neutro"];
    if (c.fim && diaCampo(c.fim) < hoje) return ["venceu", "st-cancelado"];
    if (c.inicio && diaCampo(c.inicio) > hoje) return ["agendado", "st-aguardando_pagamento"];
    return ["valendo", "sit-pago"];
  };
  return (
    <main>
      <header className="pn-cab"><div><p className="mono">Vendas</p><h1 className="pn-tit">Cupons</h1><p className="pn-sub">O cliente digita o cupom no "Comprar agora" do site, ou você aplica no pedido. O desconto é conferido no servidor (validade, limites, mínimo e produtos).</p></div></header>
      <div className="pn-grade-2">
        <section className="pn-cartao">
          <h2>Cupons</h2>
          {cupons.length ? (
            <ul className="pn-lista">
              {cupons.map(({ c, usos, dado }) => {
                const [st, cls] = situacao(c);
                return (
                  <li key={c.id} style={{ gridTemplateColumns: "minmax(0,1fr)" }}>
                    <details className="pn-abrir">
                      <summary style={{ justifyContent: "space-between", gap: 10, color: "var(--tinta)" }}>
                        <span><b className="mono">{c.codigo}</b> · {c.tipo === "percentual" ? `${c.valor}%` : reais(c.valor)}{c.minimoCentavos ? ` acima de ${reais(c.minimoCentavos)}` : ""}<br />
                          <span className="cinza">{usos} uso{usos === 1 ? "" : "s"}{c.limiteTotal ? ` de ${c.limiteTotal}` : ""} · {reais(dado)} em desconto{c.fim ? ` · até ${dataBr(c.fim)}` : ""}{c.descricao ? ` · ${c.descricao}` : ""}</span>
                        </span>
                        <span className={`pn-chip ${cls}`}>{st}</span>
                      </summary>
                      <Form acao={salvarCupom} botao="Salvar cupom"><CamposCupom c={c} produtos={produtos} /></Form>
                      <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                        <BotaoAcao acao={mexerCupom} texto={c.ativo ? "Desligar" : "Ligar"} dados={{ id: c.id, fazer: c.ativo ? "desligar" : "ligar" }} />
                        <BotaoAcao acao={mexerCupom} texto="Apagar" perigo confirmar={`Apagar o cupom ${c.codigo}?`} dados={{ id: c.id, fazer: "apagar" }} />
                      </div>
                    </details>
                  </li>
                );
              })}
            </ul>
          ) : <p className="pn-vazio">Nenhum cupom ainda.</p>}
        </section>
        <section className="pn-cartao">
          <h2>Novo cupom</h2>
          <Form acao={salvarCupom} botao="Criar cupom" limpar><CamposCupom produtos={produtos} /></Form>
        </section>
      </div>
    </main>
  );
}
