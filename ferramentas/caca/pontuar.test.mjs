import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { avaliar, cortes, custoProducao, mediana, ranking, taxaMercadoLivre, taxaShopee } from "./pontuar.mjs";

const config = JSON.parse(readFileSync(new URL("./config.json", import.meta.url), "utf8"));

const base = {
  id: "porta-medalhas",
  nome: "Porta-medalhas hexagonal",
  termo: "porta medalhas",
  estimativa: { gramas: 60, horas: 2.5, maiorLadoMm: 150, suporte: false, personalizavel: true },
  ml: { precos: [2890, 3490, 2990], avaliacoesTop: [120, 40, 8], concorrentes3d: 6 },
  shopee: { precos: [2500, 2700], vendidosSoma: 900 },
};

test("mediana ignora vazios e zeros", () => {
  assert.equal(mediana([3, 1, 2]), 2);
  assert.equal(mediana([4, 2]), 3);
  assert.equal(mediana([0, null, undefined]), null);
});

test("custo: filamento + máquina + embalagem + peças", () => {
  const c = custoProducao({ gramas: 60, horas: 2.5 }, { filamentoCentavosPorKg: 12000, maquinaCentavosPorHora: 150, embalagemCentavos: 250 });
  assert.deepEqual(c, { filamento: 720, maquina: 375, embalagem: 250, extras: 0, total: 1345 });
  const comLed = custoProducao({ gramas: 60, horas: 2.5, extrasCentavos: 900 }, { filamentoCentavosPorKg: 12000, maquinaCentavosPorHora: 150, embalagemCentavos: 250 });
  assert.equal(comLed.total, 2245);
  assert.equal(custoProducao({ gramas: 60 }, config.custos), null);
});

test("ML: tarifa fixa só abaixo de R$ 79", () => {
  const t = config.taxas.mercadolivre;
  assert.equal(taxaMercadoLivre(5000, t), 600 + 775);
  assert.equal(taxaMercadoLivre(7900, t), 948);
  assert.equal(taxaMercadoLivre(null, t), null);
});

test("Shopee: faixas conferidas e em branco acima delas", () => {
  const t = config.taxas.shopee;
  assert.equal(taxaShopee(5000, t), 1000 + 450);
  assert.equal(taxaShopee(9000, t), 1260 + 1600);
  assert.equal(taxaShopee(15000, t), null);
});

test("cortes: licenciado, INMETRO, alimento, licença NC, mesa e horas", () => {
  assert.deepEqual(cortes(base, config), []);
  assert.match(cortes({ ...base, nome: "Porta-medalhas do Flamengo" }, config)[0], /licenciado/);
  assert.match(cortes({ ...base, nome: "Brinquedo de encaixe" }, config)[0], /INMETRO/);
  assert.match(cortes({ ...base, nome: "Cortador de biscoito Natal" }, config)[0], /alimento/);
  assert.match(cortes({ ...base, licencaModelo: "CC BY-NC-SA 4.0" }, config)[0], /NC/);
  assert.deepEqual(cortes({ ...base, licencaModelo: "CC BY 4.0" }, config), []);
  assert.match(cortes({ ...base, estimativa: { ...base.estimativa, maiorLadoMm: 400 } }, config)[0], /mesa/);
  assert.deepEqual(cortes({ ...base, estimativa: { ...base.estimativa, maiorLadoMm: 400, divideEmPartes: true } }, config), []);
  assert.match(cortes({ ...base, estimativa: { ...base.estimativa, horas: 9 } }, config)[0], /longa/);
  // "copo" não pode cortar "copos" de "escopo" nem palavras que só contêm o termo
  assert.deepEqual(cortes({ ...base, nome: "Suporte para escopo" }, config), []);
});

test("avaliar: margens por canal e nota de 0 a 100", () => {
  const a = avaliar(base, config);
  assert.equal(a.precos.mercadolivre, 2990);
  assert.equal(a.custo.total, 1345);
  // ML: 2990 − (359 + 775) − 1345 = 511
  assert.equal(a.margens.mercadolivre.lucro, 511);
  // Shopee: 2600 − (520 + 450) − 1345 = 285
  assert.equal(a.margens.shopee.lucro, 285);
  assert.equal(a.margens.direta.lucro, 2990 - 1345);
  assert.ok(a.nota.total >= 0 && a.nota.total <= 100);
  assert.equal(a.nota.canaisComSinal, 2);
  // marketplace abaixo de 40%, mas a venda direta passa: fica, marcada como só Instagram + site
  assert.deepEqual(a.cortes, []);
  assert.equal(a.soDireta, true);
  assert.deepEqual(a.ondeVender, ["Instagram + site"]);
  // nenhum canal passa: cai, com o motivo
  const barato = avaliar({ ...base, ml: { ...base.ml, precos: [1500] }, shopee: { precos: [1500] } }, config);
  assert.match(barato.cortes[0], /margem baixa em todos os canais|lucro por peça baixo/);
});

test("ranking: aprovadas por nota, descartadas com motivo", () => {
  const boa = { ...base, id: "boa", ml: { ...base.ml, precos: [6900, 7900, 8900] }, shopee: { precos: [6500], vendidosSoma: 2000 } };
  const fraca = { ...boa, id: "fraca", shopee: { precos: [6500], vendidosSoma: 3 }, ml: { ...boa.ml, avaliacoesTop: [1] } };
  const proibida = { ...boa, id: "proibida", nome: "Chaveiro Pokémon" };
  const r = ranking([fraca, proibida, boa], config);
  assert.deepEqual(r.aprovadas.map((a) => a.id), ["boa", "fraca"]);
  assert.deepEqual(r.descartadas.map((a) => a.id), ["proibida"]);
});
