import assert from "node:assert/strict";
import { test } from "node:test";
import { aplicarCupom, normalizaCodigo, type Cupom } from "../cupom.ts";
import { csv, dinheiroCsv } from "../csv.ts";
import { centavosDeTexto, custoFilamento, falta, situacao, total, valorEstoque } from "../dinheiro.ts";

test("texto em reais vira centavos", () => {
  assert.equal(centavosDeTexto("1.234,56"), 123456);
  assert.equal(centavosDeTexto("R$ 12"), 1200);
  assert.equal(centavosDeTexto("12.5"), 1250);
  assert.equal(centavosDeTexto("1.000"), 100000);
  assert.equal(centavosDeTexto(""), null);
  assert.ok(Number.isNaN(centavosDeTexto("abc")));
  assert.ok(Number.isNaN(centavosDeTexto("-5")));
});

test("total do pedido e situação do pagamento", () => {
  const itens = [{ qtd: 2, precoCentavos: 3000 }, { qtd: 1, precoCentavos: 1000 }];
  assert.equal(total(itens), 7000);
  assert.equal(total(itens, 500, 1500), 8000);
  assert.equal(total(itens, 99999, 0), 0);
  assert.equal(total([{ qtd: 1, precoCentavos: null }]), null);
  assert.equal(situacao(null, 0), "sem_valor");
  assert.equal(situacao(8000, 0), "a_receber");
  assert.equal(situacao(8000, 4000), "parcial");
  assert.equal(situacao(8000, 8000), "pago");
  assert.equal(falta(8000, 3000), 5000);
  assert.equal(falta(8000, 9000), 0);
});

test("estoque a preço de custo", () => {
  assert.equal(custoFilamento(250, 12000), 3000);
  assert.equal(valorEstoque([
    { unidade: "un", saldo: 3, custoCentavos: 500 },
    { unidade: "g", saldo: 500, custoCentavos: 10000 },
    { unidade: "un", saldo: -2, custoCentavos: 500 },
    { unidade: "un", saldo: 4, custoCentavos: null },
  ]), 1500 + 5000);
});

const base: Cupom = { codigo: "BEMVINDO", tipo: "percentual", valor: 10, minimoCentavos: null, inicio: null, fim: null, limiteTotal: null, limiteCliente: null, produtos: [], ativo: true };
const itens = [{ peca: "cartucheira", qtd: 2, precoCentavos: 5000 }, { peca: "tampa", qtd: 1, precoCentavos: 2000 }];

test("cupom percentual e valor fixo", () => {
  assert.deepEqual(aplicarCupom(base, itens, { total: 0, cliente: 0 }), { ok: true, descontoCentavos: 1200, msg: "Cupom BEMVINDO: 10% de desconto." });
  const fixo = aplicarCupom({ ...base, tipo: "valor", valor: 50000 }, itens, { total: 0, cliente: 0 });
  assert.equal(fixo.ok && fixo.descontoCentavos, 12000);
  const soCart = aplicarCupom({ ...base, produtos: ["cartucheira"] }, itens, { total: 0, cliente: 0 });
  assert.equal(soCart.ok && soCart.descontoCentavos, 1000);
  assert.equal(normalizaCodigo(" bem vindo "), "BEMVINDO");
});

test("cupom recusado", () => {
  const agora = new Date("2026-12-10T12:00:00Z");
  assert.equal(aplicarCupom(null, itens, { total: 0, cliente: 0 }).ok, false);
  assert.equal(aplicarCupom({ ...base, ativo: false }, itens, { total: 0, cliente: 0 }).ok, false);
  assert.equal(aplicarCupom({ ...base, fim: "2026-12-01T00:00:00Z" }, itens, { total: 0, cliente: 0 }, agora).ok, false);
  assert.equal(aplicarCupom({ ...base, inicio: "2026-12-20T00:00:00Z" }, itens, { total: 0, cliente: 0 }, agora).ok, false);
  assert.equal(aplicarCupom({ ...base, limiteTotal: 5 }, itens, { total: 5, cliente: 0 }).ok, false);
  assert.equal(aplicarCupom({ ...base, limiteCliente: 1 }, itens, { total: 0, cliente: 1 }).ok, false);
  assert.equal(aplicarCupom({ ...base, minimoCentavos: 20000 }, itens, { total: 0, cliente: 0 }).ok, false);
  assert.equal(aplicarCupom({ ...base, produtos: ["caixinhas"] }, itens, { total: 0, cliente: 0 }).ok, false);
  assert.equal(aplicarCupom(base, [{ peca: "tampa", qtd: 1, precoCentavos: null }], { total: 0, cliente: 0 }).ok, false);
});

test("csv no formato brasileiro", () => {
  const t = csv(["Pedido", "Valor", "Obs"], [["3E-ABC", dinheiroCsv(123456), 'diz "oi"; tchau'], ["=1+1", dinheiroCsv(-500), null]]);
  assert.ok(t.startsWith("﻿Pedido;Valor;Obs\r\n"));
  assert.ok(t.includes('3E-ABC;1234,56;"diz ""oi""; tchau"'));
  assert.ok(t.includes("'=1+1;-5,00;"));
});
