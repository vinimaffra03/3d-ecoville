import type { Entrega, Forma, Origem } from "@/db/schema";

// Nomes que aparecem na tela (painel e área do cliente). Puro: serve no servidor e no navegador.
export const NOMES_ENTREGA: Record<Entrega, string> = {
  combinar: "A combinar",
  retirada: "Retirada no Ecoville",
  curitiba: "Entrega em Curitiba",
  envio: "Envio (Correios ou transportadora)",
};

export const NOMES_ORIGEM: Record<Origem, string> = {
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  site: "Site",
  indicacao: "Indicação",
  balcao: "Balcão",
  feira: "Feira",
  outro: "Outro",
};

export const NOMES_FORMA: Record<Forma, string> = {
  pix: "Pix",
  cartao: "Cartão",
  link: "Link de pagamento",
  dinheiro: "Dinheiro",
  transferencia: "Transferência",
  outro: "Outro",
};

/** Tipos de anotação na ficha do cliente. */
export const TIPOS_NOTA = { nota: "Nota", whatsapp: "WhatsApp", ligacao: "Ligação", email: "E-mail", visita: "Visita" } as const;
