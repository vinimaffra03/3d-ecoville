"use server";
import { and, eq, ne, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { session, user } from "@/db/schema";
import { registrar, socio, socioDaAcao, type Resultado } from "@/lib/admin";
import { auth } from "@/lib/auth";

const txt = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);

/** Troca a própria senha (inclusive a provisória do primeiro acesso). */
export async function trocarSenha(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socio();
  if (!eu || !auth) return { ok: false, msg: "Sua sessão terminou. Entre de novo." };
  const atual = String(f.get("atual") ?? "");
  const nova = String(f.get("nova") ?? "");
  const confirma = String(f.get("confirma") ?? "");
  if (nova.length < 10) return { ok: false, msg: "A senha nova precisa de pelo menos 10 caracteres." };
  if (nova !== confirma) return { ok: false, msg: "A confirmação não bate com a senha nova." };
  if (nova === atual) return { ok: false, msg: "A senha nova precisa ser diferente da atual." };
  try {
    await auth.api.changePassword({ body: { currentPassword: atual, newPassword: nova, revokeOtherSessions: true }, headers: await headers() });
  } catch {
    return { ok: false, msg: "A senha atual não confere." };
  }
  await eu.db.update(user).set({ trocarSenha: false, updatedAt: new Date() }).where(eq(user.id, eu.id));
  await registrar(eu, "trocou a própria senha");
  // a troca grava um cookie novo de sessão: o redirect do servidor leva o cookie junto
  redirect("/painel?senha=ok");
}

/** Nome e e-mail do próprio sócio (o e-mail provisório vira o pessoal). */
export async function salvarPerfil(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const nome = txt(f, "nome", 80);
  const email = txt(f, "email", 160).toLowerCase();
  if (nome.length < 2) return { ok: false, msg: "Coloque o seu nome." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, msg: "E-mail inválido." };
  const outro = await eu.db.select({ id: user.id }).from(user).where(and(sql`lower(${user.email}) = ${email}`, ne(user.id, eu.id))).limit(1);
  if (outro.length) return { ok: false, msg: "Já existe uma conta com este e-mail." };
  await eu.db.update(user).set({ name: nome, email, updatedAt: new Date() }).where(eq(user.id, eu.id));
  await registrar(eu, "atualizou o próprio perfil", null, email !== eu.email ? `e-mail: ${email}` : null);
  return { ok: true, msg: "Perfil salvo." };
}

/** Encerra uma sessão aberta do próprio sócio (outro aparelho). */
export async function encerrarSessao(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const id = txt(f, "id", 100);
  await eu.db.delete(session).where(and(eq(session.id, id), eq(session.userId, eu.id)));
  await registrar(eu, "encerrou uma sessão aberta");
  return { ok: true, msg: "Sessão encerrada." };
}
