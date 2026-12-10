import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CamposCliente } from "@/components/painel/CamposCliente";
import { BotaoAcao, Form } from "@/components/painel/Form";
import { anotacao, cliente, endereco, logo, pedido, user } from "@/db/schema";
import { exigirSocio } from "@/lib/admin";
import { ehAdmin } from "@/lib/auth";
import { NOME_SITUACAO, reais } from "@/lib/dinheiro";
import { NOMES_ORIGEM, TIPOS_NOTA } from "@/lib/nomes";
import { contas, dataBr, dataHoraBr, diaBr, hojeBr, pagoDoPedido, zapPara } from "@/lib/painel";
import { NOME_STATUS } from "@/lib/pedidos";
import { anotarCliente, apagarCliente, bloquearConta, marcarRetorno, salvarCliente, senhaProvisoria } from "../../../acoes/clientes";

type P = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Cliente" };

export default async function FichaCliente({ params }: P) {
  const { id } = await params;
  const eu = await exigirSocio(`/painel/clientes/${id}`);
  const { db } = eu;
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) notFound();
  const [c] = await db.select().from(cliente).where(eq(cliente.id, n)).limit(1);
  if (!c) notFound();
  const [conta, end, logos, pedidos, notas] = await Promise.all([
    c.userId ? db.select().from(user).where(eq(user.id, c.userId)).limit(1).then((r) => r[0] ?? null) : Promise.resolve(null),
    c.userId ? db.select().from(endereco).where(eq(endereco.userId, c.userId)).limit(1).then((r) => r[0] ?? null) : Promise.resolve(null),
    c.userId ? db.select({ id: logo.id, nome: logo.nome, tamanho: logo.tamanho, criadoEm: logo.criadoEm }).from(logo).where(eq(logo.userId, c.userId)).orderBy(desc(logo.criadoEm)) : Promise.resolve([]),
    db.select({ id: pedido.id, codigo: pedido.codigo, status: pedido.status, itens: pedido.itens, valorCentavos: pedido.valorCentavos, descontoCentavos: pedido.descontoCentavos, freteCentavos: pedido.freteCentavos, criadoEm: pedido.criadoEm, pago: pagoDoPedido })
      .from(pedido).where(eq(pedido.clienteId, c.id)).orderBy(desc(pedido.criadoEm)),
    db.select().from(anotacao).where(eq(anotacao.clienteId, c.id)).orderBy(desc(anotacao.criadoEm)).limit(100),
  ]);
  const ps = pedidos.map((p) => ({ ...p, ...contas({ itens: p.itens, descontoCentavos: p.descontoCentavos, freteCentavos: p.freteCentavos, valorCentavos: p.valorCentavos, pagoCentavos: p.pago }) }));
  const gasto = ps.reduce((s, p) => s + p.pago, 0);
  const validos = ps.filter((p) => p.status !== "cancelado");
  const zap = zapPara(c.telefone, `Oi, ${c.nome.split(" ")[0]}! Aqui é o ${eu.primeiroNome}, da 3D Ecoville.`);
  const hoje = hojeBr();
  const contaSocio = conta ? ehAdmin(conta) : false;

  return (
    <main>
      <Link className="pn-voltar" href="/painel/clientes">← Clientes</Link>
      <header className="pn-cab">
        <div>
          <p className="mono">Cliente desde {dataBr(c.criadoEm)} · {NOMES_ORIGEM[c.origem]}{c.criadoPor ? ` · cadastro de ${c.criadoPor}` : ""}</p>
          <h1 className="pn-tit">{c.nome}</h1>
          <p className="pn-sub">{[c.empresa, c.telefone, c.email].filter(Boolean).join(" · ") || "Sem contato cadastrado"}</p>
          <p style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
            {c.teste ? <span className="pn-chip teste neutro">teste: fora dos números</span> : null}
            {conta ? <span className="pn-chip neutro">{conta.banned ? "conta bloqueada" : "conta no site"}</span> : null}
            {c.tags.map((t) => <Link key={t} className="pn-chip neutro" href={`/painel/clientes?tag=${encodeURIComponent(t)}`}>{t}</Link>)}
          </p>
        </div>
        <div className="pn-acoes">
          {zap ? <a className="pn-link-botao zap" href={zap} target="_blank" rel="noopener">WhatsApp</a> : null}
          <Link className="pn-link-botao" href={`/painel/pedidos/novo?cliente=${c.id}`}>+ Pedido</Link>
        </div>
      </header>

      <div className="pn-nums">
        <div className="pn-num"><span>Total pago</span><b>{reais(gasto)}</b></div>
        <div className="pn-num"><span>Pedidos</span><b>{validos.length}</b><small>{ps.length - validos.length ? `${ps.length - validos.length} cancelado(s)` : "sem cancelados"}</small></div>
        <div className="pn-num"><span>Ticket médio</span><b>{validos.length && gasto ? reais(Math.round(gasto / validos.length)) : "—"}</b></div>
        <div className={c.proximoContato && c.proximoContato <= hoje ? "pn-num alerta" : "pn-num"}><span>Próximo contato</span><b>{c.proximoContato ? diaBr(c.proximoContato) : "—"}</b><small>{c.proximoMotivo ?? "nenhum marcado"}</small></div>
      </div>

      <div className="pn-grade-2">
        <div style={{ display: "grid", gap: 16 }}>
          <section className="pn-cartao">
            <div className="pn-cartao-topo"><h2>Pedidos</h2><Link className="cinza" href={`/painel/pedidos/novo?cliente=${c.id}`}>+ Pedido</Link></div>
            {ps.length ? (
              <ul className="pn-lista" style={{ ["--cols" as string]: "minmax(0,1fr) auto" }}>
                {ps.map((p) => (
                  <li key={p.id}>
                    <Link className="pn-linha" href={`/painel/pedidos/${p.codigo}`}>
                      <span className="cod mono">{p.codigo}</span> · <span className="cinza">{dataBr(p.criadoEm)}</span><br />
                      <span className="cinza">{p.itens.map((i) => `${i.qtd}× ${i.titulo}`).join(", ")}</span>
                    </Link>
                    <span style={{ display: "grid", gap: 4, justifyItems: "end" }}>
                      <b>{p.total != null ? reais(p.total) : "—"}</b>
                      <span style={{ display: "flex", gap: 4 }}>
                        <span className={`pn-chip st-${p.status}`}>{NOME_STATUS[p.status]}</span>
                        {p.situacao !== "sem_valor" && p.status !== "cancelado" ? <span className={`pn-chip sit-${p.situacao}`}>{NOME_SITUACAO[p.situacao]}</span> : null}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : <p className="pn-vazio">Ainda não comprou. <Link href={`/painel/pedidos/novo?cliente=${c.id}`}>Lançar o primeiro pedido</Link></p>}
          </section>

          <section className="pn-cartao">
            <h2>Histórico de contato</h2>
            <Form acao={anotarCliente} botao="Salvar anotação" limpar>
              <input type="hidden" name="id" value={c.id} />
              <div className="pn-campos" style={{ gridTemplateColumns: "minmax(0,160px) minmax(0,1fr)" }}>
                <label>Tipo<select name="tipo" defaultValue="whatsapp">{Object.entries(TIPOS_NOTA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                <label>Anotação<textarea name="texto" required maxLength={2000} rows={2} placeholder="ex.: Pediu orçamento de 200 chaveiros para março." /></label>
              </div>
            </Form>
            {notas.length ? (
              <ol className="pn-tempo" style={{ marginTop: 16 }}>
                {notas.map((a) => (
                  <li key={a.id}>
                    <b>{TIPOS_NOTA[a.tipo as keyof typeof TIPOS_NOTA] ?? "Nota"}:</b> {a.texto}
                    <div className="quando">{dataHoraBr(a.criadoEm)}{a.autorNome ? ` · ${a.autorNome}` : ""}</div>
                  </li>
                ))}
              </ol>
            ) : <p className="pn-vazio">Nenhuma anotação ainda.</p>}
          </section>

          <section className="pn-cartao">
            <h2>Dados do cliente</h2>
            <Form acao={salvarCliente} botao="Salvar ficha">
              <input type="hidden" name="id" value={c.id} />
              <CamposCliente c={c} />
            </Form>
          </section>
        </div>

        <div style={{ display: "grid", gap: 16 }}>
          <section className="pn-cartao">
            <h2>Retorno</h2>
            {c.proximoContato ? (
              <div style={{ marginBottom: 12 }}>
                <p className={c.proximoContato <= hoje ? "pn-erro" : ""}>Marcado para {diaBr(c.proximoContato)}{c.proximoMotivo ? `: ${c.proximoMotivo}` : ""}</p>
                <BotaoAcao acao={marcarRetorno} texto="Concluir retorno" dados={{ id: c.id, limpar: "1" }} />
              </div>
            ) : null}
            <Form acao={marcarRetorno} botao={c.proximoContato ? "Remarcar" : "Marcar retorno"} limpar>
              <input type="hidden" name="id" value={c.id} />
              <div className="pn-campos">
                <label>Data<input type="date" name="data" required min={hoje} /></label>
                <label>Motivo<input name="motivo" maxLength={200} placeholder="ex.: Mandar orçamento" /></label>
              </div>
            </Form>
          </section>

          <section className="pn-cartao">
            <h2>Conta no site</h2>
            {conta ? (
              contaSocio ? <p className="cinza">Esta conta é de um sócio. Acesso e senha ficam em Equipe.</p> : (
                <div style={{ display: "grid", gap: 12 }}>
                  <p className="cinza">{conta.email} · criada em {dataBr(conta.createdAt)}{conta.banned ? ` · bloqueada${conta.banReason ? `: ${conta.banReason}` : ""}` : ""}</p>
                  <div>
                    <p className="pn-dica" style={{ marginBottom: 8 }}>Esqueceu a senha? Gere uma provisória e mande pelo WhatsApp. O cliente troca em Minha conta.</p>
                    <BotaoAcao acao={senhaProvisoria} texto="Gerar senha provisória" confirmar={`Gerar senha provisória para ${c.nome}? A senha atual deixa de valer.`} dados={{ id: c.id }} />
                  </div>
                  {conta.banned ? (
                    <BotaoAcao acao={bloquearConta} texto="Liberar acesso" dados={{ id: c.id, fazer: "liberar" }} />
                  ) : (
                    <BotaoAcao acao={bloquearConta} texto="Bloquear acesso" perigo confirmar={`Bloquear a conta de ${c.nome}? Ele não consegue mais entrar no site.`} dados={{ id: c.id, fazer: "bloquear" }} />
                  )}
                </div>
              )
            ) : <p className="cinza">Sem conta. Se ele criar uma com o e-mail {c.email ? <b>{c.email}</b> : "da ficha"}, ela liga sozinha a esta ficha.</p>}
          </section>

          {end ? (
            <section className="pn-cartao">
              <h2>Endereço de entrega</h2>
              <p>{end.nome} · {end.telefone}</p>
              <p className="cinza">{end.rua}, {end.numero}{end.complemento ? ` · ${end.complemento}` : ""}<br />{end.bairro} · {end.cidade}/{end.uf} · CEP {end.cep.replace(/(\d{5})(\d{3})/, "$1-$2")}</p>
            </section>
          ) : null}

          {logos.length ? (
            <section className="pn-cartao">
              <h2>Logos enviados</h2>
              <ul className="pn-lista">
                {logos.map((l) => <li key={l.id}><a href={`/api/logo/${l.id}`} target="_blank" rel="noopener">{l.nome}</a><span className="cinza">{Math.round(l.tamanho / 1024)} KB · {dataBr(l.criadoEm)}</span></li>)}
              </ul>
            </section>
          ) : null}

          <section className="pn-cartao">
            <h2>Apagar ficha</h2>
            <p className="pn-dica" style={{ marginBottom: 10 }}>Só para cadastro duplicado ou por engano, sem pedidos.</p>
            <BotaoAcao acao={apagarCliente} texto="Apagar ficha" perigo confirmar={`Apagar a ficha de ${c.nome}?`} dados={{ id: c.id }} />
          </section>
        </div>
      </div>
    </main>
  );
}
