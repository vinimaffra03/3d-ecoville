// Contato e regras de venda. Mude aqui e o site inteiro acompanha.
export const CONTATO = {
  marca: "3D Ecoville",
  /** só números, com DDI e DDD. Número de Curitiba (pedido do dono, 07/12/2026): o mesmo no site, no Google e no Instagram. */
  whatsapp: "5541995108070",
  telefone: "(41) 99510-8070",
  telefoneIntl: "+55 41 99510-8070",
  /** provisório: trocar pelo e-mail real */
  email: "example@example.com",
  instagram: "https://www.instagram.com/3d_ecoville/",
  arroba: "@3d_ecoville",
  /** fábrica e sede (pedido do dono, 07/12/2026). Não recebe cliente: retirada combinada. */
  bairro: "Mossunguê (Ecoville)",
  cep: "81200-180",
  endereco: "R. Artur Bailo · Mossunguê, Curitiba - PR · 81200-180",
  mapa: "https://www.google.com/maps/search/?api=1&query=R.+Artur+Bailo%2C+Mossungu%C3%AA%2C+Curitiba+-+PR%2C+81200-180",
};

/**
 * Parcelamento mostrado nos Produtos: até 12x no cartão de crédito pela InfinitePay (pedido do dono, 07/12/2026).
 * Na InfinitePay quem parcela paga o juro, então semJuros fica false. O link de pagamento entra depois do visual.
 */
export const PARCELAS = { max: 12, semJuros: false };

/** Selo "Grátis" (frete grátis) nos Produtos (pedido do dono, 07/12/2026). */
export const FRETE_GRATIS = true;

export const linkZap = (msg: string) => `https://wa.me/${CONTATO.whatsapp}?text=${encodeURIComponent(msg)}`;
