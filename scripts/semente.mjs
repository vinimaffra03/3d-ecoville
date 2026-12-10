// Gera db/0003_dados.sql a partir dos arquivos de hoje (data/pecas.ts, data/produtos.ts, data/contato.ts, data/duvidas.ts),
// para o site ficar idêntico quando passar a ler do banco. Roda com: node scripts/semente.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ts from "typescript";

const raiz = new URL("..", import.meta.url).pathname;
const tmp = join(tmpdir(), "semente-3d");
mkdirSync(tmp, { recursive: true });
for (const f of ["pecas", "produtos", "contato", "duvidas", "site"]) {
  const src = readFileSync(join(raiz, "data", `${f}.ts`), "utf8");
  writeFileSync(join(tmp, `${f}.js`), ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText);
}
const req = createRequire(join(tmp, "x.js"));
const { PECAS, OCASIOES } = req("./pecas.js");
const { fichaMock } = req("./produtos.js");
const { CONTATO, PARCELAS, FRETE_GRATIS } = req("./contato.js");
const { DUVIDAS, PRAZO } = req("./duvidas.js");

const q = (v) => (v === null || v === undefined ? "NULL" : `'${String(v).replace(/'/g, "''")}'`);
const j = (v) => `${q(JSON.stringify(v))}::jsonb`;
const arr = (a) => `ARRAY[${a.map(q).join(",")}]::text[]`;

const linhas = ["-- 3D Ecoville: dados iniciais do painel, gerados por scripts/semente.mjs a partir de data/*.ts. Não sobrescreve o que já existe.", ""];
OCASIOES.forEach((o, i) => linhas.push(`INSERT INTO categoria (id, nome, ordem) VALUES (${q(o.id)}, ${q(o.nome)}, ${i}) ON CONFLICT (id) DO NOTHING;`));
linhas.push("");
PECAS.forEach((p, i) => {
  const f = fichaMock(p);
  const peso = f.medidas.find((m) => m.rotulo === "Peso")?.valor.match(/\d+/)?.[0] ?? null;
  linhas.push(`INSERT INTO produto (id, nome, curto, resumo, chamada, descricao, destaques, fatos, medidas, cores, cartao, claro, categorias, preco_centavos, personalizavel, peso_gramas, exemplo, ativo, ordem) VALUES (${[
    q(p.id), q(p.nome), q(p.curto), q(p.desc), q(f.chamada), j(f.descricao), j(f.destaques), j(p.fatos), j(f.medidas), j(f.cores), j(p.cores), p.claro ? "true" : "false",
    arr(p.ocasioes), p.preco == null ? "NULL" : Math.round(p.preco * 100), f.personalizavel ? "true" : "false", peso ?? "NULL", "true", "true", i,
  ].join(", ")}) ON CONFLICT (id) DO NOTHING;`);
  linhas.push(`INSERT INTO produto_foto (produto_id, url, w, h, legenda, ordem) SELECT ${q(p.id)}, ${q(p.foto)}, ${p.w}, ${p.h}, ${q(`${p.nome}, peça impressa em 3D`)}, 0 WHERE NOT EXISTS (SELECT 1 FROM produto_foto WHERE produto_id = ${q(p.id)});`);
});
linhas.push("");
const cfg = {
  contato: { whatsapp: CONTATO.whatsapp, telefone: CONTATO.telefone, email: CONTATO.email, instagram: CONTATO.instagram, arroba: CONTATO.arroba, bairro: CONTATO.bairro, cep: CONTATO.cep, endereco: CONTATO.endereco, mapa: CONTATO.mapa, horario: "" },
  vendas: { parcelasMax: PARCELAS.max, semJuros: PARCELAS.semJuros, freteGratis: FRETE_GRATIS, freteRegra: "Curitiba e região", prazo: PRAZO, loteMin: 10, pix: "", infinitepay: "" },
  faixa: { ligada: false, texto: "", link: "", inicio: null, fim: null },
  duvidas: DUVIDAS,
  seo: { googleVerificacao: "" },
};
for (const [k, v] of Object.entries(cfg)) linhas.push(`INSERT INTO config (chave, valor) VALUES (${q(k)}, ${j(v)}) ON CONFLICT (chave) DO NOTHING;`);
writeFileSync(join(raiz, "db", "0003_dados.sql"), linhas.join("\n") + "\n");
console.log(`ok: ${OCASIOES.length} categorias, ${PECAS.length} produtos, ${Object.keys(cfg).length} configs`);
