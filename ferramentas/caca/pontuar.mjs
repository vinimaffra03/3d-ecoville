// Regras puras do caça-produtos: custo de imprimir, taxas, margem por canal, cortes e nota.
// Valores em centavos. Nada aqui chama rede; os testes ficam em pontuar.test.mjs.

export function mediana(valores) {
  const v = (valores ?? []).filter((n) => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : Math.round((v[m - 1] + v[m]) / 2);
}

export function custoProducao(est, custos) {
  if (!est || !Number.isFinite(est.gramas) || !Number.isFinite(est.horas)) return null;
  const filamento = Math.round((est.gramas / 1000) * custos.filamentoCentavosPorKg);
  const maquina = Math.round(est.horas * custos.maquinaCentavosPorHora);
  const embalagem = custos.embalagemCentavos ?? 0;
  // peças que não são filamento (LED, ímã, argola de chaveiro…), estimadas pelo agente com fonte
  const extras = Number.isFinite(est.extrasCentavos) ? est.extrasCentavos : 0;
  return { filamento, maquina, embalagem, extras, total: filamento + maquina + embalagem + extras };
}

export function taxaMercadoLivre(preco, t) {
  if (!preco) return null;
  const comissao = Math.round((preco * t.comissaoPct) / 100);
  const fixo = preco < t.custoFixoAbaixoDeCentavos ? t.custoFixoCentavos : 0;
  return comissao + fixo;
}

export function taxaShopee(preco, t) {
  if (!preco) return null;
  const faixa = t.faixas.find((f) => preco <= f.ateCentavos);
  if (!faixa) return null; // faixa não confirmada: margem em branco
  return Math.round((preco * faixa.comissaoPct) / 100) + faixa.fixoCentavos;
}

export function margem(preco, taxa, custo) {
  if (!preco || taxa == null || custo == null) return null;
  const lucro = preco - taxa - custo;
  return { preco, taxa, custo, lucro, pct: Math.round((lucro / preco) * 100) };
}

const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function contem(texto, palavras) {
  const t = ` ${semAcento(texto)} `;
  return palavras.find((p) => {
    const q = semAcento(p);
    return new RegExp(`(^|[^a-z0-9])${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`).test(t);
  });
}

/** Motivos que tiram a ideia do ranking (com o texto que vai para o relatório). */
export function cortes(ideia, config) {
  const motivos = [];
  const texto = `${ideia.nome} ${ideia.termo} ${(ideia.palavrasExtras ?? []).join(" ")}`;
  const c = config.cortes;
  let p;
  if ((p = contem(texto, c.licenciado))) motivos.push(`marca ou personagem licenciado ("${p}")`);
  if ((p = contem(texto, c.brinquedo))) motivos.push(`brinquedo infantil precisa de certificação do INMETRO ("${p}")`);
  if ((p = contem(texto, c.alimento))) motivos.push(`contato com alimento ("${p}")`);
  if ((p = contem(texto, c.seguranca))) motivos.push(`peça de segurança ("${p}")`);
  const lic = semAcento(ideia.licencaModelo);
  if (lic && /(^|[^a-z])nc([^a-z]|$)|nao comercial|noncommercial|non-commercial/.test(lic)) {
    motivos.push("o modelo 3D tem licença que proíbe venda (NC)");
  }
  const est = ideia.estimativa ?? {};
  if (Number.isFinite(est.maiorLadoMm) && est.maiorLadoMm > config.limites.mesaMm && !est.divideEmPartes) {
    motivos.push(`não cabe na mesa (${est.maiorLadoMm} mm > ${config.limites.mesaMm} mm)`);
  }
  if (Number.isFinite(est.horas) && est.horas > config.limites.horasMax) {
    motivos.push(`impressão longa demais (${est.horas} h > ${config.limites.horasMax} h)`);
  }
  return motivos;
}

const limitar = (n, max) => Math.max(0, Math.min(max, n));
const log10 = (n) => Math.log10(1 + Math.max(0, n ?? 0));

/** Nota de 0 a 100: demanda (40) + margem (30) + concorrência (15) + encaixe (15). */
export function nota(ideia, melhorMargemPct, config, { soDireta = false } = {}) {
  // Shopee: vendidos quando vierem; sem eles, as avaliações somadas da busca
  const vendidosShopee = ideia.shopee?.vendidosSoma ?? 0;
  const avaliacoesShopee = ideia.shopee?.avaliacoesSoma ?? 0;
  const sinalShopee = vendidosShopee > 0 ? limitar(4.5 * log10(vendidosShopee), 20) : limitar(5 * log10(avaliacoesShopee), 20);
  // ML: faixas "+N vendidos" da busca quando vierem; sem elas, o nº de avaliações dos anúncios abertos
  const vendidosMl = ideia.ml?.vendidosSoma ?? 0;
  const avaliacoesMl = (ideia.ml?.avaliacoesTop ?? []).reduce((s, n) => s + (n ?? 0), 0);
  const avaliacoesAmz = (ideia.amazon?.avaliacoesTop ?? []).reduce((s, n) => s + (n ?? 0), 0);
  const sinalMl = vendidosMl > 0 ? limitar(4.5 * log10(vendidosMl), 20) : limitar(6 * log10(avaliacoesMl), 20);
  const canais = [vendidosShopee + avaliacoesShopee, vendidosMl + avaliacoesMl, avaliacoesAmz].filter((n) => n > 0).length;
  const demanda = limitar(
    sinalShopee + sinalMl + limitar(3 * log10(avaliacoesAmz), 5) + (canais >= 2 ? 5 : 0),
    40,
  );

  const min = config.limites.margemMinPct;
  const margemCheia = melhorMargemPct == null || melhorMargemPct < min ? 0 : limitar(10 + ((melhorMargemPct - min) / (70 - min)) * 20, 30);
  const margemPts = soDireta ? margemCheia / 2 : margemCheia;

  const conc3d = ideia.ml?.concorrentes3d;
  const concorrencia = conc3d == null ? 7 : limitar(15 - (conc3d / 20) * 15, 15);

  const est = ideia.estimativa ?? {};
  let encaixe = 0;
  if (Number.isFinite(est.horas)) encaixe += est.horas <= 2 ? 6 : est.horas <= 4 ? 4 : est.horas <= config.limites.horasMax ? 2 : 0;
  if (est.suporte === false) encaixe += 4;
  if (est.personalizavel) encaixe += 5;

  const partes = {
    demanda: Math.round(demanda),
    margem: Math.round(margemPts),
    concorrencia: Math.round(concorrencia),
    encaixe: Math.round(limitar(encaixe, 15)),
  };
  return { total: partes.demanda + partes.margem + partes.concorrencia + partes.encaixe, partes, canaisComSinal: canais };
}

export function avaliar(ideia, config) {
  const custo = custoProducao(ideia.estimativa, config.custos);
  const precoMl = mediana(ideia.ml?.precos);
  const precoShopee = mediana(ideia.shopee?.precos);
  const precoAmazon = mediana(ideia.amazon?.precos);
  const precoRef = precoMl ?? precoShopee ?? precoAmazon;
  const total = custo?.total ?? null;
  const margens = {
    mercadolivre: margem(precoMl, taxaMercadoLivre(precoMl, config.taxas.mercadolivre), total),
    shopee: margem(precoShopee, taxaShopee(precoShopee, config.taxas.shopee), total),
    direta: margem(precoRef, 0, total),
  };
  const { margemMinPct: min, lucroMinCentavos: lucroMin } = config.limites;
  const passa = (m) => m && m.pct >= min && m.lucro >= lucroMin;
  // Onde vender: os marketplaces que passam na margem e no lucro; sem nenhum, a venda direta (Instagram + site),
  // que entra com metade dos pontos de margem porque depende de tráfego próprio
  const canais = [["mercadolivre", "Mercado Livre"], ["shopee", "Shopee"]].filter(([k]) => passa(margens[k])).map(([, nome]) => nome);
  const soDireta = !canais.length && passa(margens.direta);
  const marketplaces = [margens.mercadolivre, margens.shopee].filter(Boolean);
  const melhorMarketplace = marketplaces.length ? Math.max(...marketplaces.map((m) => m.pct)) : null;
  const motivos = cortes(ideia, config);
  if (!motivos.length && precoRef == null) motivos.push("sem preço medido em nenhum canal");
  else if (!motivos.length && custo && !canais.length && !soDireta) {
    const melhor = Math.max(melhorMarketplace ?? -Infinity, margens.direta?.pct ?? -Infinity);
    const lucroMax = Math.max(...Object.values(margens).filter(Boolean).map((m) => m.lucro), -Infinity);
    motivos.push(melhor < min ? `margem baixa em todos os canais (${melhor}% < ${min}%)` : `lucro por peça baixo (R$ ${(lucroMax / 100).toFixed(2).replace(".", ",")})`);
  }
  const ondeVender = canais.length ? [...canais, "Instagram + site"] : soDireta ? ["Instagram + site"] : [];
  const n = nota(ideia, canais.length ? melhorMarketplace : soDireta ? margens.direta.pct : melhorMarketplace, config, { soDireta });
  return { ...ideia, custo, precos: { mercadolivre: precoMl, shopee: precoShopee, amazon: precoAmazon }, margens, ondeVender, soDireta, nota: n, cortes: motivos };
}

export function ranking(ideias, config) {
  const avaliadas = ideias.map((i) => avaliar(i, config));
  const aprovadas = avaliadas.filter((a) => !a.cortes.length).sort((a, b) => b.nota.total - a.nota.total);
  const descartadas = avaliadas.filter((a) => a.cortes.length);
  return { aprovadas, descartadas };
}
