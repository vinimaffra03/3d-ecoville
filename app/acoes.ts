"use server";
import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { cliente, endereco, favorito, logo, pedido, pedidoEvento, user, type ItemPedido } from "@/db/schema";
import { auth, ligarCliente, sessao } from "@/lib/auth";
import { db } from "@/lib/db";
import { conferirCupom } from "@/lib/cupom-banco";
import { loja } from "@/lib/loja";

// Ações do servidor da área do cliente. Toda ação confere a sessão: sem login, não grava nada.
async function pecaValida(id: string) {
  return (await loja()).pecas.some((p) => p.id === id);
}

async function quem() {
  const s = await sessao();
  return s && db ? { id: s.user.id, nome: s.user.name, email: s.user.email, db } : null;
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

/** Item do pedido com o preço da vitrine (oferta no ar e preço de lote). Sem preço, vira orçamento. */
async function itemDaLoja(item: { peca: string; cor?: string; qtd: number }) {
  const p = (await loja()).pecas.find((x) => x.id === item.peca);
  if (!p) return null;
  const qtd = Math.min(Math.max(Math.round(Number(item.qtd) || 1), 1), 999);
  const unit = p.preco == null ? null : Math.round((p.lote && qtd >= p.lote.min ? Math.min(p.lote.preco, p.preco) : p.preco) * 100);
  const i: ItemPedido = { peca: p.id, titulo: p.nome, cor: item.cor?.slice(0, 40) || undefined, qtd, precoCentavos: unit };
  return i;
}

async function clienteDe(u: NonNullable<Awaited<ReturnType<typeof quem>>>) {
  let cli = await u.db.select({ id: cliente.id }).from(cliente).where(eq(cliente.userId, u.id)).limit(1);
  if (!cli.length) {
    await ligarCliente(u.id, u.nome, u.email);
    cli = await u.db.select({ id: cliente.id }).from(cliente).where(eq(cliente.userId, u.id)).limit(1);
  }
  return cli[0]?.id ?? null;
}

/** "Tem cupom?" na página do produto: confere no servidor e diz quanto desconta. */
export async function verCupom(codigo: string, item: { peca: string; cor?: string; qtd: number }): Promise<{ ok: boolean; msg: string; descontoCentavos?: number }> {
  const i = await itemDaLoja(item);
  if (!i || !db) return { ok: false, msg: "Confirmamos o cupom no WhatsApp." };
  if (!String(codigo ?? "").trim()) return { ok: false, msg: "Digite o cupom." };
  const u = await quem();
  const r = await conferirCupom(db, String(codigo).slice(0, 40), [i], u ? await clienteDe(u) : null);
  return r.ok ? { ok: true, msg: r.msg, descontoCentavos: r.descontoCentavos } : { ok: false, msg: r.msg };
}

/** "Comprar agora" com login: grava o pedido como orçamento e devolve o código para a mensagem do WhatsApp. */
export async function criarPedido(item: { peca: string; cor?: string; qtd: number }, cupomCodigo?: string): Promise<string | null> {
  const u = await quem();
  const i = await itemDaLoja(item);
  if (!u || !i) return null;
  const itens = [i];
  const cli = await clienteDe(u);
  let cupom: string | null = null;
  let desconto = 0;
  if (cupomCodigo?.trim()) {
    const r = await conferirCupom(u.db, cupomCodigo.slice(0, 40), itens, cli);
    if (r.ok) { cupom = r.codigo; desconto = r.descontoCentavos; }
  }
  const valor = i.precoCentavos == null ? null : Math.max(0, i.precoCentavos * i.qtd - desconto);
  for (let tentativa = 0; tentativa < 4; tentativa++) {
    const codigo = novoCodigo();
    const r = await u.db
      .insert(pedido)
      .values({ codigo, userId: u.id, clienteId: cli, itens, origem: "site", valorCentavos: valor, cupom, descontoCentavos: desconto })
      .onConflictDoNothing()
      .returning({ id: pedido.id, codigo: pedido.codigo });
    if (r.length) {
      await u.db.insert(pedidoEvento).values({ pedidoId: r[0].id, tipo: "criado", texto: `Pedido feito pelo site (Comprar agora)${cupom ? `, com o cupom ${cupom}` : ""}.`, publico: true, autorId: u.id, autorNome: u.nome });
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


/** Troca de senha do cliente (inclusive a provisória gerada pelo painel). */
export async function trocarMinhaSenha(_: Resposta | null, f: FormData): Promise<Resposta> {
  const u = await quem();
  if (!u || !auth) return { ok: false, msg: "Sua sessão terminou. Entre de novo." };
  const atual = String(f.get("atual") ?? "");
  const nova = String(f.get("nova") ?? "");
  if (nova.length < 8) return { ok: false, msg: "A senha nova precisa de pelo menos 8 caracteres." };
  if (nova !== String(f.get("confirma") ?? "")) return { ok: false, msg: "A confirmação não bate com a senha nova." };
  try {
    await auth.api.changePassword({ body: { currentPassword: atual, newPassword: nova, revokeOtherSessions: true }, headers: await headers() });
  } catch {
    return { ok: false, msg: "A senha atual não confere." };
  }
  await u.db.update(user).set({ trocarSenha: false, updatedAt: new Date() }).where(eq(user.id, u.id));
  return { ok: true, msg: "Senha trocada." };
}
