"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cliente, endereco, favorito, logo, pedido, pedidoEvento, STATUS, type ItemPedido, type Status } from "@/db/schema";
import { ehAdmin, ligarCliente, sessao } from "@/lib/auth";
import { db } from "@/lib/db";
import { loja } from "@/lib/loja";

// Ações do servidor da área do cliente. Toda ação confere a sessão: sem login, não grava nada.
async function pecaValida(id: string) {
  return (await loja()).pecas.some((p) => p.id === id);
}

async function quem() {
  const s = await sessao();
  return s && db ? { id: s.user.id, nome: s.user.name, email: s.user.email, role: (s.user as { role?: string | null }).role, db } : null;
}

/** Junta os favoritos guardados no aparelho com os da conta e devolve a lista final. */
export async function sincronizarFavoritos(locais: string[]): Promise<string[] | null> {
  const u = await quem();
  if (!u) return null;
  const validos = new Set((await loja()).pecas.map((p) => p.id));
  const novos = [...new Set(locais)].filter((id) => validos.has(id)).slice(0, 50);
  if (novos.length) await u.db.insert(favorito).values(novos.map((pecaId) => ({ userId: u.id, pecaId }))).onConflictDoNothing();
  const linhas = await u.db.select({ p: favorito.pecaId }).from(favorito).where(eq(favorito.userId, u.id));
  return linhas.map((l) => l.p);
}

export async function salvarFavorito(pecaId: string, ligado: boolean): Promise<boolean> {
  const u = await quem();
  if (!u || !(await pecaValida(pecaId))) return false;
  if (ligado) await u.db.insert(favorito).values({ userId: u.id, pecaId }).onConflictDoNothing();
  else await u.db.delete(favorito).where(and(eq(favorito.userId, u.id), eq(favorito.pecaId, pecaId)));
  revalidatePath("/conta");
  return true;
}

const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function novoCodigo() {
  const b = crypto.getRandomValues(new Uint8Array(6));
  return "3E-" + Array.from(b, (x) => LETRAS[x % LETRAS.length]).join("");
}

/** "Comprar agora" com login: grava o pedido como orçamento e devolve o código para a mensagem do WhatsApp. */
export async function criarPedido(item: { peca: string; cor?: string; qtd: number }): Promise<string | null> {
  const u = await quem();
  const p = (await loja()).pecas.find((x) => x.id === item.peca);
  if (!u || !p) return null;
  const qtd = Math.min(Math.max(Math.round(Number(item.qtd) || 1), 1), 999);
  // preço da vitrine (com oferta e preço de lote); sem preço, o pedido entra como orçamento
  const unit = p.preco == null ? null : Math.round((p.lote && qtd >= p.lote.min ? Math.min(p.lote.preco, p.preco) : p.preco) * 100);
  const itens: ItemPedido[] = [{ peca: p.id, titulo: p.nome, cor: item.cor?.slice(0, 40) || undefined, qtd, precoCentavos: unit }];
  let cli = await u.db.select({ id: cliente.id }).from(cliente).where(eq(cliente.userId, u.id)).limit(1);
  if (!cli.length) {
    await ligarCliente(u.id, u.nome, u.email);
    cli = await u.db.select({ id: cliente.id }).from(cliente).where(eq(cliente.userId, u.id)).limit(1);
  }
  for (let tentativa = 0; tentativa < 4; tentativa++) {
    const codigo = novoCodigo();
    const r = await u.db
      .insert(pedido)
      .values({ codigo, userId: u.id, clienteId: cli[0]?.id ?? null, itens, origem: "site", valorCentavos: unit == null ? null : unit * qtd })
      .onConflictDoNothing()
      .returning({ id: pedido.id, codigo: pedido.codigo });
    if (r.length) {
      await u.db.insert(pedidoEvento).values({ pedidoId: r[0].id, tipo: "criado", texto: "Pedido feito pelo site (Comprar agora).", publico: true, autorId: u.id, autorNome: u.nome });
      revalidatePath("/conta");
      return codigo;
    }
  }
  return null;
}

export type Resposta = { ok: boolean; msg: string };

const limpa = (v: FormDataEntryValue | null, max = 120) => String(v ?? "").trim().slice(0, max);

export async function salvarEndereco(_: Resposta | null, f: FormData): Promise<Resposta> {
  const u = await quem();
  if (!u) return { ok: false, msg: "Sua sessão terminou. Entre de novo para salvar." };
  const d = {
    nome: limpa(f.get("nome")), telefone: limpa(f.get("telefone"), 30), cep: limpa(f.get("cep"), 9).replace(/\D/g, ""),
    rua: limpa(f.get("rua")), numero: limpa(f.get("numero"), 20), complemento: limpa(f.get("complemento")) || null,
    bairro: limpa(f.get("bairro")), cidade: limpa(f.get("cidade")), uf: limpa(f.get("uf"), 2).toUpperCase(),
  };
  if (d.cep.length !== 8) return { ok: false, msg: "O CEP precisa de 8 números." };
  if (d.telefone.replace(/\D/g, "").length < 10) return { ok: false, msg: "Coloque o telefone com DDD." };
  if (!d.nome || !d.rua || !d.numero || !d.bairro || !d.cidade || d.uf.length !== 2) return { ok: false, msg: "Preencha os campos obrigatórios." };
  await u.db.insert(endereco).values({ userId: u.id, ...d }).onConflictDoUpdate({ target: endereco.userId, set: { ...d, atualizadoEm: new Date() } });
  revalidatePath("/conta");
  return { ok: true, msg: "Endereço salvo." };
}

export async function apagarLogo(id: number): Promise<boolean> {
  const u = await quem();
  if (!u) return false;
  await u.db.delete(logo).where(and(eq(logo.id, id), eq(logo.userId, u.id)));
  revalidatePath("/conta");
  return true;
}

/** Painel do dono: muda o status e o valor de um pedido. */
export async function atualizarPedido(codigo: string, status: Status, valorReais: string): Promise<Resposta> {
  const u = await quem();
  if (!u || !ehAdmin(u)) return { ok: false, msg: "Sem permissão." };
  if (!STATUS.includes(status)) return { ok: false, msg: "Status inválido." };
  const v = valorReais.trim() ? Math.round(Number(valorReais.replace(/\./g, "").replace(",", ".")) * 100) : null;
  if (v !== null && (!Number.isFinite(v) || v < 0)) return { ok: false, msg: "Valor inválido." };
  await u.db.update(pedido).set({ status, valorCentavos: v, atualizadoEm: new Date() }).where(eq(pedido.codigo, codigo));
  revalidatePath("/painel");
  return { ok: true, msg: "Salvo." };
}

