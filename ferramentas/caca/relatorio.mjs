// Junta ideias.json (agente) + medidas.json (GeckoAPI), pontua e gera o relatório da rodada.
//   node relatorio.mjs [--dia AAAA-MM-DD]
// Saída: rodadas/<dia>/resultado.json, rodadas/<dia>/relatorio.html e historico.json atualizado
// (em CACA_DADOS quando definido).
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hoje } from "./gecko.mjs";
import { ranking } from "./pontuar.mjs";

const PASTA = path.dirname(fileURLToPath(import.meta.url));
const DADOS = process.env.CACA_DADOS ? path.resolve(process.env.CACA_DADOS) : PASTA;
const args = process.argv.slice(2);
const dia = args.includes("--dia") ? args[args.indexOf("--dia") + 1] : hoje();
const dir = path.join(DADOS, "rodadas", dia);
const ler = async (f, padrao) => {
  try {
    return JSON.parse(await readFile(f, "utf8"));
  } catch {
    if (padrao !== undefined) return padrao;
    throw new Error(`não achei ${f}`);
  }
};

const config = await ler(path.join(PASTA, "config.json"));
const ideias = await ler(path.join(dir, "ideias.json"));
const medidas = await ler(path.join(dir, "medidas.json"), []);
const creditos = await ler(path.join(dir, "creditos.json"), { gastos: 0 });
const porId = new Map(medidas.map((m) => [m.id, m]));
const juntas = ideias.map((i) => ({ ...i, ...(porId.get(i.id) ?? {}), medida: porId.has(i.id) }));
// ideia sem medida ainda (validação em andamento) fica fora do ranking e dos descartes
const pendentes = juntas.filter((j) => !j.medida);
const { aprovadas, descartadas } = ranking(juntas.filter((j) => j.medida), config);
const top = aprovadas.slice(0, config.topRelatorio);

await writeFile(path.join(dir, "resultado.json"), JSON.stringify({ dia, creditos: creditos.gastos, aprovadas, descartadas }, null, 2) + "\n");

// Histórico: o que já foi visto e o que foi descartado (o agente lê antes da próxima rodada)
const arqHist = path.join(DADOS, "historico.json");
const hist = await ler(arqHist, { ideias: {} });
for (const a of aprovadas) hist.ideias[a.id] = { ...(hist.ideias[a.id] ?? {}), nome: a.nome, ultimaRodada: dia, nota: a.nota.total, status: hist.ideias[a.id]?.status === "escolhida" ? "escolhida" : "no-ranking" };
for (const d of descartadas) hist.ideias[d.id] = { ...(hist.ideias[d.id] ?? {}), nome: d.nome, ultimaRodada: dia, status: "descartada", motivo: d.cortes.join("; ") };
await writeFile(arqHist, JSON.stringify(hist, null, 2) + "\n");

// ---------- HTML ----------
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const reais = (c) => (c == null ? "—" : `R$ ${(c / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
const int = (n) => (n == null ? "—" : Number(n).toLocaleString("pt-BR"));
const dataBr = (iso) => {
  const [a, m, d] = String(iso).slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
};
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const mesBr = (iso) => `${MESES[Number(iso.slice(5, 7)) - 1]} de ${iso.slice(0, 4)}`;
const link = (url, texto) => (url ? `<a href="${esc(url)}">${esc(texto)}</a>` : esc(texto));

const PARTES = [
  ["demanda", "Demanda", 40],
  ["margem", "Margem", 30],
  ["concorrencia", "Pouca concorrência", 15],
  ["encaixe", "Encaixe na produção", 15],
];

function barra(n) {
  return `<div class="barra" role="img" aria-label="Nota ${n.total} de 100">${PARTES.map(([k, nome]) => (n.partes[k] ? `<span class="p-${k}" style="width:${n.partes[k]}%" title="${nome}: ${n.partes[k]}"></span>` : "")).join("")}</div>`;
}

function sinais(a) {
  const s = [];
  if (a.shopee && !a.shopee.erro) {
    const sinal = a.shopee.vendidosSoma ? `<b>${int(a.shopee.vendidosSoma)}</b> vendidos somados` : `<b>${int(a.shopee.avaliacoesSoma)}</b> avaliações somadas`;
    s.push(`Shopee: ${sinal} em ${int(a.shopee.anuncios)} anúncios (${link(a.shopee.url, "busca")})`);
  }
  if (a.ml && !a.ml.erro) {
    const av = (a.ml.avaliacoesTop ?? []).reduce((x, y) => x + y, 0);
    const vend = a.ml.vendidosSoma != null ? `<b>+${int(a.ml.vendidosSoma)}</b> vendidos nos 10 primeiros (faixas do ML), ` : "";
    const mais = a.ml.maisVendidos ? `, ${int(a.ml.maisVendidos)} com selo "mais vendido"` : "";
    s.push(`Mercado Livre: ${vend}<b>${int(av)}</b> avaliações nos 2 primeiros; ${int(a.ml.anuncios)} anúncios, ${int(a.ml.concorrentes3d)} de impressão 3D${mais} (${link(a.ml.url, "busca")})`);
  }
  if (a.amazon && !a.amazon.erro) {
    const av = (a.amazon.avaliacoesTop ?? []).reduce((x, y) => x + y, 0);
    s.push(av
      ? `Amazon: <b>${int(av)}</b> avaliações nos 5 primeiros (${link(a.amazon.url, "busca")})`
      : `Amazon: ${int(a.amazon.anuncios)} anúncios, preço mediano <b>${reais(a.precos?.amazon)}</b> (a busca não mostra avaliações; ${link(a.amazon.url, "busca")})`);
  }
  if (a.social?.sinal) s.push(`Instagram/TikTok (qualitativo): ${esc(a.social.sinal)}${(a.social.fontes ?? []).map((u, i) => ` ${link(u, `fonte ${i + 1}`)}`).join("")}`);
  for (const k of ["ml", "shopee", "amazon"]) if (a[k]?.erro) s.push(`<span class="falha">${k === "ml" ? "Mercado Livre" : k === "shopee" ? "Shopee" : "Amazon"}: sem dado (${esc(a[k].erro.slice(0, 120))})</span>`);
  return s.map((x) => `<li>${x}</li>`).join("");
}

function margens(a) {
  const linhas = [
    ["Mercado Livre", a.margens.mercadolivre, "Clássico, a conferir"],
    ["Shopee", a.margens.shopee, a.precos.shopee && !a.margens.shopee ? "faixa de taxa não conferida" : "CNPJ, a conferir"],
    ["Instagram + site", a.margens.direta, "venda direta, sem taxa de marketplace"],
  ].filter(([nome]) => nome !== "Shopee" || config.canais?.shopee !== false);
  return `<div class="scroll"><table><thead><tr><th>Canal</th><th>Preço mediano</th><th>Taxas</th><th>Lucro por peça</th><th>Margem</th></tr></thead><tbody>${linhas
    .map(([nome, m, nota]) => `<tr><td>${nome}<small>${nota}</small></td><td>${reais(m?.preco)}</td><td>${reais(m?.taxa)}</td><td class="${m && m.lucro < 0 ? "neg" : ""}">${reais(m?.lucro)}</td><td>${m ? `${m.pct}%` : "—"}</td></tr>`)
    .join("")}</tbody></table></div>`;
}

function cartao(a, i) {
  const e = a.estimativa ?? {};
  return `<article class="cartao">
  <header><span class="pos">${i + 1}</span><div><h3>${esc(a.nome)}</h3><p class="termo">busca: “${esc(a.termo)}”</p></div><span class="nota">${a.nota.total}<small>/100</small></span></header>
  ${barra(a.nota)}
  <p class="onde"><b>Onde vender:</b> ${esc((a.ondeVender ?? []).join(", "))}${a.soDireta ? " (no Mercado Livre e na Shopee a taxa come a margem)" : ""}</p>
  ${a.porque ? `<p>${esc(a.porque)}</p>` : ""}
  <h4>Por que vende</h4><ul class="sinais">${sinais(a)}</ul>
  <h4>Custo de imprimir (estimado)</h4>
  <p class="custo">${reais(a.custo?.total)} por peça · ${int(e.gramas)} g de filamento (${reais(a.custo?.filamento)}) + ${String(e.horas ?? "—").replace(".", ",")} h de máquina (${reais(a.custo?.maquina)}) + embalagem (${reais(a.custo?.embalagem)})${a.custo?.extras ? ` + peças (${reais(a.custo.extras)})` : ""}${e.fonte ? `<small>${esc(e.fonte)}</small>` : ""}</p>
  ${margens(a)}
  ${a.riscos ? `<h4>Atenção</h4><p>${esc(a.riscos)}</p>` : ""}
  <h4>Teste sugerido</h4><p>${esc(a.teste ?? "Imprimir um lote de 5, fotografar na mesa e anunciar no Mercado Livre (Clássico) pelo preço mediano; medir visitas e vendas em 14 dias.")}</p>
</article>`;
}

const primeiro = top[0];
const titulo = primeiro
  ? `${primeiro.nome} lidera a análise de ${mesBr(dia)} com nota ${primeiro.nota.total}`
  : `Nenhuma ideia passou pelos cortes em ${mesBr(dia)}`;
const tx = config.taxas;
const html = `<title>Caça-produtos 3D</title>
<meta name="claude:search" content="Relatório mensal da 3D Ecoville com os produtos que valem a pena imprimir em 3D e vender. Ranking com nota, sinais de venda no Mercado Livre, Shopee e Amazon, custo estimado e margem por canal, e a lista do que foi descartado e por quê.">
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Gabarito:wght@600;800&family=Instrument+Sans:wght@400;600&display=swap" rel="stylesheet">
<style>
:root{color-scheme:light dark;--bg:light-dark(#f6f3ea,#101c13);--card:light-dark(#fffdf7,#18291c);--ink:light-dark(#16241a,#eef0e6);--meio:light-dark(#4f5d52,#a9b5a8);--linha:light-dark(#dcd8ca,#2c4231);--verde:#1E3F26;--folha:#5E9F2C;--latao:#EFBF3A;--verm:#D8432F;--azul:light-dark(#2f6f8f,#6fb3d2)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 "Instrument Sans",system-ui,sans-serif;overflow-x:clip}
.band{padding-block:clamp(28px,4vw,56px);padding-left:max(5vw,16px,env(safe-area-inset-left,0px));padding-right:max(5vw,16px,env(safe-area-inset-right,0px))}
.wrap{max-width:1100px;margin:0 auto}
.topo{background:var(--verde);color:#f3efe2;margin-top:calc(-1*env(safe-area-inset-top,0px));padding-top:calc(env(safe-area-inset-top,0px) + 2.5rem)}
.topo p{color:#cfd8c9;margin:.2rem 0}
h1{font:800 clamp(30px,5vw,48px)/1.05 Gabarito,system-ui,sans-serif;margin:.4rem 0 1rem;max-width:22ch}
h2{font:800 26px/1.1 Gabarito,system-ui,sans-serif;margin:0 0 1rem}
h3{font:800 21px/1.15 Gabarito,system-ui,sans-serif;margin:0}
h4{font:600 15px/1.3 "Instrument Sans",sans-serif;margin:1.1rem 0 .3rem;color:var(--meio)}
.numeros{display:flex;flex-wrap:wrap;gap:1.2rem 2.5rem;margin-top:1.4rem}
.numeros b{display:block;font:800 34px/1 Gabarito,sans-serif;color:var(--latao)}
.ranking{list-style:none;padding:0;margin:0;display:grid;gap:.55rem}
.ranking li{display:grid;grid-template-columns:minmax(0,13em) minmax(0,1fr) 3em;gap:.8rem;align-items:center}
.ranking .n{text-align:right;font-weight:600}
.barra{display:flex;gap:2px;height:14px;background:var(--linha);border-radius:4px;overflow:hidden}
.barra span{display:block;height:100%}
.p-demanda{background:var(--folha)}.p-margem{background:var(--latao)}.p-concorrencia{background:var(--azul)}.p-encaixe{background:var(--verm)}
.legenda{display:flex;flex-wrap:wrap;gap:.4rem 1.2rem;font-size:14px;color:var(--meio);margin:.9rem 0 0}
.legenda i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:.35rem;vertical-align:-1px}
.cartoes{display:grid;gap:1.2rem}
.cartao{background:var(--card);border:1px solid var(--linha);border-radius:10px;padding:clamp(16px,3vw,28px)}
.cartao header{display:flex;gap:.9rem;align-items:flex-start;margin-bottom:.8rem}
.cartao header div{flex:1}
.pos{font:800 28px/1 Gabarito,sans-serif;color:var(--folha)}
.nota{font:800 30px/1 Gabarito,sans-serif}.nota small{font-size:14px;color:var(--meio)}
.termo{margin:.15rem 0 0;color:var(--meio);font-size:14px}
.sinais{margin:0;padding-left:1.1rem}.sinais li{margin:.2rem 0}
.falha{color:var(--meio)}
small{display:block;color:var(--meio);font-size:13px}
.custo{margin:0}
table{border-collapse:collapse;width:100%;font-size:15px;margin-top:.6rem}
th,td{text-align:left;padding:.45rem .6rem .45rem 0;border-bottom:1px solid var(--linha);vertical-align:top}
th{font-weight:600;color:var(--meio);font-size:13px}
td.neg{color:var(--verm);font-weight:600}
td+td{white-space:nowrap}
a{color:inherit;text-underline-offset:2px}
.scroll{overflow-x:auto}
.descartes li{margin:.35rem 0}
.ranking li small{display:block;color:var(--meio);font-size:13px}
.onde{margin:.6rem 0 0}
.aviso{border-left:4px solid var(--latao);padding:.6rem .9rem;background:var(--card);margin:0}
.rodape{color:var(--meio);font-size:14px}
.rodape p{margin:.4rem 0;max-width:75ch}
@media(max-width:600px){.ranking li{grid-template-columns:minmax(0,1fr) 2.5em}.ranking li .barra{grid-column:1/-1;order:3}table{font-size:13px}}
</style>
<section class="band topo"><div class="wrap">
<p>3D Ecoville · caça-produtos de ${mesBr(dia)} · ${dataBr(dia)}</p>
<h1>${esc(titulo)}</h1>
<p>Os ${top.length || "10"} produtos que dá para imprimir aqui e que já vendem no Mercado Livre e na Shopee, com custo estimado e margem por canal, incluindo a venda direta pelo Instagram e pelo site.</p>
<div class="numeros"><div><b>${top.length}</b>ideias no ranking</div><div><b>${descartadas.length}</b>descartadas</div><div><b>${int(creditos.gastos)}</b>créditos da GeckoAPI</div></div>
</div></section>
<section class="band"><div class="wrap">
<h2>Ranking</h2>
<ol class="ranking">${top.map((a) => `<li><span>${esc(a.nome)}${a.soDireta ? `<small>só Instagram + site</small>` : ""}</span>${barra(a.nota)}<span class="n">${a.nota.total}</span></li>`).join("")}</ol>
<p class="legenda">${PARTES.map(([k, nome, max]) => `<span><i class="p-${k}"></i>${nome} (até ${max})</span>`).join("")}</p>
</div></section>
<section class="band"><div class="wrap cartoes">${top.map(cartao).join("")}</div></section>
${pendentes.length ? `<section class="band"><div class="wrap"><p class="aviso"><b>${creditos.parou ? "Sem medição nesta rodada" : "Ainda em medição"}:</b> ${pendentes.map((p) => esc(p.nome)).join(", ")}. ${creditos.parou ? `Motivo: ${esc(creditos.parou)}.` : "O relatório é atualizado nesta mesma página quando a medição terminar."}</p></div></section>` : ""}
<section class="band"><div class="wrap">
<h2>Descartadas e por quê</h2>
<ul class="descartes">${descartadas.length ? descartadas.map((d) => `<li><b>${esc(d.nome)}</b>: ${esc(d.cortes.join("; "))}</li>`).join("") : "<li>Nenhuma.</li>"}</ul>
</div></section>
<section class="band rodape"><div class="wrap">
<p><b>Como ler.</b> Demanda vem das faixas de vendidos que o próprio Mercado Livre mostra (“+5 mil vendidos” conta como 5.000, um piso), das avaliações dos 2 primeiros anúncios do ML e das avaliações somadas na Shopee (a Shopee não mostrou vendidos pela GeckoAPI nesta rodada; avaliação é indício, não venda). Instagram e TikTok entram como sinal qualitativo de busca na web. Custo de impressão e gramas são estimativas até a peça ser fatiada de verdade. Um produto entra no ranking quando passa nos cortes em algum canal (margem de ${config.limites.margemMinPct}% e lucro de ${reais(config.limites.lucroMinCentavos)} por peça); se só passa na venda direta, aparece como “só Instagram + site” e leva metade dos pontos de margem, porque depende de tráfego próprio. A coluna “Instagram + site” é o preço mediano do marketplace sem as taxas: serve para comparar, não é um preço observado.</p>
<p><b>Taxas a conferir.</b> Mercado Livre ${tx.mercadolivre.modalidade} ${tx.mercadolivre.comissaoPct}% (${esc(tx.mercadolivre.comissaoFaixa)}) + ${reais(tx.mercadolivre.custoFixoCentavos)} abaixo de ${reais(tx.mercadolivre.custoFixoAbaixoDeCentavos)}. ${esc(tx.mercadolivre.custoFixoNota)} Shopee ${tx.shopee.conta}: ${tx.shopee.faixas.map((f) => `${f.comissaoPct}% + ${reais(f.fixoCentavos)} até ${reais(f.ateCentavos)}`).join("; ")}. ${esc(tx.shopee.faixasNota)} Fontes de ${dataBr(tx.conferidoEm)}: ${[...tx.mercadolivre.fontes, ...tx.shopee.fontes].map((u, i) => link(u, `[${i + 1}]`)).join(" ")}.</p>
<p><b>Cortes automáticos.</b> Marca ou personagem licenciado, brinquedo infantil (INMETRO), contato com alimento, peça de segurança, modelo 3D com licença NC, peça maior que a mesa (${config.limites.mesaMm} mm) ou acima de ${config.limites.horasMax} h, margem abaixo de ${config.limites.margemMinPct}% ou lucro abaixo de ${reais(config.limites.lucroMinCentavos)} por peça.</p>
</div></section>`;

await writeFile(path.join(dir, "relatorio.html"), html);
console.log(`relatório: ${top.length} no ranking, ${descartadas.length} descartadas → ${path.join(dir, "relatorio.html")}`);
