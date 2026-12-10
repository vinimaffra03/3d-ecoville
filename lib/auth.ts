import { createHmac } from "node:crypto";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";
import { and, isNull, sql } from "drizzle-orm";
import { headers } from "next/headers";
import * as schema from "@/db/schema";
import { SITE_URL } from "@/data/site";
import { db } from "./db";

/**
 * Login com Better Auth: e-mail e senha, e Google quando GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET existirem.
 *
 * Basta a DATABASE_URL na Vercel:
 * - a chave que assina as sessões é BETTER_AUTH_SECRET ou, sem ela, um HMAC da própria DATABASE_URL
 *   (quem lê a URL do banco já teria acesso a tudo, então derivar a chave dela não abre nada novo);
 * - o endereço é BETTER_AUTH_URL ou, sem ela, o endereço da prévia na Vercel ou o SITE_URL em produção.
 * Sem DATABASE_URL, authLigado é false e o site cai no aviso "em construção".
 */
const urlBanco = process.env.DATABASE_URL;
const segredo =
  process.env.BETTER_AUTH_SECRET ||
  (urlBanco ? createHmac("sha256", urlBanco).update("3d-ecoville:auth").digest("base64url") : undefined);

const previa = process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined;
const endereco = process.env.BETTER_AUTH_URL || previa || (process.env.VERCEL ? SITE_URL : undefined);
const confiaveis = [SITE_URL, previa, process.env.BETTER_AUTH_URL].filter((u): u is string => Boolean(u));

export const googleLigado = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export const auth = db && segredo
  ? betterAuth({
      appName: "3D Ecoville",
      secret: segredo,
      baseURL: endereco,
      trustedOrigins: confiaveis,
      database: drizzleAdapter(db, { provider: "pg", schema }),
      emailAndPassword: { enabled: true, minPasswordLength: 8, maxPasswordLength: 128, autoSignIn: true },
      socialProviders: googleLigado
        ? { google: { clientId: process.env.GOOGLE_CLIENT_ID!, clientSecret: process.env.GOOGLE_CLIENT_SECRET!, prompt: "select_account" } }
        : undefined,
      user: {
        // senha provisória (criada por um sócio): precisa trocar no primeiro acesso
        additionalFields: { trocarSenha: { type: "boolean", required: false, defaultValue: false, input: false } },
      },
      session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
      // o limite vale para entrar e criar conta; a checagem da sessão (Topo e coração em toda página) fica de fora
      rateLimit: { enabled: true, window: 60, max: 30, customRules: { "/get-session": false } },
      databaseHooks: {
        user: {
          create: {
            // toda conta nova vira (ou se liga a) um cliente do CRM, pelo e-mail
            after: async (u) => {
              await ligarCliente(u.id, u.name, u.email).catch(() => undefined);
            },
          },
        },
      },
      plugins: [admin({ defaultRole: "user", adminRoles: ["admin"] }), nextCookies()],
    })
  : null;

export const authLigado = auth !== null;

/** Liga a conta ao cliente com o mesmo e-mail (cadastrado antes pelo WhatsApp) ou cria um cliente novo. */
export async function ligarCliente(userId: string, nome: string, email: string) {
  if (!db) return;
  const ligado = await db
    .update(schema.cliente)
    .set({ userId, atualizadoEm: new Date() })
    .where(and(isNull(schema.cliente.userId), sql`lower(${schema.cliente.email}) = lower(${email})`))
    .returning({ id: schema.cliente.id });
  if (ligado.length) return;
  await db
    .insert(schema.cliente)
    .values({ userId, nome: nome || email.split("@")[0], email, origem: "site" })
    .onConflictDoNothing({ target: schema.cliente.userId });
}

/** Sessão da pessoa nesta requisição (servidor), ou null. */
export async function sessao() {
  if (!auth) return null;
  try {
    return await auth.api.getSession({ headers: await headers() });
  } catch {
    return null;
  }
}

/** Quem pode entrar no painel: papel admin (plugin admin do Better Auth). */
export function ehAdmin(u: { role?: string | null } | undefined | null) {
  return Boolean(u?.role && u.role.split(",").map((r) => r.trim()).includes("admin"));
}
