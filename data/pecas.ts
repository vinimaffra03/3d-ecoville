// Catálogo único: home (vitrine, helix, bancada) e a aba Produtos leem daqui.
// preco em reais (null = "Preço sob consulta" até o dono mandar o valor). Nada de preço, nota ou "vendidos" inventados.
// categorias (ocasiões) agora vêm do banco e o painel cria novas: o id é livre
export type Ocasiao = string;

export type Peca = {
  id: string;
  nome: string;
  curto: string;
  desc: string;
  foto: string;
  w: number;
  h: number;
  ocasioes: Ocasiao[];
  preco: number | null;
  /** cores do cartão em duas cores (em cima / embaixo) */
  cores: [string, string];
  /** texto escuro sobre o cartão claro */
  claro?: boolean;
  fatos: string[];
  /** oferta no ar (vem do painel): preço de antes, título e fim (ISO). `preco` já é o preço da oferta. */
  oferta?: { de: number; titulo: string; fim: string | null } | null;
  /** preço por unidade a partir de `min` peças */
  lote?: { preco: number; min: number } | null;
  /** prazo próprio do produto (vazio = prazo padrão) */
  prazo?: string | null;
};

export const OCASIOES: { id: Ocasiao; nome: string }[] = [
  { id: "churrasco", nome: "Churrasco" },
  { id: "corrida", nome: "Corrida e pedal" },
  { id: "carro", nome: "Carro" },
  { id: "empresa", nome: "Empresa e time" },
  { id: "futebol", nome: "Futebol" },
  { id: "presente", nome: "Presente" },
];

export const PECAS: Peca[] = [
  {
    id: "cartucheira", nome: "Cartucheira", curto: "Cartucheira",
    desc: "Porta-lata que parece cartucho, pra lata slim de 350 ml. Vermelho e amarelo ou preto e prata.",
    foto: "/img/pecas/cartucheira.webp", w: 262, h: 900, ocasioes: ["churrasco", "presente"], preco: null,
    cores: ["#D8432F", "#EFBF3A"], fatos: ["Lata slim de 350 ml", "Vermelho e amarelo ou preto e prata"],
  },
  {
    id: "porta-medalhas", nome: "Porta-medalhas sextavado", curto: "Porta-medalhas",
    desc: "Moldura sextavada que segura a medalha junto com a fita. Tira a medalha da gaveta.",
    foto: "/img/pecas/porta-medalhas.webp", w: 857, h: 776, ocasioes: ["corrida", "presente"], preco: null,
    cores: ["#24272B", "#C8CDD3"], fatos: ["Segura a medalha com a fita", "Moldura sextavada"],
  },
  {
    id: "porta-latas", nome: "Porta-latas com alça e logo em relevo", curto: "Porta-latas",
    desc: "Em formato de caneco, com o logo em relevo. Pra lata de 310 a 350 ml.",
    foto: "/img/pecas/caneco.webp", w: 713, h: 900, ocasioes: ["churrasco", "presente", "empresa"], preco: null,
    cores: ["#B9EA8F", "#E6F6D8"], claro: true, fatos: ["Com alça, formato de caneco", "Logo em relevo"],
  },
  {
    id: "chaveiro-logo", nome: "Chaveiro com o seu logo", curto: "Chaveiro com logo",
    desc: "Em duas cores, com o logo do time, da empresa ou da turma em relevo. Você manda a arte e a gente imprime.",
    foto: "/img/pecas/chaveiro-logo.webp", w: 574, h: 787, ocasioes: ["empresa", "presente"], preco: null,
    cores: ["#EFBF3A", "#16201B"], claro: true, fatos: ["Duas cores", "Logo em relevo"],
  },
  {
    id: "porta-lata-carro", nome: "Porta-lata de carro", curto: "Porta-lata de carro",
    desc: "Prende na saída de ar e segura a lata do lado do motorista.",
    foto: "/img/pecas/porta-lata-carro.webp", w: 800, h: 877, ocasioes: ["carro"], preco: null,
    cores: ["#1E3F26", "#5E9F2C"], fatos: ["Prende na saída de ar", "Segura a lata"],
  },
  {
    id: "tampa", nome: "Tampa com logo gravado", curto: "Tampa com logo",
    desc: "Tampa redonda sob medida, com o logo gravado em relevo.",
    foto: "/img/pecas/tampas.webp", w: 900, h: 596, ocasioes: ["carro", "empresa"], preco: null,
    cores: ["#24272B", "#5B6660"], fatos: ["Sob medida", "Logo em relevo"],
  },
  {
    id: "chaveiro-taca", nome: "Chaveiro taça", curto: "Chaveiro taça",
    desc: "Taça em miniatura, dourada, com a base em verde e amarelo.",
    foto: "/img/pecas/chaveiro-taca.webp", w: 213, h: 900, ocasioes: ["futebol", "presente"], preco: null,
    cores: ["#1E3F26", "#EFBF3A"], fatos: ["Dourada", "Base verde e amarela"],
  },
  {
    id: "caixinhas", nome: "Caixinha com tampa", curto: "Caixinhas",
    desc: "Caixinha com tampa e detalhe dourado, em 5 cores: vermelho, branco, verde, preto e azul.",
    foto: "/img/pecas/caixinhas.webp", w: 900, h: 284, ocasioes: ["futebol", "presente"], preco: null,
    cores: ["#2B5BD7", "#EFBF3A"], fatos: ["5 cores", "Detalhe dourado"],
  },
];

export const peca = (id: string) => PECAS.find((p) => p.id === id)!;
