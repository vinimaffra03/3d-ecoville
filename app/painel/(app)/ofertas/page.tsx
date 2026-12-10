import { asc, desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { BotaoAcao, Form } from "@/components/painel/Form";
import { config, oferta, produto } from "@/db/schema";
import { exigirSocio } from "@/lib/admin";
import { reais } from "@/lib/dinheiro";
import { FAIXA_PADRAO, faixaNoAr, type Faixa } from "@/lib/loja";
import { dataHoraBr } from "@/lib/painel";
import { mexerOferta, salvarFaixa, salvarOferta } from "../../acoes/catalogo";

export const metadata: Metadata = { title: "Ofertas" };

/** Date → "2026-12-10T14:30" no fuso de Brasília (campo datetime-local). */
const campoHora = (d: Date | string | null | undefined) => {
  if (!d) return "";
  const p = new Date(d).toLocaleString("sv-SE", { timeZone: "America/Sao_Paulo" }).replace(" ", "T");
  return p.slice(0, 16);
};

export default async function Ofertas({ searchParams }: { searchParams: Promise<{ produto?: string }> }) {
  const { produto: pre } = await searchParams;
  const eu = await exigirSocio("/painel/ofertas");
  const [ofs, prods, cfg] = await Promise.all([
    eu.db.select({ o: oferta, nome: produto.nome, preco: produto.precoCentavos, ativoProd: produto.ativo }).from(oferta).innerJoin(produto, eq(produto.id, oferta.produtoId)).orderBy(desc(oferta.ativo), desc(oferta.criadoEm)).limit(100),
    eu.db.select({ id: produto.id, nome: produto.nome, preco: produto.precoCentavos }).from(produto).orderBy(asc(produto.ordem)),
    eu.db.select().from(config).where(eq(config.chave, "faixa")).limit(1),
  ]);
  const faixa: Faixa = { ...FAIXA_PADRAO, ...((cfg[0]?.valor as Partial<Faixa>) ?? {}) };
  const agora = new Date();
  const estado = (o: typeof oferta.$inferSelect, precoProd: number | null) => {
    if (!o.ativo) return ["encerrada", "neutro"];
    if (precoProd == null || o.precoCentavos >= precoProd) return ["sem efeito: preço normal mudou", "st-cancelado"];
    if (o.inicio > agora) return ["agendada", "st-aguardando_pagamento"];
    if (o.fim && o.fim <= agora) return ["terminou", "neutro"];
    return ["no ar", "sit-pago"];
  };
  const comPreco = prods.filter((p) => p.preco != null);

  return (
    <main>
      <header className="pn-cab"><div><p className="mono">Catálogo</p><h1 className="pn-tit">Ofertas</h1><p className="pn-sub">Preço promocional com período. No site aparece "de R$ X por R$ Y" e a data de fim. Só vale para produto com preço (não "sob consulta").</p></div></header>
      <div className="pn-grade-2">
        <div style={{ display: "grid", gap: 16 }}>
          <section className="pn-cartao">
            <h2>Ofertas</h2>
            {ofs.length ? (
              <ul className="pn-lista" style={{ ["--cols" as string]: "minmax(0,1fr) auto" }}>
                {ofs.map(({ o, nome, preco }) => {
                  const [st, cls] = estado(o, preco);
                  return (
                    <li key={o.id}>
                      <span>
                        <Link href={`/painel/produtos/${o.produtoId}`}><b>{nome}</b></Link>{o.titulo ? <span className="cinza"> · {o.titulo}</span> : null}<br />
                        <span className="cinza">{preco != null ? <>de {reais(preco)} por </> : null}<b>{reais(o.precoCentavos)}</b> · {dataHoraBr(o.inicio)} {o.fim ? `até ${dataHoraBr(o.fim)}` : "sem data de fim"}{o.criadoPor ? ` · ${o.criadoPor}` : ""}</span>
                      </span>
                      <span style={{ display: "grid", gap: 6, justifyItems: "end" }}>
                        <span className={`pn-chip ${cls}`}>{st}</span>
                        <span style={{ display: "flex", gap: 4 }}>
                          <BotaoAcao acao={mexerOferta} texto={o.ativo ? "Encerrar" : "Ligar"} dados={{ id: o.id, fazer: o.ativo ? "desligar" : "ligar" }} />
                          <BotaoAcao acao={mexerOferta} texto="Apagar" perigo confirmar="Apagar esta oferta?" dados={{ id: o.id, fazer: "apagar" }} />
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="pn-vazio">Nenhuma oferta ainda.</p>}
          </section>

          <section className="pn-cartao">
            <h2>Faixa de aviso no topo do site</h2>
            <p className="pn-dica" style={{ marginBottom: 10 }}>
              {faixaNoAr(faixa) ? <>No ar agora: <b>{faixa.texto}</b></> : faixa.ligada ? "Ligada, mas fora do período." : "Desligada."}
              {cfg[0]?.atualizadoPor ? ` Última mudança: ${cfg[0].atualizadoPor}, ${dataHoraBr(cfg[0].atualizadoEm)}.` : ""}
            </p>
            <Form acao={salvarFaixa} botao="Salvar faixa">
              <div className="pn-campos">
                <label className="largo">Texto<input name="texto" defaultValue={faixa.texto} maxLength={140} placeholder="ex.: Encomendas de Natal até 15/12" /></label>
                <label className="largo">Link<small>opcional: /produtos ou https://…</small><input name="link" defaultValue={faixa.link} maxLength={300} /></label>
                <label>Começa<small>opcional</small><input type="datetime-local" name="inicio" defaultValue={campoHora(faixa.inicio)} /></label>
                <label>Termina<small>opcional</small><input type="datetime-local" name="fim" defaultValue={campoHora(faixa.fim)} /></label>
                <label className="marcar largo"><input type="checkbox" name="ligada" defaultChecked={faixa.ligada} /> Faixa ligada</label>
              </div>
            </Form>
          </section>
        </div>

        <section className="pn-cartao">
          <h2>Nova oferta</h2>
          {comPreco.length ? (
            <Form acao={salvarOferta} botao="Criar oferta" limpar>
              <label>Produto
                <select name="produtoId" defaultValue={comPreco.some((p) => p.id === pre) ? pre : ""} required>
                  <option value="" disabled>Escolha…</option>
                  {comPreco.map((p) => <option key={p.id} value={p.id}>{p.nome} ({reais(p.preco!)})</option>)}
                </select>
              </label>
              <div className="pn-campos">
                <label>Preço da oferta (R$)<input name="preco" inputMode="decimal" required /></label>
                <label>Nome da oferta<small>opcional, ex.: Natal</small><input name="titulo" maxLength={60} /></label>
                <label>Começa<small>vazio = agora</small><input type="datetime-local" name="inicio" /></label>
                <label>Termina<small>vazio = até encerrar</small><input type="datetime-local" name="fim" /></label>
              </div>
            </Form>
          ) : <p className="pn-vazio">Todos os produtos estão "sob consulta". Coloque o preço em <Link href="/painel/produtos">Produtos</Link> para criar ofertas.</p>}
          {prods.length > comPreco.length ? <p className="pn-dica" style={{ marginTop: 12 }}>{prods.length - comPreco.length} produto(s) sob consulta não aparecem aqui.</p> : null}
        </section>
      </div>
    </main>
  );
}
