"use client";
import { useEffect, useSyncExternalStore } from "react";
import { salvarFavorito, sincronizarFavoritos } from "@/app/acoes";
import { authClient } from "@/lib/auth-client";

/**
 * Favoritos: no aparelho (localStorage) sempre; com login, também na conta.
 * Na primeira vez que a sessão aparece, os favoritos do aparelho sobem para a conta e a lista da conta volta.
 */
const CHAVE = "eco-favoritos";
let lista: string[] | null = null;
const ouvintes = new Set<() => void>();
let sincronizado: string | null = null;

function ler(): string[] {
  if (lista) return lista;
  try { lista = JSON.parse(localStorage.getItem(CHAVE) ?? "[]"); } catch { lista = []; }
  if (!Array.isArray(lista)) lista = [];
  return lista!;
}
function grava(nova: string[]) {
  lista = [...new Set(nova)];
  try { localStorage.setItem(CHAVE, JSON.stringify(lista)); } catch { /* sem armazenamento: vale só nesta visita */ }
  ouvintes.forEach((f) => f());
}
const assina = (f: () => void) => { ouvintes.add(f); return () => ouvintes.delete(f); };
const VAZIA: string[] = [];

export function favoritosLocais() { return ler(); }

/** Sobe os favoritos do aparelho para a conta (chamado também logo depois de entrar). */
export async function sincronizar(userId: string) {
  if (sincronizado === userId) return;
  sincronizado = userId;
  const r = await sincronizarFavoritos(ler()).catch(() => null);
  if (r) grava(r);
}

export function useFavorito(id: string) {
  const todos = useSyncExternalStore(assina, ler, () => VAZIA);
  const { data } = authClient.useSession();
  const uid = data?.user.id;
  useEffect(() => { if (uid) void sincronizar(uid); }, [uid]);
  const fav = todos.includes(id);
  const alterna = () => {
    const novo = !fav;
    grava(novo ? [...ler(), id] : ler().filter((x) => x !== id));
    if (uid) salvarFavorito(id, novo).catch(() => { /* fica no aparelho; sobe na próxima sincronização */ });
  };
  return [fav, alterna] as const;
}

/** Lista inteira (área do cliente). Começa com a lista da conta vinda do servidor e segue o aparelho depois. */
export function useListaFavoritos(daConta: string[]) {
  useEffect(() => { grava([...ler(), ...daConta]); }, [daConta]);
  return useSyncExternalStore(assina, ler, () => daConta);
}
