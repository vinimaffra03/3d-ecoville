import type { Status } from "@/db/schema";

// Nomes e cores dos status do pedido (área do cliente e painel).
export const NOME_STATUS: Record<Status, string> = {
  orcamento: "Orçamento",
  aguardando_pagamento: "Aguardando pagamento",
  pago: "Confirmado",
  imprimindo: "Imprimindo",
  pronto: "Pronto",
  entregue: "Entregue",
  cancelado: "Cancelado",
};

export const reaisDeCentavos = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const dataCurta = (d: Date | string) =>
  new Date(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" });
