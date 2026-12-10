"use server";
import { and, eq, ne, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { anotacao, cliente, ORIGENS, pedido, user, type Origem } from "@/db/schema";
import { registrar, socioDaAcao, type Resultado, type Socio } from "@/lib/admin";
import { auth, ehAdmin } from "@/lib/auth";
import { TIPOS_NOTA } from "@/lib/nomes";

// CRM: ficha do cliente, anotações, retorno marcado, senha provisória e bloqueio da conta do site.

const txt = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const ou = (v: string) => v || null;

async function clienteDoForm(eu: Socio, f: FormData) {
  const id = Number(txt(f, "id", 12));
  if (!id) return null;
  const [c] = await eu.db.select().from(cliente).where(eq(cliente.id, id)).limit(1);
  return c ?? null;
}

/** Cria ou edita o cliente. */
export async function salvarCliente(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const nome = txt(f, "nome", 120);
  const telefone = txt(f, "telefone", 30);
  const email = txt(f, "email", 160).toLowerCase();
  if (nome.length < 2) return { ok: false, msg: "Coloque o nome do cliente." };
  if (telefone && telefone.replace(/\D/g, "").length < 10) return { ok: false, msg: "Telefone com DDD (10 ou 11 números)." };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, msg: "E-mail inválido." };
  const origem = txt(f, "origem", 20);
  const dados = {
    nome,
    telefone: ou(telefone),
    email: ou(email),
    documento: ou(txt(f, "documento", 30)),
    empresa: ou(txt(f, "empresa", 120)),
    origem: ((ORIGENS as readonly string[]).includes(origem) ? origem : "whatsapp") as Origem,
    tags: [...new Set(txt(f, "tags", 300).split(",").map((t) => t.trim().toLowerCase()).filter(Boolean))].slice(0, 12),
    observacoes: ou(txt(f, "observacoes", 3000)),
    teste: f.get("teste") === "on",
    atualizadoEm: new Date(),
  };
  const atual = await clienteDoForm(eu, f);
  if (email) {
    const outro = await eu.db.select({ id: cliente.id, nome: cliente.nome }).from(cliente).where(and(sql`lower(${cliente.email}) = ${email}`, atual ? ne(cliente.id, atual.id) : undefined)).limit(1);
    if (outro.length) return { ok: false, msg: `O e-mail já está na ficha de ${outro[0].nome}.` };
  }
  if (atual) {
    await eu.db.update(cliente).set(dados).where(eq(cliente.id, atual.id));
    await registrar(eu, "editou a ficha de", nome);
    revalidatePath(`/painel/clientes/${atual.id}`);
    return { ok: true, msg: "Ficha salva." };
  }
  const [novo] = await eu.db.insert(cliente).values({ ...dados, criadoPor: eu.primeiroNome }).returning({ id: cliente.id });
  await registrar(eu, "cadastrou o cliente", nome);
  return { ok: true, msg: "Cliente cadastrado.", volta: `/painel/clientes/${novo.id}` };
}

/** Anotação no histórico do cliente (com autor). */
export async function anotarCliente(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const c = await clienteDoForm(eu, f);
  const texto = txt(f, "texto", 2000);
  const tipo = txt(f, "tipo", 20);
  if (!c) return { ok: false, msg: "Cliente não encontrado." };
  if (!texto) return { ok: false, msg: "Escreva a anotação." };
  await eu.db.insert(anotacao).values({ clienteId: c.id, tipo: tipo in TIPOS_NOTA ? tipo : "nota", texto, autorId: eu.id, autorNome: eu.primeiroNome });
  await eu.db.update(cliente).set({ atualizadoEm: new Date() }).where(eq(cliente.id, c.id));
  await registrar(eu, "anotou na ficha de", c.nome);
  revalidatePath(`/painel/clientes/${c.id}`);
  return { ok: true, msg: "Anotação salva." };
}

/** Próximo contato (aparece em "Retornos para hoje" no Início). */
export async function marcarRetorno(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const c = await clienteDoForm(eu, f);
  if (!c) return { ok: false, msg: "Cliente não encontrado." };
  if (txt(f, "limpar", 5) === "1") {
    await eu.db.update(cliente).set({ proximoContato: null, proximoMotivo: null }).where(eq(cliente.id, c.id));
    await registrar(eu, "concluiu o retorno de", c.nome);
    revalidatePath("/painel", "layout");
    return { ok: true, msg: "Retorno concluído." };
  }
  const data = txt(f, "data", 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return { ok: false, msg: "Escolha a data do retorno." };
  const motivo = ou(txt(f, "motivo", 200));
  await eu.db.update(cliente).set({ proximoContato: data, proximoMotivo: motivo }).where(eq(cliente.id, c.id));
  await registrar(eu, "marcou retorno para", c.nome, `${data.split("-").reverse().join("/")}${motivo ? ` · ${motivo}` : ""}`);
  revalidatePath("/painel", "layout");
  return { ok: true, msg: "Retorno marcado." };
}

/** Conta do site ligada à ficha, desde que não seja de um sócio. */
async function contaDoCliente(eu: Socio, f: FormData) {
  const c = await clienteDoForm(eu, f);
  if (!c?.userId) return { erro: "Este cliente não tem conta no site." } as const;
  const [u] = await eu.db.select().from(user).where(eq(user.id, c.userId)).limit(1);
  if (!u) return { erro: "Conta não encontrada." } as const;
  if (ehAdmin(u)) return { erro: "Esta conta é de um sócio: use Equipe." } as const;
  return { c, u } as const;
}

const LETRAS = "abcdefghjkmnpqrstuvwxyz23456789";
const senhaNova = () => {
  const b = crypto.getRandomValues(new Uint8Array(12));
  const s = Array.from(b, (x) => LETRAS[x % LETRAS.length]).join("");
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
};

/** "Esqueci a senha" pelo WhatsApp: o sócio gera uma senha provisória e manda ao cliente. */
export async function senhaProvisoria(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const r = await contaDoCliente(eu, f);
  if ("erro" in r) return { ok: false, msg: r.erro! };
  if (!auth) return { ok: false, msg: "Login desligado." };
  const senha = senhaNova();
  try {
    await auth.api.setUserPassword({ body: { userId: r.u.id, newPassword: senha }, headers: await headers() });
  } catch {
    return { ok: false, msg: "Não consegui trocar a senha. Tente de novo." };
  }
  await eu.db.update(user).set({ trocarSenha: true, updatedAt: new Date() }).where(eq(user.id, r.u.id));
  await eu.db.insert(anotacao).values({ clienteId: r.c.id, tipo: "nota", texto: "Senha provisória gerada (o cliente troca em Minha conta).", autorId: eu.id, autorNome: eu.primeiroNome });
  await registrar(eu, "gerou senha provisória para", r.c.nome);
  return { ok: true, msg: `Senha provisória: ${senha} · Mande ao cliente pelo WhatsApp. Ela aparece só agora.` };
}

/** Bloqueia ou libera a conta do site (o cliente não consegue entrar enquanto estiver bloqueado). */
export async function bloquearConta(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const r = await contaDoCliente(eu, f);
  if ("erro" in r) return { ok: false, msg: r.erro! };
  if (!auth) return { ok: false, msg: "Login desligado." };
  const bloquear = txt(f, "fazer", 12) === "bloquear";
  try {
    if (bloquear) await auth.api.banUser({ body: { userId: r.u.id, banReason: txt(f, "motivo", 200) || "Bloqueado pela 3D Ecoville" }, headers: await headers() });
    else await auth.api.unbanUser({ body: { userId: r.u.id }, headers: await headers() });
  } catch {
    return { ok: false, msg: "Não consegui mudar o acesso. Tente de novo." };
  }
  await registrar(eu, bloquear ? "bloqueou a conta de" : "liberou a conta de", r.c.nome);
  revalidatePath(`/painel/clientes/${r.c.id}`);
  return { ok: true, msg: bloquear ? "Conta bloqueada: as sessões foram encerradas." : "Conta liberada." };
}

/** Apaga a ficha. Só sem pedidos (com pedido, a ficha fica para o histórico). */
export async function apagarCliente(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const c = await clienteDoForm(eu, f);
  if (!c) return { ok: false, msg: "Cliente não encontrado." };
  const [{ n }] = await eu.db.select({ n: sql<number>`count(*)::int` }).from(pedido).where(eq(pedido.clienteId, c.id));
  if (n) return { ok: false, msg: `Este cliente tem ${n} ${n === 1 ? "pedido" : "pedidos"}. A ficha fica para o histórico.` };
  await eu.db.delete(cliente).where(eq(cliente.id, c.id));
  await registrar(eu, "apagou a ficha de", c.nome);
  return { ok: true, msg: "Ficha apagada.", volta: "/painel/clientes" };
}
