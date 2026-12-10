import { notFound, redirect } from "next/navigation";
import { registro } from "@/db/schema";
import { ehAdmin, sessao } from "./auth";
import { db } from "./db";

/** Sócio logado no painel. */
export type Socio = { id: string; nome: string; primeiroNome: string; email: string; trocarSenha: boolean; db: NonNullable<typeof db> };

export const primeiroNome = (nome: string) => (nome || "").trim().split(/\s+/)[0] || nome;

/** Sócio desta requisição, ou null (sem login, sem banco ou sem papel admin). */
export async function socio(): Promise<Socio | null> {
  const s = await sessao();
  if (!s || !db || !ehAdmin(s.user as { role?: string | null })) return null;
  const u = s.user as typeof s.user & { trocarSenha?: boolean | null };
  return { id: u.id, nome: u.name, primeiroNome: primeiroNome(u.name), email: u.email, trocarSenha: Boolean(u.trocarSenha), db };
}

/**
 * Páginas do painel: sem login vai para /entrar e volta; logado sem ser sócio recebe 404
 * (o painel não se anuncia); com senha provisória, vai trocar a senha antes de tudo.
 */
export async function exigirSocio(volta = "/painel", { permitirTroca = false } = {}): Promise<Socio> {
  const s = await sessao();
  if (!s) redirect(`/entrar?volta=${encodeURIComponent(volta)}`);
  const eu = await socio();
  if (!eu) notFound();
  if (eu.trocarSenha && !permitirTroca) redirect("/painel/senha");
  return eu;
}

/** Ações do servidor do painel: devolve o sócio ou lança erro (a tela mostra "Sem permissão"). */
export async function socioDaAcao(): Promise<Socio> {
  const eu = await socio();
  if (!eu) throw new Error("Sem permissão. Entre de novo no painel.");
  return eu;
}

/** Grava quem fez o quê (atividade do Início e auditoria). Nunca derruba a ação se falhar. */
export async function registrar(eu: Pick<Socio, "id" | "primeiroNome" | "db">, acao: string, alvo?: string | null, detalhe?: string | null) {
  await eu.db
    .insert(registro)
    .values({ autorId: eu.id, autorNome: eu.primeiroNome, acao, alvo: alvo ?? null, detalhe: detalhe ?? null })
    .catch(() => undefined);
}

export type Resultado = { ok: boolean; msg: string; volta?: string };

/** Hora curta em Brasília: "14:32". */
export const horaCurta = (d: Date | string) =>
  new Date(d).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

/** Conferência de versão: outro sócio salvou depois que esta tela abriu. */
export function conflito(versaoTela: string | null | undefined, atualizadoEm: Date | null | undefined, por: string | null | undefined): Resultado | null {
  if (!versaoTela || !atualizadoEm) return null;
  if (new Date(versaoTela).getTime() === atualizadoEm.getTime()) return null;
  const dia = atualizadoEm.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });
  return { ok: false, msg: `Alterado por ${por || "outro sócio"} em ${dia} às ${horaCurta(atualizadoEm)}. Recarregue a página para ver a versão nova antes de salvar.` };
}
