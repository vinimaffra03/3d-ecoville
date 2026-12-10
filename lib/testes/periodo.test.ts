import assert from "node:assert/strict";
import { test } from "node:test";
import { fatias, mesVizinho, periodo, periodoDoMes } from "../periodo.ts";

test("mês inteiro com o último dia certo e fuso de Brasília", () => {
  const p = periodoDoMes("2026-02", "2026-12-10");
  assert.equal(p.de, "2026-02-01");
  assert.equal(p.ate, "2026-02-28");
  assert.equal(p.inicio.toISOString(), "2026-02-01T03:00:00.000Z");
  assert.equal(p.fim.toISOString(), "2026-03-01T03:00:00.000Z");
  assert.equal(p.nome, "fevereiro de 2026");
  assert.equal(periodoDoMes("lixo", "2026-12-10").de, "2026-12-01");
});

test("mês vizinho atravessa o ano", () => {
  assert.equal(mesVizinho("2026-01", -1), "2025-12");
  assert.equal(mesVizinho("2026-12", 1), "2027-01");
});

test("períodos prontos e datas escolhidas", () => {
  const h = "2026-12-10";
  assert.deepEqual([periodo({ p: "7d" }, h).de, periodo({ p: "7d" }, h).dias], ["2026-12-04", 7]);
  assert.equal(periodo({}, h).de, "2026-11-11");
  assert.equal(periodo({ p: "mes" }, h).de, "2026-12-01");
  assert.equal(periodo({ p: "mes-anterior" }, h).ate, "2026-11-30");
  assert.equal(periodo({ p: "ano" }, h).de, "2026-01-01");
  const d = periodo({ p: "datas", de: "2026-12-05", ate: "2026-11-20" }, h);
  assert.deepEqual([d.de, d.ate, d.dias], ["2026-11-20", "2026-12-05", 16]);
  assert.equal(periodo({ p: "datas", de: "2026-02-30", ate: "2026-03-01" }, h).chave, "30d");
});

test("fatias por dia até 62 dias, por semana depois", () => {
  assert.equal(fatias(periodo({ p: "7d" }, "2026-12-10")).length, 7);
  const ano = fatias(periodo({ p: "datas", de: "2026-01-01", ate: "2026-12-31" }, "2026-12-31"));
  assert.equal(ano.length, 53);
  assert.equal(ano.at(-1)!.ate, "2026-12-31");
});
