// Contato e regras de venda. Mude aqui e o site inteiro acompanha.
export const CONTATO = {
  marca: "3D Ecoville",
  /** só números, com DDI e DDD (pedido do dono: o mesmo WhatsApp do suporte do Viaja Bem, 07/12/2026) */
  whatsapp: "5511987837177",
  telefone: "(11) 98783-7177",
  /** provisório: trocar pelo e-mail real */
  email: "example@example.com",
  instagram: "",
};

/** Parcelamento mostrado nos Produtos. Só ponha semJuros: true se for verdade na maquininha/checkout. */
export const PARCELAS = { max: 0, semJuros: false };

/** Selo "Grátis" (frete grátis) nos Produtos (pedido do dono, 07/12/2026). */
export const FRETE_GRATIS = true;

export const linkZap = (msg: string) => `https://wa.me/${CONTATO.whatsapp}?text=${encodeURIComponent(msg)}`;
