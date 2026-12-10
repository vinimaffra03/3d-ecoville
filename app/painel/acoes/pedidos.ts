"use server";
import { and, eq, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import {
  cliente, cobranca, ENTREGAS, estoqueItem, FORMAS, ORIGENS, pagamento, pedido, pedidoEvento, STATUS,
  type Entrega, type Forma, type ItemPedido, type Origem, type Status,
} from "@/db/schema";
import { conflito, registrar, socioDaAcao, type Resultado, type Socio } from "@/lib/admin";
import { normalizaCodigo } from "@/lib/cupom";
import { conferirCupom } from "@/lib/cupom-banco";
import { centavosDeTexto, reais, total as totalItens } from "@/lib/dinheiro";
import { darBaixa, desfazerBaixa, lancar } from "@/lib/estoque";
import { criarLink, handleValido, nsuDoLink } from "@/lib/infinitepay";
import { loja } from "@/lib/loja";
import { pagoDoPedido } from "@/lib/painel";
import { SITE_URL } from "@/data/site";
import { NOME_STATUS } from "@/lib/pedidos";

// Ações dos pedidos no painel. Toda ação confere o sócio, grava a linha do tempo e a atividade.

const txt = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const opcional = (f: FormData, k: string, max = 2000) => txt(f, k, max) || null;
const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const novoCodigo = () => "3E-" + Array.from(crypto.getRandomValues(new Uint8Array(6)), (x) => LETRAS[x % LETRAS.length]).join("");
const dataOk = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

/** Lê os itens que o editor manda em JSON e confere cada campo. */
function lerItens(f: FormData): ItemPedido[] | string {
  let bruto: unknown;
  try {
    bruto = JSON.parse(String(f.get("itens") ?? "[]"));
  } catch {
    return "Itens inválidos. Recarregue a página.";
  }
  if (!Array.isArray(bruto) || !bruto.length) return "Coloque pelo menos um item.";
  if (bruto.length > 60) return "No máximo 60 itens por pedido.";
  const itens: ItemPedido[] = [];
  for (const b of bruto as Record<string, unknown>[]) {
    const titulo = String(b.titulo ?? "").trim().slice(0, 120);
    const qtd = Math.round(Number(b.qtd));
    const preco = b.precoCentavos == null || b.precoCentavos === "" ? null : Math.round(Number(b.precoCentavos));
    if (!titulo) return "Todo item precisa de um nome.";
    if (!Number.isFinite(qtd) || qtd < 1 || qtd > 99999) return `Quantidade inválida em "${titulo}".`;
    if (preco != null && (!Number.isFinite(preco) || preco < 0 || preco > 100_000_000)) return `Preço inválido em "${titulo}".`;
    itens.push({
      peca: String(b.peca ?? "sob-medida").slice(0, 80) || "sob-medida",
      titulo,
      cor: String(b.cor ?? "").trim().slice(0, 40) || undefined,
      qtd,
      precoCentavos: preco,
      estoque: Boolean(b.estoque),
    });
  }
  return itens;
}

function lerDinheiro(f: FormData, k: string, nome: string): number | string {
  const v = centavosDeTexto(txt(f, k, 20));
  if (v == null) return 0;
  if (Number.isNaN(v)) return `${nome}: valor inválido.`;
  return v;
}

const escolha = <T extends string>(lista: readonly T[], v: string, padrao: T): T => ((lista as readonly string[]).includes(v) ? (v as T) : padrao);

async function evento(eu: Socio, pedidoId: number, tipo: string, texto: string, publico = false) {
  await eu.db.insert(pedidoEvento).values({ pedidoId, tipo, texto, publico, autorId: eu.id, autorNome: eu.primeiroNome });
}

async function valores(eu: Socio, f: FormData, itens: ItemPedido[], clienteId: number | null, pedidoId?: number, cupomAntes?: string | null) {
  const desconto = lerDinheiro(f, "desconto", "Desconto");
  const frete = lerDinheiro(f, "frete", "Frete");
  if (typeof desconto === "string") return desconto;
  if (typeof frete === "string") return frete;
  const codigo = txt(f, "cupom", 40);
  let descontoCupom = 0;
  let cupomOk: string | null = null;
  if (codigo) {
    const r = await conferirCupom(eu.db, codigo, itens, clienteId, pedidoId, { manter: Boolean(cupomAntes) && normalizaCodigo(codigo) === cupomAntes });
    if (!r.ok) return r.msg;
    descontoCupom = r.descontoCentavos;
    cupomOk = r.codigo;
  }
  const descontoTotal = desconto + descontoCupom;
  return { descontoCentavos: descontoTotal, freteCentavos: frete, cupom: cupomOk, valorCentavos: totalItens(itens, descontoTotal, frete) };
}

/** Cliente escolhido na lista, ou um novo com nome e telefone. */
async function clienteDoForm(eu: Socio, f: FormData): Promise<number | string> {
  const id = Number(txt(f, "clienteId", 12));
  if (id > 0) {
    const [c] = await eu.db.select({ id: cliente.id }).from(cliente).where(eq(cliente.id, id)).limit(1);
    return c ? c.id : "Cliente não encontrado.";
  }
  const nome = txt(f, "novoNome", 120);
  const telefone = txt(f, "novoTelefone", 30);
  const email = txt(f, "novoEmail", 160).toLowerCase() || null;
  if (nome.length < 2) return "Escolha um cliente ou escreva o nome do cliente novo.";
  if (telefone && telefone.replace(/\D/g, "").length < 10) return "Telefone do cliente com DDD.";
  const [c] = await eu.db
    .insert(cliente)
    .values({ nome, telefone: telefone || null, email, origem: escolha(ORIGENS, txt(f, "origem", 20), "whatsapp"), criadoPor: eu.primeiroNome })
    .returning({ id: cliente.id });
  await registrar(eu, "cadastrou o cliente", nome);
  return c.id;
}

/** Pedido feito pelo sócio (WhatsApp, balcão, feira…). */
export async function criarPedidoPainel(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const itens = lerItens(f);
  if (typeof itens === "string") return { ok: false, msg: itens };
  const cli = await clienteDoForm(eu, f);
  if (typeof cli === "string") return { ok: false, msg: cli };
  const v = await valores(eu, f, itens, cli);
  if (typeof v === "string") return { ok: false, msg: v };
  const status = escolha(["orcamento", "aguardando_pagamento", "pago"] as const, txt(f, "status", 30), "orcamento");
  const dados = {
    clienteId: cli,
    itens,
    status: status as Status,
    ...v,
    origem: escolha(ORIGENS, txt(f, "origem", 20), "whatsapp") as Origem,
    entrega: escolha(ENTREGAS, txt(f, "entrega", 20), "combinar") as Entrega,
    prazo: dataOk(txt(f, "prazo", 10)),
    obsCliente: opcional(f, "obsCliente"),
    notaInterna: opcional(f, "notaInterna"),
    confirmadoEm: status === "pago" ? new Date() : null,
    atualizadoPor: eu.primeiroNome,
  };
  const [u] = await eu.db.select({ userId: cliente.userId }).from(cliente).where(eq(cliente.id, cli)).limit(1);
  for (let tentativa = 0; tentativa < 4; tentativa++) {
    const codigo = novoCodigo();
    const r = await eu.db.insert(pedido).values({ codigo, userId: u?.userId ?? null, ...dados }).onConflictDoNothing().returning({ id: pedido.id });
    if (!r.length) continue;
    await evento(eu, r[0].id, "criado", `Pedido criado no painel por ${eu.primeiroNome} (${NOME_STATUS[status]}).`, true);
    if (v.cupom) await evento(eu, r[0].id, "cupom", `Cupom ${v.cupom} aplicado.`);
    await registrar(eu, "criou o pedido", codigo, v.valorCentavos != null ? reais(v.valorCentavos) : "sem valor");
    revalidatePath("/painel", "layout");
    return { ok: true, msg: "Pedido criado.", volta: `/painel/pedidos/${codigo}` };
  }
  return { ok: false, msg: "Não consegui gerar o código. Tente de novo." };
}

async function pedidoDoForm(eu: Socio, f: FormData) {
  const codigo = txt(f, "codigo", 20);
  const [p] = await eu.db.select().from(pedido).where(eq(pedido.codigo, codigo)).limit(1);
  return p ?? null;
}

/** Itens, valores, prazo, entrega e observações. Confere se outro sócio salvou antes. */
export async function salvarPedido(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const p = await pedidoDoForm(eu, f);
  if (!p) return { ok: false, msg: "Pedido não encontrado." };
  const c = conflito(txt(f, "versao", 40), p.atualizadoEm, p.atualizadoPor);
  if (c) return c;
  const itens = lerItens(f);
  if (typeof itens === "string") return { ok: false, msg: itens };
  const v = await valores(eu, f, itens, p.clienteId, p.id, p.cupom);
  if (typeof v === "string") return { ok: false, msg: v };
  const antes = p.valorCentavos;
  await eu.db
    .update(pedido)
    .set({
      itens,
      ...v,
      origem: escolha(ORIGENS, txt(f, "origem", 20), p.origem),
      entrega: escolha(ENTREGAS, txt(f, "entrega", 20), p.entrega),
      prazo: dataOk(txt(f, "prazo", 10)),
      obsCliente: opcional(f, "obsCliente"),
      notaInterna: opcional(f, "notaInterna"),
      nf: opcional(f, "nf", 60),
      atualizadoEm: new Date(),
      atualizadoPor: eu.primeiroNome,
    })
    .where(eq(pedido.id, p.id));
  const mudouValor = antes !== v.valorCentavos;
  await evento(eu, p.id, "editado", mudouValor ? `Valores atualizados: ${v.valorCentavos != null ? reais(v.valorCentavos) : "sem valor"}.` : "Pedido editado.", mudouValor);
  await registrar(eu, "editou o pedido", p.codigo, mudouValor && v.valorCentavos != null ? `total ${reais(v.valorCentavos)}` : null);
  revalidatePath(`/painel/pedidos/${p.codigo}`);
  return { ok: true, msg: "Pedido salvo." };
}

/** Muda o status. Entregue dá baixa no estoque; voltar ou cancelar desfaz a baixa. */
export async function mudarStatus(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const p = await pedidoDoForm(eu, f);
  if (!p) return { ok: false, msg: "Pedido não encontrado." };
  const novo = escolha(STATUS, txt(f, "status", 30), p.status);
  if (novo === p.status) return { ok: true, msg: "Já está neste status." };
  const agora = new Date();
  await eu.db
    .update(pedido)
    .set({
      status: novo,
      confirmadoEm: novo === "pago" && !p.confirmadoEm ? agora : p.confirmadoEm,
      entregueEm: novo === "entregue" ? agora : null,
      atualizadoEm: agora,
      atualizadoPor: eu.primeiroNome,
    })
    .where(eq(pedido.id, p.id));
  await evento(eu, p.id, "status", `${NOME_STATUS[p.status]} → ${NOME_STATUS[novo]}`, true);
  let extra = "";
  if (novo === "entregue" && !p.baixaFeita) {
    const b = await darBaixa(eu.db, p, eu);
    if (b.saiu.length) {
      await evento(eu, p.id, "estoque", `Baixa no estoque: ${b.saiu.join(", ")}.`);
      extra = ` Baixa no estoque: ${b.saiu.join(", ")}.`;
    }
    if (b.semCadastro.length) extra += ` Sem cadastro no estoque: ${b.semCadastro.join(", ")}.`;
  } else if (p.baixaFeita && novo !== "entregue") {
    const n = await desfazerBaixa(eu.db, p, eu);
    if (n) {
      await evento(eu, p.id, "estoque", `Baixa desfeita: ${n} ${n === 1 ? "peça voltou" : "peças voltaram"} ao estoque.`);
      extra = ` ${n} ${n === 1 ? "peça voltou" : "peças voltaram"} ao estoque.`;
    }
  }
  await registrar(eu, `mudou para ${NOME_STATUS[novo]} o pedido`, p.codigo);
  revalidatePath("/painel", "layout");
  return { ok: true, msg: `Status: ${NOME_STATUS[novo]}.${extra}` };
}

/** Pagamento recebido (sinal, parcela ou total). O primeiro pagamento confirma o pedido. */
export async function registrarPagamento(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const p = await pedidoDoForm(eu, f);
  if (!p) return { ok: false, msg: "Pedido não encontrado." };
  const valor = centavosDeTexto(txt(f, "valor", 20));
  const taxa = centavosDeTexto(txt(f, "taxa", 20)) ?? 0;
  if (!valor || Number.isNaN(valor)) return { ok: false, msg: "Coloque o valor recebido." };
  if (Number.isNaN(taxa) || taxa > valor) return { ok: false, msg: "Taxa inválida." };
  const forma = escolha(FORMAS, txt(f, "forma", 20), "pix") as Forma;
  const parcelas = Math.min(Math.max(Math.round(Number(txt(f, "parcelas", 3)) || 1), 1), 24);
  const dia = dataOk(txt(f, "data", 10));
  const pagoEm = dia ? new Date(`${dia}T12:00:00-03:00`) : new Date();
  await eu.db.insert(pagamento).values({ pedidoId: p.id, valorCentavos: valor, taxaCentavos: taxa, forma, parcelas, pagoEm, obs: opcional(f, "obs", 300), autorId: eu.id, autorNome: eu.primeiroNome });
  const [{ pago }] = await eu.db.select({ pago: pagoDoPedido }).from(pedido).where(eq(pedido.id, p.id));
  await evento(eu, p.id, "pagamento", `Pagamento de ${reais(valor)} (${forma}). Total pago: ${reais(pago)}.`, true);
  let msg = `Pagamento de ${reais(valor)} registrado.`;
  if (p.status === "orcamento" || p.status === "aguardando_pagamento") {
    await eu.db.update(pedido).set({ status: "pago", confirmadoEm: new Date(), atualizadoEm: new Date(), atualizadoPor: eu.primeiroNome }).where(eq(pedido.id, p.id));
    await evento(eu, p.id, "status", `${NOME_STATUS[p.status]} → ${NOME_STATUS.pago}`, true);
    msg += " Pedido confirmado.";
  }
  await registrar(eu, "registrou pagamento do pedido", p.codigo, reais(valor));
  revalidatePath("/painel", "layout");
  return { ok: true, msg };
}

export async function apagarPagamento(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const p = await pedidoDoForm(eu, f);
  const id = Number(txt(f, "id", 12));
  if (!p || !id) return { ok: false, msg: "Pagamento não encontrado." };
  const [pg] = await eu.db.delete(pagamento).where(and(eq(pagamento.id, id), eq(pagamento.pedidoId, p.id))).returning();
  if (!pg) return { ok: false, msg: "Pagamento não encontrado." };
  await evento(eu, p.id, "pagamento", `Pagamento de ${reais(pg.valorCentavos)} apagado por ${eu.primeiroNome}.`);
  await registrar(eu, "apagou um pagamento do pedido", p.codigo, reais(pg.valorCentavos));
  revalidatePath("/painel", "layout");
  return { ok: true, msg: "Pagamento apagado." };
}

/** Nota na linha do tempo; marcada como pública, o cliente vê na área dele. */
export async function anotarPedido(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const p = await pedidoDoForm(eu, f);
  const texto = txt(f, "texto", 1000);
  if (!p) return { ok: false, msg: "Pedido não encontrado." };
  if (!texto) return { ok: false, msg: "Escreva a nota." };
  const publico = f.get("publico") === "on";
  await evento(eu, p.id, "nota", texto, publico);
  await registrar(eu, publico ? "mandou recado no pedido" : "anotou no pedido", p.codigo);
  revalidatePath(`/painel/pedidos/${p.codigo}`);
  return { ok: true, msg: publico ? "Recado salvo: o cliente vê na área dele." : "Nota interna salva." };
}

/** Baixa manual (pedido entregue sem baixa) ou desfazer baixa. */
export async function baixaManual(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const p = await pedidoDoForm(eu, f);
  if (!p) return { ok: false, msg: "Pedido não encontrado." };
  if (txt(f, "fazer", 10) === "desfazer") {
    const n = await desfazerBaixa(eu.db, p, eu);
    await evento(eu, p.id, "estoque", `Baixa desfeita: ${n} ${n === 1 ? "peça voltou" : "peças voltaram"} ao estoque.`);
    await registrar(eu, "desfez a baixa do pedido", p.codigo);
    revalidatePath("/painel", "layout");
    return { ok: true, msg: n ? `${n} ${n === 1 ? "peça voltou" : "peças voltaram"} ao estoque.` : "Nada para devolver." };
  }
  const b = await darBaixa(eu.db, p, eu);
  if (b.saiu.length) await evento(eu, p.id, "estoque", `Baixa no estoque: ${b.saiu.join(", ")}.`);
  await registrar(eu, "deu baixa no estoque do pedido", p.codigo);
  revalidatePath("/painel", "layout");
  return { ok: true, msg: (b.saiu.length ? `Saiu: ${b.saiu.join(", ")}.` : "Nenhum item marcado para sair do estoque.") + (b.semCadastro.length ? ` Sem cadastro: ${b.semCadastro.join(", ")}.` : "") };
}

/** Filamento ou insumo gasto no pedido (sai do estoque com o código do pedido). */
export async function gastarNoPedido(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const p = await pedidoDoForm(eu, f);
  const itemId = Number(txt(f, "itemId", 12));
  const qtd = Math.round(Number(txt(f, "qtd", 10).replace(",", ".")));
  if (!p) return { ok: false, msg: "Pedido não encontrado." };
  if (!itemId) return { ok: false, msg: "Escolha o filamento ou insumo." };
  if (!Number.isFinite(qtd) || qtd <= 0 || qtd > 1_000_000) return { ok: false, msg: "Quantidade inválida." };
  const [it] = await eu.db.select().from(estoqueItem).where(eq(estoqueItem.id, itemId)).limit(1);
  if (!it) return { ok: false, msg: "Item do estoque não encontrado." };
  await lancar(eu.db, it.id, -qtd, "uso", eu, { pedidoId: p.id, obs: p.codigo });
  const desc = `${qtd} ${it.unidade} de ${it.nome}${it.variante ? ` ${it.variante}` : ""}`;
  await evento(eu, p.id, "estoque", `Gasto: ${desc}.`);
  await registrar(eu, "lançou gasto no pedido", p.codigo, desc);
  revalidatePath("/painel", "layout");
  return { ok: true, msg: `Lançado: ${desc}.` };
}

/** Apaga o pedido. Só sem pagamento registrado (com pagamento, use Cancelado). */
export async function apagarPedido(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const p = await pedidoDoForm(eu, f);
  if (!p) return { ok: false, msg: "Pedido não encontrado." };
  const [{ n }] = await eu.db.select({ n: sql<number>`count(*)::int` }).from(pagamento).where(eq(pagamento.pedidoId, p.id));
  if (n) return { ok: false, msg: "Este pedido tem pagamento. Mude para Cancelado em vez de apagar." };
  if (p.baixaFeita) await desfazerBaixa(eu.db, p, eu);
  await eu.db.delete(pedido).where(eq(pedido.id, p.id));
  await registrar(eu, "apagou o pedido", p.codigo);
  revalidatePath("/painel", "layout");
  return { ok: true, msg: "Pedido apagado.", volta: "/painel/pedidos" };
}

/** Endereço do site para a volta e o aviso do checkout: o oficial em produção; o da própria página nas prévias. */
async function enderecoDoSite() {
  if (process.env.VERCEL_ENV === "production") return SITE_URL;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  return host ? `${h.get("x-forwarded-proto") ?? "https"}://${host}` : SITE_URL;
}

/** Link de pagamento da InfinitePay (Pix ou cartão) para o restante, um sinal de 50% ou outro valor. */
export async function gerarLink(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const p = await pedidoDoForm(eu, f);
  if (!p) return { ok: false, msg: "Pedido não encontrado." };
  if (p.status === "cancelado") return { ok: false, msg: "Pedido cancelado." };
  const handle = handleValido((await loja()).vendas.infinitepay);
  if (!handle) return { ok: false, msg: "Cadastre a InfiniteTag em Infos do site para gerar links." };
  const total = p.valorCentavos;
  if (total == null) return { ok: false, msg: "Coloque o preço dos itens antes de gerar o link." };
  const [{ pago }] = await eu.db.select({ pago: pagoDoPedido }).from(pedido).where(eq(pedido.id, p.id));
  const falta = Math.max(0, total - pago);
  if (!falta) return { ok: false, msg: "Este pedido já está pago." };
  const tipo = txt(f, "tipo", 10);
  let valor = falta;
  let rotulo = pago ? "restante" : "total";
  if (tipo === "sinal") { valor = Math.min(falta, Math.round(total / 2)); rotulo = "sinal de 50%"; }
  if (tipo === "outro") {
    const v = centavosDeTexto(txt(f, "valor", 20));
    if (!v || Number.isNaN(v)) return { ok: false, msg: "Coloque o valor do link." };
    if (v > falta) return { ok: false, msg: `O link não pode passar do que falta (${reais(falta)}).` };
    valor = v;
    rotulo = "parcial";
  }
  if (valor < 100) return { ok: false, msg: "O valor mínimo do link é R$ 1,00." };
  const [{ n }] = await eu.db.select({ n: sql<number>`count(*)::int` }).from(cobranca).where(eq(cobranca.pedidoId, p.id));
  const nsu = nsuDoLink(p.codigo, n + 1);
  let url: string;
  try {
    url = await criarLink({ handle, nsu, valorCentavos: valor, descricao: `3D Ecoville · pedido ${p.codigo} · ${rotulo}`, site: await enderecoDoSite(), volta: `/pagamento/${p.codigo}` });
  } catch {
    return { ok: false, msg: "A InfinitePay não respondeu. Confira a InfiniteTag em Infos e tente de novo." };
  }
  await eu.db.insert(cobranca).values({ pedidoId: p.id, nsu, valorCentavos: valor, url, autorNome: eu.primeiroNome });
  if (p.status === "orcamento") {
    await eu.db.update(pedido).set({ status: "aguardando_pagamento", atualizadoEm: new Date(), atualizadoPor: eu.primeiroNome }).where(eq(pedido.id, p.id));
    await evento(eu, p.id, "status", `${NOME_STATUS.orcamento} → ${NOME_STATUS.aguardando_pagamento}`, true);
  }
  await evento(eu, p.id, "cobranca", `Link de pagamento de ${reais(valor)} (${rotulo}) gerado.`, true);
  await registrar(eu, "gerou link de pagamento do pedido", p.codigo, reais(valor));
  revalidatePath(`/painel/pedidos/${p.codigo}`);
  return { ok: true, msg: `Link de ${reais(valor)} pronto. Mande ao cliente pelo botão do WhatsApp.` };
}
