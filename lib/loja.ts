import { and, asc, eq, gt, isNull, lte, or } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { categoria, config, oferta, produto, produtoFoto } from "@/db/schema";
import { CONTATO, FRETE_GRATIS, PARCELAS } from "@/data/contato";
import { DUVIDAS, PRAZO, type Duvida } from "@/data/duvidas";
import { OCASIOES, PECAS, type Peca } from "@/data/pecas";
import { fichaMock, type Ficha, type Foto } from "@/data/produtos";
import { GOOGLE_VERIFICACAO } from "@/data/site";
import { db } from "./db";

/**
 * O que o site mostra: catálogo, contato, regras de venda, faixa do topo e dúvidas do chat.
 * Vem do banco (o painel edita) com cache de 5 minutos e a etiqueta "loja", que o painel limpa ao salvar.
 * Sem banco, ou se a leitura falhar, cai nos arquivos de data/ (o site nunca fica sem catálogo).
 */
export const ETIQUETA_LOJA = "loja";

export type Contato = typeof CONTATO & { horario: string };
export type Vendas = {
  parcelasMax: number;
  semJuros: boolean;
  freteGratis: boolean;
  freteRegra: string;
  prazo: string;
  loteMin: number;
  pix: string;
  infinitepay: string;
};
export type Faixa = { ligada: boolean; texto: string; link: string; inicio: string | null; fim: string | null };
export type Categoria = { id: string; nome: string };

export type Loja = {
  pecas: Peca[];
  categorias: Categoria[];
  fichas: Record<string, Ficha>;
  contato: Contato;
  vendas: Vendas;
  faixa: Faixa | null;
  duvidas: Duvida[];
  googleVerificacao: string;
  doBanco: boolean;
};

export const VENDAS_PADRAO: Vendas = {
  parcelasMax: PARCELAS.max,
  semJuros: PARCELAS.semJuros,
  freteGratis: FRETE_GRATIS,
  freteRegra: "Curitiba e região",
  prazo: PRAZO,
  loteMin: 10,
  pix: "",
  infinitepay: "",
};
export const FAIXA_PADRAO: Faixa = { ligada: false, texto: "", link: "", inicio: null, fim: null };

function lojaDosArquivos(): Loja {
  const fichas: Record<string, Ficha> = {};
  for (const p of PECAS) fichas[p.id] = fichaMock(p);
  return {
    pecas: PECAS,
    categorias: OCASIOES,
    fichas,
    contato: { ...CONTATO, horario: "" },
    vendas: VENDAS_PADRAO,
    faixa: null,
    duvidas: DUVIDAS,
    googleVerificacao: GOOGLE_VERIFICACAO,
    doBanco: false,
  };
}

/** Telefone no formato internacional a partir do número do WhatsApp (só dígitos, com 55). */
export function telefoneIntl(whatsapp: string) {
  const d = whatsapp.replace(/\D/g, "");
  const m = d.match(/^55(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `+55 ${m[1]} ${m[2]}-${m[3]}` : `+${d}`;
}

export const srcFoto = (f: { id: number; url: string | null }) => f.url || `/api/foto/${f.id}`;

/** Faixa no ar agora: ligada, com texto e dentro do período. */
export function faixaNoAr(f: Faixa | null, agora = new Date()): Faixa | null {
  if (!f || !f.ligada || !f.texto.trim()) return null;
  if (f.inicio && new Date(f.inicio) > agora) return null;
  if (f.fim && new Date(f.fim) <= agora) return null;
  return f;
}

async function lerDoBanco(): Promise<Loja> {
  if (!db) return lojaDosArquivos();
  const agora = new Date();
  const [prods, fotos, cats, ofs, cfgs] = await Promise.all([
    db.select().from(produto).where(eq(produto.ativo, true)).orderBy(asc(produto.ordem), asc(produto.nome)),
    db.select({ id: produtoFoto.id, produtoId: produtoFoto.produtoId, url: produtoFoto.url, w: produtoFoto.w, h: produtoFoto.h, legenda: produtoFoto.legenda })
      .from(produtoFoto).orderBy(asc(produtoFoto.ordem), asc(produtoFoto.id)),
    db.select().from(categoria).orderBy(asc(categoria.ordem), asc(categoria.nome)),
    db.select().from(oferta).where(and(eq(oferta.ativo, true), lte(oferta.inicio, agora), or(isNull(oferta.fim), gt(oferta.fim, agora)))),
    db.select().from(config),
  ]);
  const cfg = Object.fromEntries(cfgs.map((c) => [c.chave, c.valor])) as Record<string, unknown>;
  const contato = { ...CONTATO, horario: "", ...(cfg.contato as Partial<Contato> | undefined) };
  contato.telefoneIntl = telefoneIntl(contato.whatsapp);
  const vendas = { ...VENDAS_PADRAO, ...(cfg.vendas as Partial<Vendas> | undefined) };

  const pecas: Peca[] = [];
  const fichas: Record<string, Ficha> = {};
  for (const p of prods) {
    const minhas = fotos.filter((f) => f.produtoId === p.id);
    if (!minhas.length) continue; // produto sem foto não aparece na vitrine
    const capa = minhas[0];
    const of = ofs
      .filter((o) => o.produtoId === p.id && p.precoCentavos != null && o.precoCentavos < p.precoCentavos)
      .sort((a, b) => a.precoCentavos - b.precoCentavos)[0];
    const preco = p.precoCentavos == null ? null : (of?.precoCentavos ?? p.precoCentavos) / 100;
    const peca: Peca = {
      id: p.id,
      nome: p.nome,
      curto: p.curto,
      desc: p.resumo || p.chamada,
      foto: srcFoto(capa),
      w: capa.w,
      h: capa.h,
      ocasioes: p.categorias,
      preco,
      cores: p.cartao,
      claro: p.claro,
      fatos: p.fatos,
      oferta: of && p.precoCentavos != null ? { de: p.precoCentavos / 100, titulo: of.titulo, fim: of.fim?.toISOString() ?? null } : null,
      lote: p.loteCentavos != null && p.loteMin ? { preco: p.loteCentavos / 100, min: p.loteMin } : null,
      prazo: p.prazo,
    };
    pecas.push(peca);
    let galeria: Foto[] = minhas.map((f) => ({ src: srcFoto(f), w: f.w, h: f.h, legenda: f.legenda || p.nome }));
    if (galeria.length === 1) {
      // uma foto só: completa a galeria com a mesma foto nas cores da peça e um detalhe com zoom
      const f = galeria[0];
      galeria = [
        f,
        { ...f, legenda: `${p.nome} nas cores da peça`, fundo: `linear-gradient(180deg, ${p.cartao[0]} 0 58%, ${p.cartao[1]} 58%)` },
        { ...f, legenda: `${p.curto}: detalhe das camadas da impressão`, zoom: 1.9 },
      ];
    }
    fichas[p.id] = {
      id: p.id,
      titulo: p.nome,
      chamada: p.chamada || p.resumo,
      fotos: galeria,
      cores: p.cores,
      destaques: p.destaques.length ? p.destaques : p.fatos,
      descricao: p.descricao,
      medidas: p.medidas,
      preco,
      personalizavel: p.personalizavel,
      mock: p.exemplo,
    };
  }
  if (!pecas.length) return lojaDosArquivos();
  const usadas = new Set(pecas.flatMap((p) => p.ocasioes));
  return {
    pecas,
    categorias: cats.filter((c) => usadas.has(c.id)).map((c) => ({ id: c.id, nome: c.nome })),
    fichas,
    contato,
    vendas,
    faixa: (cfg.faixa as Faixa | undefined) ?? null,
    duvidas: Array.isArray(cfg.duvidas) && cfg.duvidas.length ? (cfg.duvidas as Duvida[]) : DUVIDAS,
    googleVerificacao: (cfg.seo as { googleVerificacao?: string } | undefined)?.googleVerificacao || GOOGLE_VERIFICACAO,
    doBanco: true,
  };
}

const lerComCache = unstable_cache(
  async () => {
    try {
      return await lerDoBanco();
    } catch {
      return lojaDosArquivos();
    }
  },
  ["loja-v1"],
  { tags: [ETIQUETA_LOJA], revalidate: 300 },
);

/** Tudo o que o site mostra (com cache). */
export async function loja(): Promise<Loja> {
  if (!db) return lojaDosArquivos();
  return lerComCache();
}

export async function fichaDaLoja(id: string) {
  const l = await loja();
  const p = l.pecas.find((x) => x.id === id);
  const f = l.fichas[id];
  return p && f ? { peca: p, ficha: f, loja: l } : null;
}

export const linkZapDe = (whatsapp: string, msg: string) => `https://wa.me/${whatsapp}?text=${encodeURIComponent(msg)}`;
