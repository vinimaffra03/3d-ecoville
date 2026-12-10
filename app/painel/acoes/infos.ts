"use server";
import { eq } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";
import { config } from "@/db/schema";
import { DUVIDAS, type Duvida } from "@/data/duvidas";
import { conflito, registrar, socioDaAcao, type Resultado, type Socio } from "@/lib/admin";
import { ETIQUETA_LOJA, telefoneIntl } from "@/lib/loja";

// Infos do site: contato, regras de venda, Search Console e as dúvidas do chat.

const txt = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);

async function gravar(eu: Socio, chave: string, valor: unknown, versao?: string): Promise<Resultado | null> {
  const [atual] = await eu.db.select().from(config).where(eq(config.chave, chave)).limit(1);
  if (atual && versao) {
    const c = conflito(versao, atual.atualizadoEm, atual.atualizadoPor);
    if (c) return c;
  }
  await eu.db.insert(config).values({ chave, valor, atualizadoPor: eu.primeiroNome })
    .onConflictDoUpdate({ target: config.chave, set: { valor, atualizadoEm: new Date(), atualizadoPor: eu.primeiroNome } });
  updateTag(ETIQUETA_LOJA);
  revalidatePath("/", "layout");
  return null;
}

export async function salvarContato(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  let zap = txt(f, "whatsapp", 20).replace(/\D/g, "");
  if (zap.length === 10 || zap.length === 11) zap = "55" + zap;
  if (!/^55\d{10,11}$/.test(zap)) return { ok: false, msg: "WhatsApp com DDD, ex.: (41) 99510-8070." };
  const email = txt(f, "email", 160);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, msg: "E-mail inválido." };
  const insta = txt(f, "instagram", 200);
  if (insta && !insta.startsWith("https://")) return { ok: false, msg: "Link do Instagram começa com https://" };
  const ddd = zap.slice(2, 4), resto = zap.slice(4);
  const valor = {
    whatsapp: zap,
    telefone: `(${ddd}) ${resto.slice(0, resto.length - 4)}-${resto.slice(-4)}`,
    telefoneIntl: telefoneIntl(zap),
    email,
    instagram: insta,
    arroba: txt(f, "arroba", 60),
    bairro: txt(f, "bairro", 80),
    cep: txt(f, "cep", 9),
    endereco: txt(f, "endereco", 200),
    mapa: txt(f, "mapa", 400),
    horario: txt(f, "horario", 120),
  };
  const erro = await gravar(eu, "contato", valor, txt(f, "versao", 40));
  if (erro) return erro;
  await registrar(eu, "atualizou o contato do site", null, valor.telefone);
  return { ok: true, msg: "Contato salvo. O site inteiro (rodapé, botões de WhatsApp, Google) usa o novo." };
}

export async function salvarVendas(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const parcelas = Math.round(Number(txt(f, "parcelasMax", 3)));
  const loteMin = Math.round(Number(txt(f, "loteMin", 5)));
  const handle = txt(f, "infinitepay", 40).replace(/^\$/, "");
  if (!(parcelas >= 1 && parcelas <= 24)) return { ok: false, msg: "Parcelas de 1 a 24." };
  if (!(loteMin >= 1 && loteMin <= 10000)) return { ok: false, msg: "Lote mínimo inválido." };
  if (handle && !/^[a-z0-9_.-]{2,40}$/i.test(handle)) return { ok: false, msg: "InfiniteTag: só letras, números, ponto, hífen e sublinhado (sem o $)." };
  const valor = {
    parcelasMax: parcelas,
    semJuros: f.get("semJuros") === "on",
    freteGratis: f.get("freteGratis") === "on",
    freteRegra: txt(f, "freteRegra", 120),
    prazo: txt(f, "prazo", 60) || "2 a 5 dias úteis",
    loteMin,
    pix: txt(f, "pix", 120),
    infinitepay: handle,
  };
  const erro = await gravar(eu, "vendas", valor, txt(f, "versao", 40));
  if (erro) return erro;
  await registrar(eu, "atualizou as regras de venda");
  return { ok: true, msg: "Regras de venda salvas." };
}

export async function salvarSeo(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  let cod = txt(f, "googleVerificacao", 200);
  const m = cod.match(/content="([^"]+)"/);
  if (m) cod = m[1];
  if (cod && !/^[A-Za-z0-9_-]{20,100}$/.test(cod)) return { ok: false, msg: "Cole só o código (ou a tag inteira do Search Console)." };
  const erro = await gravar(eu, "seo", { googleVerificacao: cod });
  if (erro) return erro;
  await registrar(eu, "atualizou o código do Search Console");
  return { ok: true, msg: "Código salvo." };
}

// ---------- dúvidas do chat ----------

async function lerDuvidas(eu: Socio): Promise<Duvida[]> {
  const [c] = await eu.db.select().from(config).where(eq(config.chave, "duvidas")).limit(1);
  return Array.isArray(c?.valor) && c.valor.length ? (c.valor as Duvida[]) : DUVIDAS;
}

export async function salvarDuvida(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const pergunta = txt(f, "pergunta", 120);
  const resposta = txt(f, "resposta", 3000).split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 12);
  if (pergunta.length < 3) return { ok: false, msg: "Escreva a pergunta." };
  if (!resposta.length) return { ok: false, msg: "Escreva a resposta." };
  const lista = await lerDuvidas(eu);
  const id = txt(f, "id", 60);
  const nova: Duvida = { id: id || `d${Date.now().toString(36)}`, pergunta, resposta, ...(f.get("passos") === "on" ? { passos: true } : {}) };
  const i = lista.findIndex((d) => d.id === id);
  const final = i >= 0 ? lista.map((d, k) => (k === i ? nova : d)) : [...lista, nova];
  if (final.length > 30) return { ok: false, msg: "No máximo 30 dúvidas no chat." };
  await gravar(eu, "duvidas", final);
  await registrar(eu, i >= 0 ? "editou a dúvida do chat" : "criou a dúvida do chat", pergunta);
  return { ok: true, msg: "Dúvida salva. Já aparece no chat do site." };
}

export async function mexerDuvida(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const lista = [...(await lerDuvidas(eu))];
  const i = lista.findIndex((d) => d.id === txt(f, "id", 60));
  if (i < 0) return { ok: false, msg: "Dúvida não encontrada." };
  const fazer = txt(f, "fazer", 10);
  if (fazer === "apagar") lista.splice(i, 1);
  else {
    const j = fazer === "subir" ? i - 1 : i + 1;
    if (j < 0 || j >= lista.length) return { ok: true, msg: "Já está na ponta." };
    [lista[i], lista[j]] = [lista[j], lista[i]];
  }
  await gravar(eu, "duvidas", lista);
  await registrar(eu, fazer === "apagar" ? "apagou uma dúvida do chat" : "reordenou as dúvidas do chat");
  return { ok: true, msg: fazer === "apagar" ? "Dúvida apagada." : "Ordem salva." };
}
