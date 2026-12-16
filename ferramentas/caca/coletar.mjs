// Coleta do caça-produtos pela GeckoAPI.
//   node coletar.mjs descobrir [--simular] [--dia AAAA-MM-DD]
//     busca na Shopee e no ML os termos de descoberta e grava rodadas/<dia>/descoberta.json
//   node coletar.mjs validar [--simular] [--dia AAAA-MM-DD]
// CACA_DADOS=<pasta> muda onde ficam rodadas/ e cache/ (padrão: esta pasta).
//     lê rodadas/<dia>/ideias.json (escrito pelo agente) e grava rodadas/<dia>/medidas.json
// O teto de créditos da rodada vale para as duas etapas somadas (rodadas/<dia>/creditos.json).
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SemCredito, criarCliente, hoje } from "./gecko.mjs";

const PASTA = path.dirname(fileURLToPath(import.meta.url));
// Dados da rodada (rodadas/, cache/) ficam em CACA_DADOS quando definido: o repo da 3D Ecoville é público,
// e as rodadas vão para o repo privado do Viaja Bem (pasta caca-3d/), onde roda o workflow com a chave.
const DADOS = process.env.CACA_DADOS ? path.resolve(process.env.CACA_DADOS) : PASTA;
const args = process.argv.slice(2);
const etapa = args[0];
const simular = args.includes("--simular");
const dia = args.includes("--dia") ? args[args.indexOf("--dia") + 1] : hoje();
const dirRodada = path.join(DADOS, "rodadas", dia);
const config = JSON.parse(await readFile(path.join(PASTA, "config.json"), "utf8"));

const lerJson = async (f, padrao) => {
  try {
    return JSON.parse(await readFile(f, "utf8"));
  } catch {
    return padrao;
  }
};
const gravar = async (nome, dados) => {
  await mkdir(dirRodada, { recursive: true });
  await writeFile(path.join(dirRodada, nome), JSON.stringify(dados, null, 2) + "\n");
};

const arqCreditos = path.join(dirRodada, "creditos.json");
const base = await lerJson(arqCreditos, { gastos: 0, chamadas: [] });
const jaGasto = base.gastos;
const cliente = criarCliente({ teto: config.tetoCreditosRodada - jaGasto, pasta: DADOS, simular, dia });
// grava o gasto a cada passo (e se o processo for interrompido), para nunca perder a conta da rodada
const salvarCreditos = async () => {
  if (simular) return;
  const chamadas = (base.chamadas ?? []).concat(cliente.log.map(({ op, creditos, status, cache }) => ({ op, creditos, status, cache })));
  await gravar("creditos.json", { ...base, gastos: jaGasto + cliente.gastos, teto: config.tetoCreditosRodada, chamadas });
};
for (const sinal of ["SIGINT", "SIGTERM"]) {
  process.on(sinal, async () => {
    await salvarCreditos();
    process.exit(130);
  });
}

const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "");
const slugMl = (termo) => semAcento(termo).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Preço em centavos: número em reais (29.9) ou texto ("R$ 29,90"). */
export function centavos(v) {
  if (v == null) return null;
  if (typeof v === "number") return Number.isFinite(v) && v > 0 ? Math.round(v * 100) : null;
  const m = String(v).replace(/\s/g, "").match(/(\d{1,3}(?:\.\d{3})*|\d+)(?:,(\d{1,2}))?/);
  if (!m) return null;
  return Number(m[1].replace(/\./g, "")) * 100 + Number((m[2] ?? "0").padEnd(2, "0"));
}

/** Primeiro número encontrado entre os nomes de campo possíveis (os campos da GeckoAPI variam por loja). */
function numero(obj, nomes) {
  for (const n of nomes) {
    const v = n.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (typeof v === "string") {
      const m = v.replace(/\./g, "").match(/(\d+)\s*(mil)?/i);
      if (m) return Number(m[1]) * (m[2] ? 1000 : 1);
    }
  }
  return null;
}

const itensDe = (json) => json?.data?.items ?? json?.data?.products ?? json?.data?.results ?? [];
const precoDe = (it) => centavos(it.price ?? it.cashPrice ?? it.salePrice ?? it.priceMin ?? it.currentPrice);
// ML: soldCountReported/soldCountLowerBound são a faixa que o próprio ML mostra ("+5 mil vendidos"), um piso, não o total.
const vendidosDe = (it) => numero(it, ["soldCount", "soldCountReported", "soldCountLowerBound", "soldCountText", "sold", "historicalSold", "sales", "salesCount", "soldQuantity", "sold_quantity", "vendidos"]);
const avaliacoesDe = (it) => numero(it, ["aggregateRating.reviewCount", "aggregateRating.ratingCount", "reviewCount", "ratingCount", "reviews"]);
const estrelasDe = (it) => numero(it, ["aggregateRating.ratingValue", "aggregateRating.rating", "rating", "ratingStar"]);
const eh3d = (titulo) => /(^|[^a-z0-9])3\s?d([^a-z0-9]|$)|impress[aã]o 3|impresso em 3/i.test(semAcento(titulo));

const falhas = {};
async function chamar(corpo) {
  const op = `${corpo.target}:${corpo.type}`;
  if ((falhas[op] ?? 0) >= 2) return { erro: `${op} desligado nesta rodada depois de 2 falhas` };
  try {
    return await cliente.extrair(corpo);
  } catch (e) {
    if (e instanceof SemCredito) throw e;
    // limite da loja (429) depois das novas tentativas não desliga a operação: a próxima ideia tenta de novo
    if (!/GeckoAPI 429/.test(e.message)) falhas[op] = (falhas[op] ?? 0) + 1;
    return { erro: e.message };
  }
}

function anuncios(json, canal, em) {
  return itensDe(json)
    .map((it) => ({
      canal,
      titulo: it.name ?? it.title ?? "",
      preco: precoDe(it),
      vendidos: vendidosDe(it),
      avaliacoes: avaliacoesDe(it),
      estrelas: estrelasDe(it),
      maisVendido: it.isBestSeller === true,
      patrocinado: it.isSponsored === true || it.sponsored === true,
      vendedor: it.sellerName ?? it.shopName ?? it.seller?.name ?? null,
      url: it.url ?? it.offerUrl ?? it.productUrl ?? null,
      em,
    }))
    .filter((a) => a.titulo);
}

async function descobrir() {
  const em = new Date().toISOString();
  const saida = { dia, termos: [], anuncios: [], erros: [] };
  for (const termo of config.descoberta.termos) {
    saida.termos.push(termo);
    if (config.canais?.shopee !== false) {
      const shopee = await chamar({ target: "shopee.com.br", type: "plp", keyword: termo });
      if (shopee.erro) saida.erros.push({ termo, canal: "shopee", erro: shopee.erro });
      else saida.anuncios.push(...anuncios(shopee, "shopee", em));
    }
    const url = `https://lista.mercadolivre.com.br/${slugMl(termo)}`;
    const ml = await chamar({ target: "mercadolivre.com.br", type: "plp", url });
    if (ml.erro) saida.erros.push({ termo, canal: "mercadolivre", erro: ml.erro });
    else saida.anuncios.push(...anuncios(ml, "mercadolivre", em));
    await salvarCreditos();
  }
  saida.anuncios.sort((a, b) => (b.vendidos ?? -1) - (a.vendidos ?? -1));
  await gravar("descoberta.json", saida);
  return `descoberta: ${saida.anuncios.length} anúncios de ${saida.termos.length} termos, ${saida.erros.length} erros`;
}

async function validarIdeia(ideia, em) {
  const m = { id: ideia.id };
  // Mercado Livre: busca (preços e faixas de vendidos) + os 2 primeiros anúncios abertos (avaliações)
  const urlMl = `https://lista.mercadolivre.com.br/${slugMl(ideia.termo)}`;
  const plp = await chamar({ target: "mercadolivre.com.br", type: "plp", url: urlMl });
  if (plp.erro) m.ml = { erro: plp.erro, url: urlMl, em };
  else {
    const lista = anuncios(plp, "mercadolivre", em);
    const organicos = lista.filter((a) => !a.patrocinado);
    const top10 = organicos.slice(0, 10);
    // anúncio aberto (1 crédito cada) só dos 2 primeiros: traz o nº de avaliações, que a busca não mostra
    const avaliacoesTop = [];
    for (const a of organicos.slice(0, 2)) {
      if (!a.url) continue;
      const pdp = await chamar({ target: "mercadolivre.com.br", type: "pdp", url: a.url });
      if (pdp.erro) continue;
      avaliacoesTop.push(avaliacoesDe(pdp.data ?? {}) ?? 0);
    }
    const comVendidos = top10.filter((a) => a.vendidos != null);
    m.ml = {
      url: urlMl,
      em,
      anuncios: lista.length,
      precos: organicos.map((a) => a.preco).filter(Boolean),
      vendedores: new Set(lista.map((a) => a.vendedor).filter(Boolean)).size,
      concorrentes3d: lista.filter((a) => eh3d(a.titulo)).length,
      maisVendidos: lista.filter((a) => a.maisVendido).length,
      avaliacoesTop,
      // soma das faixas "+N vendidos" dos 10 primeiros anúncios orgânicos (piso, não total)
      vendidosSoma: comVendidos.length ? comVendidos.reduce((s, a) => s + a.vendidos, 0) : null,
      exemplos: top10.slice(0, 3).map(({ titulo, preco, vendidos, url }) => ({ titulo, preco, vendidos, url })),
    };
  }
  // Shopee: a busca pela GeckoAPI traz avaliações por anúncio; vendidos vieram nulos em dez/2026 (fica o campo, se voltar)
  const sp = config.canais?.shopee === false ? { desligado: true } : await chamar({ target: "shopee.com.br", type: "plp", keyword: ideia.termo });
  if (sp.desligado) m.shopee = null;
  else if (sp.erro) m.shopee = { erro: sp.erro, em };
  else {
    const lista = anuncios(sp, "shopee", em).filter((a) => !a.patrocinado);
    const comVendidos = lista.filter((a) => a.vendidos != null);
    m.shopee = {
      url: `https://shopee.com.br/search?keyword=${encodeURIComponent(ideia.termo)}`,
      em,
      anuncios: lista.length,
      precos: lista.map((a) => a.preco).filter(Boolean),
      vendidosSoma: comVendidos.length ? comVendidos.reduce((s, a) => s + a.vendidos, 0) : null,
      avaliacoesSoma: lista.reduce((s, a) => s + (a.avaliacoes ?? 0), 0),
      concorrentes3d: lista.filter((a) => eh3d(a.titulo)).length,
      exemplos: [...lista].sort((a, b) => (b.avaliacoes ?? 0) - (a.avaliacoes ?? 0)).slice(0, 3).map(({ titulo, preco, avaliacoes, url }) => ({ titulo, preco, avaliacoes, url })),
    };
  }
  // Amazon: só quando o agente marcar a ideia (produto que vende lá)
  if (ideia.amazon) {
    const urlAmz = `https://www.amazon.com.br/s?k=${encodeURIComponent(ideia.termo).replace(/%20/g, "+")}`;
    const amz = await chamar({ target: "amazon.com.br", type: "plp", url: urlAmz });
    if (amz.erro) m.amazon = { erro: amz.erro, url: urlAmz, em };
    else {
      const lista = anuncios(amz, "amazon", em);
      m.amazon = {
        url: urlAmz,
        em,
        anuncios: lista.length,
        precos: lista.map((a) => a.preco).filter(Boolean),
        avaliacoesTop: lista.slice(0, 5).map((a) => a.avaliacoes ?? 0),
      };
    }
  }
  return m;
}

async function validar() {
  const ideias = await lerJson(path.join(dirRodada, "ideias.json"), null);
  if (!Array.isArray(ideias)) throw new Error(`falta ${path.join(dirRodada, "ideias.json")} (lista de ideias do agente)`);
  const em = new Date().toISOString();
  const medidas = await lerJson(path.join(dirRodada, "medidas.json"), []);
  // ideia com parte que caiu do lado da loja (429, 5xx ou operação desligada) é medida de novo na próxima chamada
  // de "validar": o que já veio está no cache e não paga outra vez
  const caiu = (m) => ["ml", "shopee", "amazon"].some((k) => /GeckoAPI (429|5\d\d)|desligado nesta rodada/.test(m[k]?.erro ?? ""));
  const refazer = new Set(medidas.filter(caiu).map((m) => m.id));
  const feitas = new Set(medidas.filter((m) => !refazer.has(m.id)).map((m) => m.id));
  for (const ideia of ideias.slice(0, config.maxIdeias)) {
    if (feitas.has(ideia.id)) continue;
    const nova = await validarIdeia(ideia, em);
    const i = medidas.findIndex((m) => m.id === ideia.id);
    if (i >= 0) medidas[i] = nova;
    else medidas.push(nova);
    await gravar("medidas.json", medidas); // grava a cada ideia: um teto atingido não perde o que já foi pago
    await salvarCreditos();
  }
  return `validação: ${medidas.length} ideias medidas`;
}

let resumo;
try {
  if (etapa === "descobrir") resumo = await descobrir();
  else if (etapa === "validar") resumo = await validar();
  else {
    console.error("uso: node coletar.mjs descobrir|validar [--simular] [--dia AAAA-MM-DD]");
    process.exit(2);
  }
} catch (e) {
  resumo = `parou: ${e.message}`;
  if (e instanceof SemCredito) base.parou = e.message; // o relatório mostra por que a rodada ficou incompleta
  process.exitCode = 1;
} finally {
  await salvarCreditos();
}
console.log(`${resumo} · créditos nesta etapa: ${cliente.gastos} · total da rodada: ${jaGasto + cliente.gastos}/${config.tetoCreditosRodada}`);
