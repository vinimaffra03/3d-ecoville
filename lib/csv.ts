// CSV para o contador e para planilhas em português: separador ";", vírgula decimal, UTF-8 com BOM (o Excel abre certo).

export type Celula = string | number | boolean | Date | null | undefined;

function celula(v: Celula): string {
  if (v == null) return "";
  let t: string;
  if (v instanceof Date) t = v.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
  else if (typeof v === "number") t = Number.isInteger(v) ? String(v) : String(v).replace(".", ",");
  else if (typeof v === "boolean") t = v ? "sim" : "não";
  else t = v;
  // evita fórmula aberta pelo Excel (=, +, -, @ no começo)
  if (typeof v === "string" && (/^[=+@]/.test(t) || /^-(?!\d)/.test(t))) t = "'" + t;
  return /[";\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

/** Centavos → "1234,56" (sem R$, para o contador somar). */
export const dinheiroCsv = (c: number | null | undefined) => (c == null ? "" : (c / 100).toFixed(2).replace(".", ","));

export function csv(cabecalho: string[], linhas: Celula[][]): string {
  return "﻿" + [cabecalho, ...linhas].map((l) => l.map(celula).join(";")).join("\r\n") + "\r\n";
}
