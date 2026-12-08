import { FRETE_GRATIS, PARCELAS } from "./contato";

/**
 * Dúvidas prontas do chat (pedido do dono, 07/12/2026). Só fatos confirmados pelo dono;
 * o que ainda não foi confirmado manda para o WhatsApp. No futuro, vem do CRM da 3D Ecoville.
 * Cada item de `resposta` é um parágrafo (ou um passo, quando `passos` for true).
 */
export type Duvida = { id: string; pergunta: string; resposta: string[]; passos?: boolean };

export const PRAZO = "2 a 5 dias úteis";

export const DUVIDAS: Duvida[] = [
  {
    id: "preco",
    pergunta: "Quanto custa?",
    resposta: [
      "Depende da peça, da cor e da quantidade. Mande o que você quer no WhatsApp e o orçamento sai na hora.",
      "Acima de 10 peças, fazemos preço de lote.",
    ],
  },
  {
    id: "prazo",
    pergunta: "Quanto tempo demora?",
    resposta: [
      `As peças do catálogo ficam prontas em ${PRAZO} depois do pagamento.`,
      "Peça sob medida tem o prazo combinado com você antes de pagar.",
    ],
  },
  {
    id: "pedido",
    pergunta: "Como faço o pedido?",
    passos: true,
    resposta: [
      "Escolha a peça, a cor e a quantidade aqui no site.",
      "Toque em \"Comprar agora\": o WhatsApp abre com o pedido escrito.",
      "A gente confirma o valor e manda o link de pagamento.",
      "Imprimimos a peça e combinamos a entrega.",
    ],
  },
  {
    id: "pagamento",
    pergunta: "Como eu pago?",
    resposta: [`Cartão de crédito${PARCELAS.max > 1 ? ` em até ${PARCELAS.max}x` : ""}, pelo link de pagamento da InfinitePay que você recebe no WhatsApp.`],
  },
  {
    id: "entrega",
    pergunta: "Como é a entrega?",
    resposta: [
      `${FRETE_GRATIS ? "Frete grátis, com entrega" : "Entrega"} combinada em Curitiba e região, ou retirada combinada no Ecoville.`,
      "Mora fora da região? Chama no WhatsApp que a gente vê como enviar.",
    ],
  },
  {
    id: "logo",
    pergunta: "Dá para pôr o meu logo?",
    resposta: [
      "Dá. O logo sai em relevo, em até duas cores, em chaveiros, tampas, porta-latas e outras peças.",
      "Mande a arte em PNG, PDF ou uma foto boa.",
    ],
  },
  {
    id: "sob-medida",
    pergunta: "Vocês fazem peça sob medida?",
    resposta: [
      "Fazemos: reposição de peça que não se acha mais, peça de carro, suporte, tampa.",
      "Mande uma foto e a medida da peça no WhatsApp.",
    ],
  },
  {
    id: "material",
    pergunta: "De que material é a peça?",
    resposta: ["O filamento é escolhido conforme o uso da peça. A gente confirma o material junto com o orçamento."],
  },
  {
    id: "quantidade",
    pergunta: "Posso pedir só uma?",
    resposta: ["Pode, a partir de 1 unidade. Acima de 10, fazemos preço de lote."],
  },
  {
    id: "visita",
    pergunta: "Posso ir até a fábrica?",
    resposta: ["A fábrica no Ecoville não recebe visitas. Quando você preferir retirar, a gente combina o horário pelo WhatsApp."],
  },
];
