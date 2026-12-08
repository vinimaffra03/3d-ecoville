import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import * as schema from "@/db/schema";
import { db } from "./db";

/**
 * Login com Better Auth: e-mail e senha, e Google quando GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET existirem.
 * Sem DATABASE_URL ou BETTER_AUTH_SECRET, authLigado é false e o site cai no aviso "em construção".
 */
const segredo = process.env.BETTER_AUTH_SECRET;
export const googleLigado = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export const auth = db && segredo
  ? betterAuth({
      appName: "3D Ecoville",
      secret: segredo,
      baseURL: process.env.BETTER_AUTH_URL,
      database: drizzleAdapter(db, { provider: "pg", schema }),
      emailAndPassword: { enabled: true, minPasswordLength: 8, maxPasswordLength: 128, autoSignIn: true },
      socialProviders: googleLigado
        ? { google: { clientId: process.env.GOOGLE_CLIENT_ID!, clientSecret: process.env.GOOGLE_CLIENT_SECRET!, prompt: "select_account" } }
        : undefined,
      session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
      // o limite vale para entrar e criar conta; a checagem da sessão (Topo e coração em toda página) fica de fora
      rateLimit: { enabled: true, window: 60, max: 30, customRules: { "/get-session": false } },
      plugins: [nextCookies()],
    })
  : null;

export const authLigado = auth !== null;

/** Sessão da pessoa nesta requisição (servidor), ou null. */
export async function sessao() {
  if (!auth) return null;
  try {
    return await auth.api.getSession({ headers: await headers() });
  } catch {
    return null;
  }
}

/** E-mails do dono (variável DONOS, separados por vírgula). Vazio = painel fechado. */
export function ehDono(email: string | undefined | null) {
  const donos = (process.env.DONOS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  return Boolean(email && donos.includes(email.toLowerCase()));
}
