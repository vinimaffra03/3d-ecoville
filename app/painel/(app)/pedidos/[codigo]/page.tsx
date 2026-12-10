import { and, asc, desc, eq, inArray } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EditorPedido } from "@/components/painel/EditorPedido";
import { OpcoesOrigem } from "@/components/painel/EscolherCliente";
import { BotaoAcao, Form } from "@/components/painel/Form";
import { cliente, cobranca, estoqueItem, estoqueMov, FORMAS, pagamento, pedido, pedidoEvento, STATUS, type Status } from "@/db/schema";
import { exigirSocio } from "@/lib/admin";
import { conferirCupom } from "@/lib/cupom-banco";
import { falta as faltaPagar, NOME_SITUACAO, reais, situacao, total as totalItens } from "@/lib/dinheiro";
import { MOTIVOS } from "@/lib/estoque";
import { NOMES_ENTREGA, NOMES_FORMA, NOMES_ORIGEM } from "@/lib/nomes";
import { handleValido } from "@/lib/infinitepay";
import { loja } from "@/lib/loja";
import { dataBr, dataHoraBr, diaBr, hojeBr, mensagemStatus, zapPara } from "@/lib/painel";
import { catalogoDoEditor } from "@/lib/painel-dados";
import { NOME_STATUS } from "@/lib/pedidos";
import {
  anotarPedido, apagarPagamento, apagarPedido, baixaManual, gastarNoPedido, mudarStatus, registrarPagamento, salvarPedido,
} from "../../../acoes/pedidos";
import { gerarLink } from "../../../acoes/pedidos";

type P = { params: Promise<{ codigo: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  return { title: `Pedido ${(await params).codigo}` };
}

/** Próximo passo natural de cada status (botão grande no topo). */
const PROXIMO: Partial<Record<Status, { status: Status; texto: string }>> = {
  orcamento: { status: "aguardando_pagamento", texto: "Valor fechado: aguardar pagamento" },
  aguardando_pagamento: { status: "pago", texto: "Confirmar pedido" },
  pago: { status: "imprimindo", texto: "Começar a imprimir" },
  imprimindo: { status: "pronto", texto: "Marcar como pronto" },
  pronto: { status: "entregue", texto: "Marcar como entregue" },
};

export default async function Pedido({ params }: P) {
  const { codigo } = await params;
  const eu = await exigirSocio(`/painel/pedidos/${codigo}`);
  const { db } = eu;
  const [p] = await db.select().from(pedido).where(eq(pedido.codigo, codigo)).limit(1);
  if (!p) notFound();
  const [cli, pagamentos, eventos, cobrancas, gastaveis, movs, catalogo] = await Promise.all([
    p.clienteId ? db.select().from(cliente).where(eq(cliente.id, p.clienteId)).limit(1).then((r) => r[0] ?? null) : Promise.resolve(null),
    db.select().from(pagamento).where(eq(pagamento.pedidoId, p.id)).orderBy(asc(pagamento.pagoEm)),
    db.select().from(pedidoEvento).where(eq(pedidoEvento.pedidoId, p.id)).orderBy(desc(pedidoEvento.criadoEm)),
    db.select().from(cobranca).where(eq(cobranca.pedidoId, p.id)).orderBy(desc(cobranca.criadoEm)),
    db.select().from(estoqueItem).where(and(eq(estoqueItem.ativo, true), inArray(estoqueItem.tipo, ["filamento", "insumo"]))).orderBy(asc(estoqueItem.tipo), asc(estoqueItem.nome)),
    db.select({ id: estoqueMov.id, delta: estoqueMov.delta, motivo: estoqueMov.motivo, quando: estoqueMov.criadoEm, autor: estoqueMov.autorNome, nome: estoqueItem.nome, variante: estoqueItem.variante, unidade: estoqueItem.unidade })
      .from(estoqueMov).innerJoin(estoqueItem, eq(estoqueItem.id, estoqueMov.itemId)).where(eq(estoqueMov.pedidoId, p.id)).orderBy(asc(estoqueMov.criadoEm)),
    catalogoDoEditor(db),
  ]);
  const pago = pagamentos.reduce((s, x) => s + x.valorCentavos, 0);
  const total = totalItens(p.itens, p.descontoCentavos, p.freteCentavos) ?? p.valorCentavos;
  const sit = situacao(total, pago);
  const falta = faltaPagar(total, pago);
  const descontoCupom = p.cupom ? await conferirCupom(db, p.cupom, p.itens, p.clienteId, p.id, { manter: true }).then((r) => (r.ok ? r.descontoCentavos : 0)) : 0;
  const linkAberto = cobrancas.find((c) => !c.pago)?.url ?? null;
  const msg = mensagemStatus(p.status, p.codigo, cli?.nome ?? "", { falta: falta ? reais(falta) : undefined, link: linkAberto, prazo: p.prazo ? diaBr(p.prazo) : undefined });
  const zap = zapPara(cli?.telefone, msg);
  const prox = PROXIMO[p.status];
  const tagIp = handleValido((await loja()).vendas.infinitepay);
  const vencido = p.prazo && p.prazo < hojeBr() && !["entregue", "cancelado"].includes(p.status);
  const marcados = p.itens.filter((i) => i.estoque);
  // filamento sugerido: peso da peça × quantidade, quando o produto tem peso cadastrado
  const pesos = new Map(catalogo.map((c) => [c.id, c.pesoGramas ?? 0]));
  const gramas = p.itens.reduce((g, i) => g + (pesos.get(i.peca) ?? 0) * i.qtd, 0);

  return (
    <main>
      <Link className="pn-voltar" href="/painel/pedidos">← Pedidos</Link>
      <header className="pn-cab">
        <div>
          <p className="mono">Pedido · criado em {dataBr(p.criadoEm)} · {NOMES_ORIGEM[p.origem]}</p>
          <h1 className="pn-tit mono">{p.codigo}</h1>
          <p style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
            <span className={`pn-chip st-${p.status}`}>{NOME_STATUS[p.status]}</span>
            {sit !== "sem_valor" && p.status !== "cancelado" ? <span className={`pn-chip sit-${sit}`}>{NOME_SITUACAO[sit]}</span> : null}
            {cli?.teste ? <span className="pn-chip teste neutro">cliente de teste: fora dos números</span> : null}
            {vencido ? <span className="pn-chip st-cancelado">prazo vencido ({diaBr(p.prazo)})</span> : null}
          </p>
        </div>
        <div className="pn-acoes">
          {prox ? (
            <Form acao={mudarStatus} botao={prox.texto} className="pn-form-mini">
              <input type="hidden" name="codigo" value={p.codigo} /><input type="hidden" name="status" value={prox.status} />
            </Form>
          ) : null}
          <Link className="pn-link-botao contorno" href={`/painel/recibo/${p.codigo}`} target="_blank">Recibo</Link>
        </div>
      </header>

      <div className="pn-grade-2">
        <div style={{ display: "grid", gap: 16 }}>
          <section className="pn-cartao">
            <div className="pn-cartao-topo"><h2>Itens e valores</h2><span className="cinza">{p.atualizadoPor ? `última edição: ${p.atualizadoPor}, ${dataHoraBr(p.atualizadoEm)}` : null}</span></div>
            <Form acao={salvarPedido} botao="Salvar pedido">
              <input type="hidden" name="codigo" value={p.codigo} />
              <input type="hidden" name="versao" value={p.atualizadoEm.toISOString()} />
              <EditorPedido catalogo={catalogo} itens={p.itens} descontoCentavos={p.descontoCentavos} freteCentavos={p.freteCentavos} cupom={p.cupom} descontoCupom={descontoCupom} />
              <div className="pn-campos tres">
                <label>Veio de<OpcoesOrigem valor={p.origem} /></label>
                <label>Entrega
                  <select name="entrega" defaultValue={p.entrega}>{Object.entries(NOMES_ENTREGA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                </label>
                <label>Prazo combinado<input type="date" name="prazo" defaultValue={p.prazo ?? ""} /></label>
                <label className="largo">Recado para o cliente<small>aparece na área do cliente</small><textarea name="obsCliente" defaultValue={p.obsCliente ?? p.observacao ?? ""} maxLength={2000} /></label>
                <label className="largo">Nota interna<small>só os sócios veem</small><textarea name="notaInterna" defaultValue={p.notaInterna ?? ""} maxLength={2000} /></label>
                <label>Nota fiscal<small>número, se emitiu</small><input name="nf" defaultValue={p.nf ?? ""} maxLength={60} /></label>
              </div>
            </Form>
          </section>

          <section className="pn-cartao">
            <div className="pn-cartao-topo">
              <h2>Pagamentos</h2>
              <span className="pn-total" style={{ justifyItems: "end" }}>
                <span className="cinza">Total {total != null ? reais(total) : "a definir"} · pago {reais(pago)}</span>
                {falta ? <b className="pn-erro">Falta {reais(falta)}</b> : total != null && pago > total ? <b className="pn-erro">Pago a mais: {reais(pago - total)}</b> : total != null ? <b className="pn-ok">Quitado</b> : null}
              </span>
            </div>
            {pagamentos.length ? (
              <ul className="pn-lista" style={{ marginBottom: 12 }}>
                {pagamentos.map((pg) => (
                  <li key={pg.id}>
                    <span>
                      <b>{reais(pg.valorCentavos)}</b> · {NOMES_FORMA[pg.forma]}{pg.parcelas > 1 ? ` em ${pg.parcelas}×` : ""}
                      {pg.taxaCentavos ? <span className="cinza"> · taxa {reais(pg.taxaCentavos)}</span> : null}
                      <br /><span className="cinza">{dataBr(pg.pagoEm)} · por {pg.autorNome ?? "sistema"}{pg.nsu ? ` · NSU ${pg.nsu}` : ""}{pg.obs ? ` · ${pg.obs}` : ""}</span>
                    </span>
                    <BotaoAcao acao={apagarPagamento} texto="Apagar" perigo confirmar={`Apagar o pagamento de ${reais(pg.valorCentavos)}?`} dados={{ codigo: p.codigo, id: pg.id }} />
                  </li>
                ))}
              </ul>
            ) : <p className="pn-vazio">Nenhum pagamento ainda.</p>}
            <details className="pn-abrir" open={Boolean(falta) && p.status !== "orcamento" && p.status !== "cancelado"}>
              <summary>Registrar pagamento</summary>
              <Form acao={registrarPagamento} botao="Registrar pagamento" limpar>
                <input type="hidden" name="codigo" value={p.codigo} />
                <div className="pn-campos tres">
                  <label>Valor (R$)<input name="valor" inputMode="decimal" required defaultValue={falta ? (falta / 100).toFixed(2).replace(".", ",") : ""} /></label>
                  <label>Forma<select name="forma" defaultValue="pix">{FORMAS.map((f) => <option key={f} value={f}>{NOMES_FORMA[f]}</option>)}</select></label>
                  <label>Parcelas<input name="parcelas" inputMode="numeric" defaultValue="1" /></label>
                  <label>Data<input type="date" name="data" defaultValue={hojeBr()} /></label>
                  <label>Taxa da maquininha (R$)<small>opcional</small><input name="taxa" inputMode="decimal" placeholder="0,00" /></label>
                  <label>Obs.<input name="obs" maxLength={300} placeholder="ex.: sinal de 50%" /></label>
                </div>
                {falta && total ? <p className="pn-dica">Sinal de 50%: {reais(Math.ceil(total / 2))}. O primeiro pagamento já confirma o pedido.</p> : null}
              </Form>
            </details>
          </section>

          <section className="pn-cartao" id="link-pagamento">
            <div className="pn-cartao-topo"><h2>Link de pagamento</h2><span className="cinza">InfinitePay · Pix ou cartão</span></div>
            {cobrancas.length ? (
              <ul className="pn-lista" style={{ marginBottom: 12 }}>
                {cobrancas.map((c) => {
                  const z = zapPara(cli?.telefone, `Oi${cli?.nome ? `, ${cli.nome.split(" ")[0]}` : ""}! Segue o link para pagar ${reais(c.valorCentavos)} do pedido ${p.codigo} (Pix ou cartão): ${c.url}`);
                  return (
                    <li key={c.id}>
                      <span>
                        <b>{reais(c.valorCentavos)}</b> <span className={c.pago ? "pn-chip sit-pago" : "pn-chip neutro"}>{c.pago ? "pago" : "aberto"}</span>
                        <br /><span className="cinza">{dataHoraBr(c.criadoEm)}{c.autorNome ? ` · por ${c.autorNome}` : ""}</span>
                        <br /><input readOnly value={c.url} aria-label={`Link de ${reais(c.valorCentavos)}`} style={{ marginTop: 6, fontSize: 13 }} />
                      </span>
                      {!c.pago && z ? <a className="pn-link-botao zap" href={z} target="_blank" rel="noopener">Mandar no WhatsApp</a> : null}
                    </li>
                  );
                })}
              </ul>
            ) : null}
            {!tagIp ? (
              <p className="pn-dica">Para gerar links, cadastre a InfiniteTag em <Link href="/painel/infos">Infos do site</Link>. O pagamento entra sozinho no pedido, conferido na InfinitePay.</p>
            ) : total == null ? (
              <p className="pn-dica">Coloque o preço dos itens para gerar o link.</p>
            ) : falta && p.status !== "cancelado" ? (
              <Form acao={gerarLink} botao="Gerar link">
                <input type="hidden" name="codigo" value={p.codigo} />
                <fieldset className="pn-escolha">
                  <legend>Valor do link</legend>
                  <label className="marcar"><input type="radio" name="tipo" value="restante" defaultChecked /> {pago ? "Restante" : "Total"}: {reais(falta)}</label>
                  {!pago && total > 200 ? <label className="marcar"><input type="radio" name="tipo" value="sinal" /> Sinal de 50%: {reais(Math.min(falta, Math.round(total / 2)))}</label> : null}
                  <label className="marcar"><input type="radio" name="tipo" value="outro" /> Outro valor</label>
                  <label>Outro valor (R$)<small>só com "Outro valor"</small><input name="valor" inputMode="decimal" placeholder="0,00" /></label>
                </fieldset>
                <p className="pn-dica">O pagamento entra sozinho no pedido quando a InfinitePay confirma. O primeiro confirma o pedido.</p>
              </Form>
            ) : null}
          </section>

          <section className="pn-cartao">
            <h2>Linha do tempo</h2>
            <Form acao={anotarPedido} botao="Salvar nota" limpar>
              <input type="hidden" name="codigo" value={p.codigo} />
              <label>Nota ou recado<textarea name="texto" required maxLength={1000} placeholder="ex.: Cliente pediu para trocar a cor para azul." /></label>
              <label className="marcar"><input type="checkbox" name="publico" /> O cliente pode ver (aparece na área dele no site)</label>
            </Form>
            <ol className="pn-tempo" style={{ marginTop: 16 }}>
              {eventos.map((e) => (
                <li key={e.id}>
                  {e.texto}{e.publico ? <span className="publico">cliente vê</span> : null}
                  <div className="quando">{dataHoraBr(e.criadoEm)}{e.autorNome ? ` · ${e.autorNome}` : ""}</div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div style={{ display: "grid", gap: 16 }}>
          <section className="pn-cartao">
            <h2>Cliente</h2>
            {cli ? (
              <>
                <p><Link href={`/painel/clientes/${cli.id}`}><b>{cli.nome}</b></Link>{cli.empresa ? <span className="cinza"> · {cli.empresa}</span> : null}</p>
                <p className="cinza">{[cli.telefone, cli.email].filter(Boolean).join(" · ") || "Sem contato cadastrado"}</p>
                <p className="cinza">{p.userId ? "Tem conta no site: vê o pedido em Minha conta." : "Sem conta no site."}</p>
              </>
            ) : <p className="pn-vazio">Pedido sem cliente.</p>}
          </section>

          <section className="pn-cartao">
            <h2>Mensagem pronta</h2>
            <p className="pn-dica">Para o status <b>{NOME_STATUS[p.status]}</b>. Revise antes de mandar.</p>
            <textarea readOnly defaultValue={msg} rows={4} aria-label="Mensagem para o WhatsApp" style={{ margin: "8px 0 12px" }} />
            {zap ? <a className="pn-link-botao zap" href={zap} target="_blank" rel="noopener">Abrir no WhatsApp</a> : <p className="pn-erro">Cliente sem telefone. Cadastre na ficha.</p>}
          </section>

          <section className="pn-cartao">
            <h2>Status</h2>
            <Form acao={mudarStatus} botao="Mudar status">
              <input type="hidden" name="codigo" value={p.codigo} />
              <label>Status do pedido
                <select name="status" defaultValue={p.status}>{STATUS.map((s) => <option key={s} value={s}>{NOME_STATUS[s]}</option>)}</select>
              </label>
              <p className="pn-dica">Entregue dá baixa nas peças prontas marcadas. Voltar o status ou cancelar devolve ao estoque.</p>
            </Form>
          </section>

          <section className="pn-cartao">
            <h2>Estoque</h2>
            <p className="cinza" style={{ marginBottom: 10 }}>
              {marcados.length ? `${marcados.length} ${marcados.length === 1 ? "item sai" : "itens saem"} das peças prontas ao entregar.` : "Nenhum item marcado para sair das peças prontas."}
              {p.baixaFeita && movs.some((m) => m.motivo === "venda") ? " Baixa feita." : ""}
            </p>
            {p.baixaFeita && movs.some((m) => m.motivo === "venda") ? (
              <BotaoAcao acao={baixaManual} texto="Desfazer baixa" perigo confirmar="Devolver as peças deste pedido ao estoque?" dados={{ codigo: p.codigo, fazer: "desfazer" }} />
            ) : p.status === "entregue" && marcados.length ? (
              <BotaoAcao acao={baixaManual} texto="Dar baixa agora" dados={{ codigo: p.codigo, fazer: "dar" }} />
            ) : null}
            {movs.length ? (
              <ul className="pn-lista" style={{ marginTop: 10 }}>
                {movs.map((m) => (
                  <li key={m.id}><span>{m.nome}{m.variante ? ` ${m.variante}` : ""}<br /><span className="cinza">{MOTIVOS[m.motivo as keyof typeof MOTIVOS] ?? m.motivo} · {m.autor} · {dataHoraBr(m.quando)}</span></span><b className={m.delta < 0 ? "pn-erro" : "pn-ok"}>{m.delta > 0 ? "+" : ""}{m.delta} {m.unidade}</b></li>
                ))}
              </ul>
            ) : null}
            {gastaveis.length ? (
              <details className="pn-abrir" style={{ marginTop: 12 }}>
                <summary>Lançar filamento ou insumo gasto</summary>
                <Form acao={gastarNoPedido} botao="Lançar gasto" limpar>
                  <input type="hidden" name="codigo" value={p.codigo} />
                  <div className="pn-campos">
                    <label>Item
                      <select name="itemId" required defaultValue="">
                        <option value="" disabled>Escolha…</option>
                        {gastaveis.map((g) => <option key={g.id} value={g.id}>{g.nome}{g.variante ? ` · ${g.variante}` : ""} ({g.saldo} {g.unidade})</option>)}
                      </select>
                    </label>
                    <label>Quantidade<small>gramas no filamento{gramas ? ` (sugestão: ${gramas} g)` : ""}</small><input name="qtd" inputMode="numeric" required defaultValue={gramas || undefined} /></label>
                  </div>
                </Form>
              </details>
            ) : <p className="pn-dica" style={{ marginTop: 10 }}>Cadastre filamento e insumos em <Link href="/painel/estoque">Estoque</Link> para lançar o gasto por pedido.</p>}
          </section>

          <section className="pn-cartao">
            <h2>Apagar</h2>
            <p className="pn-dica" style={{ marginBottom: 10 }}>Só para pedido lançado por engano e sem pagamento. Pedido que não vai acontecer: mude para Cancelado.</p>
            <BotaoAcao acao={apagarPedido} texto="Apagar pedido" perigo confirmar={`Apagar o pedido ${p.codigo}? Isso não tem volta.`} dados={{ codigo: p.codigo }} />
          </section>
        </div>
      </div>
    </main>
  );
}
