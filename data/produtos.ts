// Ficha completa de cada produto para a página de compra (/produtos/[id]).
// Hoje: dados de exemplo (mock). No futuro: vêm do CRM da 3D Ecoville. Troque `fichaMock` por uma busca ao CRM
// que devolva o mesmo formato `Ficha`, e a página continua igual.
// Regras: nada de nota, "vendidos", desconto ou prazo inventados. Preço só quando o CRM mandar.
import { PECAS, type Peca } from "./pecas";

export type Foto = { src: string; w: number; h: number; legenda: string; fundo?: string; zoom?: number };
export type Ficha = {
  id: string;
  titulo: string;
  /** subtítulo curto embaixo do título (até ~80 caracteres) */
  chamada: string;
  fotos: Foto[];
  cores: { nome: string; hex: string }[];
  destaques: string[];
  descricao: string[];
  medidas: { rotulo: string; valor: string }[];
  preco: number | null;
  personalizavel: boolean;
  /** true enquanto os dados forem de exemplo: a página avisa que medidas e material são confirmados no pedido */
  mock: boolean;
};

type Extra = Omit<Ficha, "id" | "titulo" | "fotos" | "preco" | "mock"> & { fundos?: string[] };

const EXTRA: Record<string, Extra> = {
  cartucheira: {
    chamada: "O porta-lata que parece cartucho, pra lata slim de 350 ml",
    cores: [{ nome: "Vermelho e amarelo", hex: "#D8432F" }, { nome: "Preto e prata", hex: "#24272B" }],
    destaques: ["Encaixe justo pra lata slim de 350 ml", "Duas cores na mesma peça, sem pintura", "Vira assunto em qualquer churrasco", "Impressa aqui em Curitiba, camada por camada"],
    descricao: [
      "A Cartucheira é um porta-lata em forma de cartucho: corpo colorido em cima e a base dourada embaixo, como a munição de verdade. Por dentro, o encaixe segura a lata slim de 350 ml.",
      "A peça sai da impressora já nas duas cores, sem pintura e sem adesivo. As linhas finas das camadas fazem parte do acabamento.",
      "Funciona como presente de churrasco, de aniversário ou de amigo secreto, e pode levar um nome ou logo gravado em relevo.",
    ],
    medidas: [{ rotulo: "Altura", valor: "16 cm" }, { rotulo: "Diâmetro", valor: "7 cm" }, { rotulo: "Lata", valor: "slim 350 ml" }, { rotulo: "Material", valor: "PLA" }, { rotulo: "Peso", valor: "≈ 90 g" }],
    personalizavel: true,
  },
  "porta-medalhas": {
    chamada: "Tira a medalha da gaveta: moldura sextavada que segura a fita",
    cores: [{ nome: "Grafite", hex: "#24272B" }, { nome: "Prata", hex: "#C8CDD3" }],
    destaques: ["Segura a medalha junto com a fita", "Moldura sextavada que se encaixa lado a lado", "Para corrida, pedal, natação e futebol", "Pode levar o nome do atleta ou da assessoria"],
    descricao: [
      "O porta-medalhas sextavado guarda a medalha com a fita, do jeito que ela foi entregue. Vários hexágonos lado a lado formam um painel na parede.",
      "É o presente certo pra quem corre ou pedala, e um brinde forte para assessorias de corrida: dá para gravar o nome do grupo.",
    ],
    medidas: [{ rotulo: "Largura", valor: "12 cm" }, { rotulo: "Altura", valor: "10,5 cm" }, { rotulo: "Profundidade", valor: "2 cm" }, { rotulo: "Material", valor: "PLA" }],
    personalizavel: true,
  },
  "porta-latas": {
    chamada: "Em formato de caneco, com alça e o logo em relevo",
    cores: [{ nome: "Verde-claro", hex: "#B9EA8F" }, { nome: "Branco", hex: "#F1F3F2" }, { nome: "Preto", hex: "#24272B" }],
    destaques: ["Pra lata de 310 a 350 ml", "Alça firme, formato de caneco", "Logo da empresa ou do time em relevo", "Brinde que fica na mesa e aparece na foto"],
    descricao: [
      "O porta-latas tem formato de caneco de chope, com alça, e recebe a lata de 310 a 350 ml. O logo vai em relevo na frente.",
      "É um brinde de empresa ou de time que as pessoas usam de verdade: no churrasco, no escritório e no jogo.",
    ],
    medidas: [{ rotulo: "Altura", valor: "13 cm" }, { rotulo: "Diâmetro", valor: "8 cm" }, { rotulo: "Lata", valor: "310 a 350 ml" }, { rotulo: "Material", valor: "PLA" }],
    personalizavel: true,
  },
  "chaveiro-logo": {
    chamada: "O seu logo em 3D, em duas cores, em relevo",
    cores: [{ nome: "Amarelo e preto", hex: "#EFBF3A" }, { nome: "Verde e branco", hex: "#5E9F2C" }, { nome: "Do seu logo", hex: "#2B5BD7" }],
    destaques: ["Você manda a arte e a gente imprime", "Duas cores com relevo de verdade", "Para empresa, time, turma ou evento", "Dá para fazer em lote"],
    descricao: [
      "O chaveiro sai com o logo em relevo, em duas cores, direto da impressora. Você manda a arte (PNG, PDF ou foto boa) e a gente ajusta pro 3D.",
      "Funciona como brinde de empresa, lembrança de evento, chaveiro de time ou de turma de formatura.",
    ],
    medidas: [{ rotulo: "Tamanho", valor: "até 5 × 5 cm" }, { rotulo: "Espessura", valor: "4 mm" }, { rotulo: "Argola", valor: "metal, inclusa" }, { rotulo: "Material", valor: "PLA" }],
    personalizavel: true,
  },
  "porta-lata-carro": {
    chamada: "Prende na saída de ar e segura a lata do lado do motorista",
    cores: [{ nome: "Verde-escuro", hex: "#1E3F26" }, { nome: "Preto", hex: "#24272B" }],
    destaques: ["Encaixe na saída de ar, sem parafuso", "Segura a lata firme nas curvas", "Pode ser ajustado ao seu modelo de carro"],
    descricao: [
      "O porta-lata de carro prende na saída de ar e deixa a lata ao alcance da mão. Conte o modelo do carro e a gente confere o encaixe antes de imprimir.",
    ],
    medidas: [{ rotulo: "Largura", valor: "8 cm" }, { rotulo: "Altura", valor: "9 cm" }, { rotulo: "Material", valor: "PETG" }],
    personalizavel: false,
  },
  tampa: {
    chamada: "Tampa redonda sob medida, com o logo gravado",
    cores: [{ nome: "Grafite", hex: "#24272B" }, { nome: "Cinza", hex: "#5B6660" }],
    destaques: ["Feita na medida que você precisa", "Logo gravado em relevo", "Reposição de peça que não se acha mais"],
    descricao: ["A tampa é modelada na medida que você manda e sai com o logo gravado em relevo. Serve pra reposição de peça ou pra deixar um produto com a sua marca."],
    medidas: [{ rotulo: "Diâmetro", valor: "sob medida" }, { rotulo: "Material", valor: "PLA ou PETG" }],
    personalizavel: true,
  },
  "chaveiro-taca": {
    chamada: "A taça em miniatura, dourada, com a base verde e amarela",
    cores: [{ nome: "Dourada", hex: "#EFBF3A" }],
    destaques: ["Dourada, com base verde e amarela", "Lembrança de campeonato e de bolão", "Dá para fazer em lote para o time"],
    descricao: ["O chaveiro taça é uma taça em miniatura, dourada, com a base nas cores do Brasil. Lembrança de campeonato, bolão e time de futebol."],
    medidas: [{ rotulo: "Altura", valor: "6 cm" }, { rotulo: "Argola", valor: "metal, inclusa" }, { rotulo: "Material", valor: "PLA" }],
    personalizavel: false,
  },
  caixinhas: {
    chamada: "Caixinha com tampa e detalhe dourado, em 5 cores",
    cores: [{ nome: "Vermelho", hex: "#D8432F" }, { nome: "Branco", hex: "#F1F3F2" }, { nome: "Verde", hex: "#5E9F2C" }, { nome: "Preto", hex: "#24272B" }, { nome: "Azul", hex: "#2B5BD7" }],
    destaques: ["5 cores, com detalhe dourado", "Tampa que encaixa firme", "Para joia, lembrança e presente"],
    descricao: ["A caixinha tem tampa com encaixe e detalhe dourado. Serve pra guardar joia pequena, entregar uma lembrança ou montar um kit de presente."],
    medidas: [{ rotulo: "Largura", valor: "6 cm" }, { rotulo: "Altura", valor: "5 cm" }, { rotulo: "Material", valor: "PLA" }],
    personalizavel: true,
  },
};

/** Galeria de exemplo: a foto real da peça em três vistas (fundo claro, nas cores da peça e detalhe com zoom). */
function fotosMock(p: Peca): Foto[] {
  return [
    { src: p.foto, w: p.w, h: p.h, legenda: `${p.nome}, peça impressa em 3D` },
    { src: p.foto, w: p.w, h: p.h, legenda: `${p.nome} nas cores da peça`, fundo: `linear-gradient(180deg, ${p.cores[0]} 0 58%, ${p.cores[1]} 58%)` },
    { src: p.foto, w: p.w, h: p.h, legenda: `${p.curto}: detalhe das camadas da impressão`, zoom: 1.9 },
  ];
}

export function fichaMock(p: Peca): Ficha {
  const e = EXTRA[p.id];
  return {
    id: p.id,
    titulo: p.nome,
    chamada: e?.chamada ?? p.desc,
    fotos: fotosMock(p),
    cores: e?.cores ?? [],
    destaques: e?.destaques ?? p.fatos,
    descricao: e?.descricao ?? [p.desc],
    medidas: e?.medidas ?? [],
    preco: p.preco,
    personalizavel: e?.personalizavel ?? false,
    mock: true,
  };
}

export const ficha = (id: string) => {
  const p = PECAS.find((x) => x.id === id);
  return p ? { peca: p, ficha: fichaMock(p) } : null;
};
