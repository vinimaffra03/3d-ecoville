// Cliente da GeckoAPI (POST /v1/extract) para o caça-produtos.
// - Conta os créditos de cada chamada e recusa passar do teto da rodada.
// - Guarda cada resposta em cache/AAAA-MM-DD/<hash>.json: repetir a mesma busca no dia não gasta.
// - simular: só lê o cache (ou as respostas gravadas em amostras/), nunca chama a API.
// A chave vem de GECKOAPI_KEY no ambiente ou é injetada pelo proxy da sessão na nuvem
// (credencial salva para api.geckoapi.com.br); nunca é impressa.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const URL_EXTRACT = "https://api.geckoapi.com.br/v1/extract";

/** Créditos por operação (catálogo da GeckoAPI, preços de 27/07/2026). */
export const CREDITOS = {
  "mercadolivre.com.br:plp": 1,
  "mercadolivre.com.br:pdp": 1,
  "mercadolivre.com.br:review": 1,
  "amazon.com.br:plp": 1,
  "amazon.com.br:pdp": 1,
  "shopee.com.br:plp": 5,
  "shopee.com.br:pdp": 5,
  "tiktok.com:plp": 5,
  "tiktok.com:pdp": 5,
  "google.com:plp": 1,
};

export class SemCredito extends Error {}

export function hoje(d = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);
}

export const espera = (ms) => new Promise((r) => setTimeout(r, ms));

export function criarCliente({ teto, pasta, simular = false, chave = process.env.GECKOAPI_KEY || "injetada-pelo-proxy", dia = hoje() }) {
  let gastos = 0;
  const log = [];
  const dirCache = path.join(pasta, "cache", dia);
  const dirAmostras = path.join(pasta, "amostras");

  async function lerCache(arquivo) {
    for (const dir of [dirCache, dirAmostras]) {
      try {
        return JSON.parse(await readFile(path.join(dir, arquivo), "utf8"));
      } catch {}
    }
    return null;
  }

  async function extrair(corpo) {
    const op = `${corpo.target}:${corpo.type}`;
    const custo = CREDITOS[op];
    if (custo == null) throw new Error(`operação desconhecida: ${op}`);
    const arquivo = createHash("sha1").update(JSON.stringify(corpo)).digest("hex").slice(0, 16) + ".json";
    const salvo = await lerCache(arquivo);
    if (salvo) {
      log.push({ op, corpo, creditos: 0, cache: true });
      return salvo;
    }
    if (simular) throw new Error(`simulação sem resposta gravada para ${op} ${JSON.stringify(corpo)}`);
    if (gastos + custo > teto) throw new SemCredito(`teto de ${teto} créditos atingido (${gastos} gastos)`);

    // 429 (a loja limitou a GeckoAPI): espera e tenta de novo, até 3 vezes, sem passar do teto
    let res, json;
    for (let tentativa = 1; ; tentativa++) {
      if (gastos + custo > teto) throw new SemCredito(`teto de ${teto} créditos atingido (${gastos} gastos)`);
      const ctrl = new AbortController();
      const relogio = setTimeout(() => ctrl.abort(), 90_000);
      try {
        res = await fetch(URL_EXTRACT, {
          method: "POST",
          headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" },
          body: JSON.stringify(corpo),
          signal: ctrl.signal,
        });
      } finally {
        clearTimeout(relogio);
      }
      // Cobrança: contamos a chamada como gasta mesmo com erro, para nunca passar do teto por engano.
      gastos += custo;
      const texto = await res.text();
      try {
        json = JSON.parse(texto);
      } catch {
        json = { erro: texto.slice(0, 300) };
      }
      log.push({ op, corpo, creditos: custo, status: res.status });
      if (res.status !== 429 || tentativa >= 3) break;
      await espera(60_000 * tentativa);
    }
    if (res.status === 401 || res.status === 403) throw new SemCredito(`GeckoAPI recusou a chave (${res.status}): falta a credencial de api.geckoapi.com.br`);
    if (res.status === 402) throw new SemCredito("a conta da GeckoAPI está sem créditos (402)");
    if (!res.ok) throw new Error(`GeckoAPI ${res.status} em ${op}: ${JSON.stringify(json).slice(0, 300)}`);
    await mkdir(dirCache, { recursive: true });
    await writeFile(path.join(dirCache, arquivo), JSON.stringify(json));
    return json;
  }

  return {
    extrair,
    get gastos() {
      return gastos;
    },
    get log() {
      return log;
    },
    restante: () => teto - gastos,
  };
}
