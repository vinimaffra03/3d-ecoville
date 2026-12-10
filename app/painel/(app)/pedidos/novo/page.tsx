import { desc } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { EditorPedido } from "@/components/painel/EditorPedido";
import { EscolherCliente, OpcoesOrigem } from "@/components/painel/EscolherCliente";
import { Form } from "@/components/painel/Form";
import { cliente } from "@/db/schema";
import { exigirSocio } from "@/lib/admin";
import { NOMES_ENTREGA } from "@/lib/nomes";
import { catalogoDoEditor } from "@/lib/painel-dados";
import { criarPedidoPainel } from "../../../acoes/pedidos";

export const metadata: Metadata = { title: "Novo pedido" };

export default async function NovoPedido({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  const { cliente: cli } = await searchParams;
  const eu = await exigirSocio("/painel/pedidos/novo");
  const [clientes, catalogo] = await Promise.all([
    eu.db.select({ id: cliente.id, nome: cliente.nome, telefone: cliente.telefone, email: cliente.email }).from(cliente).orderBy(desc(cliente.atualizadoEm)).limit(2000),
    catalogoDoEditor(eu.db),
  ]);
  const inicial = Number(cli) || null;
  return (
    <main>
      <Link className="pn-voltar" href="/painel/pedidos">← Pedidos</Link>
      <header className="pn-cab"><div><p className="mono">Vendas</p><h1 className="pn-tit">Novo pedido</h1><p className="pn-sub">Para pedido do WhatsApp, do Instagram ou do balcão. Item sem preço fica como orçamento até você colocar o valor.</p></div></header>
      <Form acao={criarPedidoPainel} botao="Criar pedido">
        <section className="pn-cartao">
          <h2>Cliente</h2>
          <EscolherCliente clientes={clientes} inicial={inicial} />
        </section>
        <section className="pn-cartao">
          <h2>Itens e valores</h2>
          <EditorPedido catalogo={catalogo} />
        </section>
        <section className="pn-cartao">
          <h2>Entrega e combinados</h2>
          <div className="pn-campos tres">
            <label>Situação inicial
              <select name="status" defaultValue="orcamento">
                <option value="orcamento">Orçamento (ainda sem valor fechado)</option>
                <option value="aguardando_pagamento">Aguardando pagamento</option>
                <option value="pago">Confirmado (já pagou ou deu sinal)</option>
              </select>
            </label>
            <label>Veio de<OpcoesOrigem /></label>
            <label>Entrega
              <select name="entrega" defaultValue="combinar">{Object.entries(NOMES_ENTREGA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </label>
            <label>Prazo combinado<input type="date" name="prazo" /></label>
            <label className="largo">Recado para o cliente<small>aparece na área do cliente no site</small><textarea name="obsCliente" maxLength={2000} placeholder="ex.: Logo na frente, nome atrás. Retirada no Ecoville." /></label>
            <label className="largo">Nota interna<small>só os sócios veem</small><textarea name="notaInterna" maxLength={2000} placeholder="ex.: Usar PLA silk; cliente indicado pelo João." /></label>
          </div>
          <p className="pn-dica">Pagamento entra na tela do pedido, depois de criado (sinal, parcela ou total).</p>
        </section>
      </Form>
    </main>
  );
}
