// Formatos do estoque (puro: serve à tela e ao CSV).

/** "850 g", "1,25 kg" ou "12 un". */
export function qtdTexto(q: number, unidade: "un" | "g") {
  if (unidade === "un") return `${q.toLocaleString("pt-BR")} un`;
  if (Math.abs(q) >= 1000) return `${(q / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} kg`;
  return `${q.toLocaleString("pt-BR")} g`;
}

/** Quantidade digitada: "12", "850", "1,5 kg" (vira gramas no filamento). Inválida → null. */
export function lerQtd(v: string, unidade: "un" | "g"): number | null {
  const t = v.trim().toLowerCase().replace(/\s+/g, "");
  const m = /^(\d+(?:[.,]\d+)?)(kg|g|un)?$/.exec(t);
  if (!m) return null;
  const n = Number(m[1].replace(",", "."));
  if (!Number.isFinite(n)) return null;
  const q = unidade === "g" && m[2] === "kg" ? n * 1000 : n;
  return Number.isInteger(q) || unidade === "g" ? Math.round(q) : null;
}

export const NOMES_TIPO = { peca: "Peça pronta", filamento: "Filamento", insumo: "Insumo" } as const;
