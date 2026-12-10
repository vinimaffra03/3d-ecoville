import { asc, desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CamposEstoque, CamposMovimento } from "@/components/painel/CamposEstoque";
import { BotaoAcao, Form } from "@/components/painel/Form";
import { estoqueItem, estoqueMov, pedido, produto } from "@/db/schema";
import { exigirSocio } from "@/lib/admin";
import { custoFilamento, reais } from "@/lib/dinheiro";
import { MOTIVOS } from "@/lib/estoque";
import { NOMES_TIPO, qtdTexto } from "@/lib/estoque-formato";
import { dataHoraBr } from "@/lib/painel";
import { apagarItem, ativarItem, movimentar, salvarItem } from "../../../acoes/estoque";

export const metadata: Metadata = { title: "Item de estoque" };

export default async function Item({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const eu = await exigirSocio(`/painel/estoque/${id}`);
  const [it] = Number(id) ? await eu.db.select().from(estoqueItem).where(eq(estoqueItem.id, Number(id))).limit(1) : [];
  if (!it) notFound();
  const [movs, produtos] = await Promise.all([
    eu.db.select({ m: estoqueMov, codigo: pedido.codigo }).from(estoqueMov).leftJoin(pedido, eq(pedido.id, estoqueMov.pedidoId)).where(eq(estoqueMov.itemId, it.id)).orderBy(desc(estoqueMov.criadoEm)).limit(300),
    eu.db.select({ id: produto.id, nome: produto.nome }).from(produto).orderBy(asc(produto.nome)),
  ]);
  const baixo = it.minimo > 0 && it.saldo <= it.minimo;
  const valor = it.custoCentavos != null && it.saldo > 0 ? (it.unidade === "g" ? custoFilamento(it.saldo, it.custoCentavos) : it.saldo * it.custoCentavos) : null;
  return (
    <main>
      <Link className="pn-voltar" href="/painel/estoque">← Estoque</Link>
      <header className="pn-cab">
        <div>
          <p className="mono">{NOMES_TIPO[it.tipo]}{it.material ? ` · ${it.material}` : ""}{it.local ? ` · ${it.local}` : ""}</p>
          <h1 className="pn-tit">{it.nome}{it.variante ? ` · ${it.variante}` : ""}</h1>
          {!it.ativo ? <p style={{ marginTop: 8 }}><span className="pn-chip neutro">desativado</span></p> : null}
        </div>
        <div className="pn-acoes">
          <BotaoAcao acao={ativarItem} texto={it.ativo ? "Desativar" : "Reativar"} perigo={it.ativo} dados={{ id: it.id, fazer: it.ativo ? "desativar" : "ativar" }} />
        </div>
      </header>
      <div className="pn-nums">
        <div className={baixo ? "pn-num alerta" : "pn-num"}><span>Saldo</span><b>{qtdTexto(it.saldo, it.unidade)}</b><small>{baixo ? "no mínimo: repor" : it.minimo ? `mínimo ${qtdTexto(it.minimo, it.unidade)}` : "sem mínimo"}</small></div>
        <div className="pn-num"><span>Custo</span><b>{it.custoCentavos != null ? reais(it.custoCentavos) : "—"}</b><small>{it.unidade === "g" ? "por quilo" : "por unidade"}</small></div>
        <div className="pn-num"><span>Valor parado</span><b>{valor != null ? reais(valor) : "—"}</b><small>saldo × custo</small></div>
      </div>
      <div className="pn-grade-2">
        <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
          <section className="pn-cartao">
            <h2>Lançar movimento</h2>
            <Form acao={movimentar} botao="Lançar" limpar><CamposMovimento itemId={it.id} /></Form>
          </section>
          <section className="pn-cartao">
            <h2>Histórico</h2>
            {movs.length ? (
              <ul className="pn-lista">
                {movs.map(({ m, codigo }) => (
                  <li key={m.id}>
                    <span>
                      {MOTIVOS[m.motivo as keyof typeof MOTIVOS] ?? m.motivo}{codigo ? <> · <Link href={`/painel/pedidos/${codigo}`}>{codigo}</Link></> : null}
                      <br /><span className="cinza">{dataHoraBr(m.criadoEm)} · {m.autorNome ?? "sistema"}{m.obs && m.obs !== codigo ? ` · ${m.obs}` : ""}</span>
                    </span>
                    <b className={m.delta < 0 ? "pn-erro" : "pn-ok"}>{m.delta > 0 ? "+" : "−"}{qtdTexto(Math.abs(m.delta), it.unidade)}</b>
                  </li>
                ))}
              </ul>
            ) : <p className="pn-vazio">Nenhum movimento ainda.</p>}
          </section>
        </div>
        <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
          <section className="pn-cartao">
            <h2>Dados do item</h2>
            <Form acao={salvarItem} botao="Salvar item">
              <input type="hidden" name="id" value={it.id} />
              <CamposEstoque it={it} produtos={produtos} />
            </Form>
          </section>
          <section className="pn-cartao">
            <h2>Apagar</h2>
            <p className="pn-dica" style={{ marginBottom: 10 }}>Só para cadastro errado, sem pedidos. Item com histórico: desative.</p>
            <BotaoAcao acao={apagarItem} texto="Apagar item" perigo confirmar={`Apagar ${it.nome}? O histórico dele some junto.`} dados={{ id: it.id }} />
          </section>
        </div>
      </div>
    </main>
  );
}
