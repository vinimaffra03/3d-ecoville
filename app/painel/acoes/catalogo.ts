"use server";
import { asc, eq, sql } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";
import { categoria, config, oferta, pedido, produto, produtoFoto, type Cor, type Medida } from "@/db/schema";
import { conflito, registrar, socioDaAcao, type Resultado, type Socio } from "@/lib/admin";
import { centavosDeTexto, reais } from "@/lib/dinheiro";
import { ETIQUETA_LOJA, type Faixa } from "@/lib/loja";

// Catálogo do site: produtos, fotos, categorias, ofertas e a faixa do topo.
// Toda gravação limpa o cache da loja: o site mostra a mudança na próxima visita.

const txt = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const linhas = (f: FormData, k: string, max = 30) => txt(f, k, 6000).split("\n").map((l) => l.trim()).filter(Boolean).slice(0, max);
const HEX = /^#[0-9a-f]{6}$/i;

function limparLoja() {
  updateTag(ETIQUETA_LOJA);
  revalidatePath("/", "layout");
}

const slug = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "produto";

async function idLivre(eu: Socio, base: string) {
  const s = slug(base);
  for (let n = 1; n < 50; n++) {
    const id = n === 1 ? s : `${s}-${n}`;
    const [x] = await eu.db.select({ id: produto.id }).from(produto).where(eq(produto.id, id)).limit(1);
    if (!x) return id;
  }
  return `${s}-${Date.now().toString(36)}`;
}

/** Lê o formulário do produto. Devolve o erro em texto ou os dados prontos. */
function lerProduto(f: FormData) {
  const nome = txt(f, "nome", 100);
  if (nome.length < 2) return "Coloque o nome do produto.";
  const preco = centavosDeTexto(txt(f, "preco", 20));
  const lote = centavosDeTexto(txt(f, "lote", 20));
  const loteMin = Math.round(Number(txt(f, "loteMin", 6)) || 0);
  const peso = Math.round(Number(txt(f, "peso", 6).replace(",", ".")) || 0);
  if (Number.isNaN(preco) || Number.isNaN(lote)) return "Preço inválido.";
  if (lote != null && (preco == null || lote >= preco)) return "O preço de lote precisa ser menor que o preço normal.";
  if (lote != null && loteMin < 2) return "Diga a partir de quantas peças vale o preço de lote (2 ou mais).";
  const medidas: Medida[] = [];
  for (const l of linhas(f, "medidas", 12)) {
    const i = l.indexOf(":");
    if (i < 1) return `Medida sem ":" (use "Altura: 16 cm"): ${l}`;
    medidas.push({ rotulo: l.slice(0, i).trim().slice(0, 40), valor: l.slice(i + 1).trim().slice(0, 60) });
  }
  const cores: Cor[] = [];
  for (const l of linhas(f, "cores", 12)) {
    const m = l.match(/^(.*?)\s*(#[0-9a-f]{6})?$/i);
    const nomeCor = (m?.[1] ?? l).trim().slice(0, 40);
    if (nomeCor) cores.push({ nome: nomeCor, hex: m?.[2]?.toUpperCase() ?? "#8A9690" });
  }
  const c1 = txt(f, "cartao1", 7);
  const c2 = txt(f, "cartao2", 7);
  return {
    nome,
    curto: txt(f, "curto", 40) || nome,
    resumo: txt(f, "resumo", 300),
    chamada: txt(f, "chamada", 160),
    descricao: txt(f, "descricao", 6000).split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, " ").trim()).filter(Boolean).slice(0, 8),
    destaques: linhas(f, "destaques", 8).map((l) => l.slice(0, 120)),
    fatos: linhas(f, "fatos", 3).map((l) => l.slice(0, 60)),
    medidas,
    cores,
    cartao: [HEX.test(c1) ? c1.toUpperCase() : "#5E9F2C", HEX.test(c2) ? c2.toUpperCase() : "#1E3F26"] as [string, string],
    claro: f.get("claro") === "on",
    categorias: f.getAll("categorias").map(String).slice(0, 10),
    precoCentavos: preco,
    loteCentavos: lote,
    loteMin: lote != null ? loteMin : null,
    prazo: txt(f, "prazo", 60) || null,
    personalizavel: f.get("personalizavel") === "on",
    pesoGramas: peso > 0 ? peso : null,
    exemplo: f.get("exemplo") === "on",
  };
}

export async function salvarProduto(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const d = lerProduto(f);
  if (typeof d === "string") return { ok: false, msg: d };
  const id = txt(f, "id", 80);
  if (id) {
    const [p] = await eu.db.select().from(produto).where(eq(produto.id, id)).limit(1);
    if (!p) return { ok: false, msg: "Produto não encontrado." };
    const c = conflito(txt(f, "versao", 40), p.atualizadoEm, p.atualizadoPor);
    if (c) return c;
    await eu.db.update(produto).set({ ...d, atualizadoEm: new Date(), atualizadoPor: eu.primeiroNome }).where(eq(produto.id, id));
    const mudouPreco = p.precoCentavos !== d.precoCentavos;
    await registrar(eu, "editou o produto", d.nome, mudouPreco ? `preço ${d.precoCentavos != null ? reais(d.precoCentavos) : "sob consulta"}` : null);
    limparLoja();
    return { ok: true, msg: "Produto salvo. O site atualiza em instantes." };
  }
  const novoId = await idLivre(eu, d.nome);
  const [{ ordem }] = await eu.db.select({ ordem: sql<number>`coalesce(max(${produto.ordem}) + 1, 0)::int` }).from(produto);
  // produto novo nasce pausado: só vai ao site depois da foto e do "Publicar"
  await eu.db.insert(produto).values({ id: novoId, ...d, ativo: false, ordem, atualizadoPor: eu.primeiroNome });
  await registrar(eu, "criou o produto", d.nome);
  return { ok: true, msg: "Produto criado. Agora envie as fotos e publique.", volta: `/painel/produtos/${novoId}?novo=1` };
}

export async function publicarProduto(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const id = txt(f, "id", 80);
  const ligar = txt(f, "fazer", 10) === "publicar";
  const [p] = await eu.db.select({ nome: produto.nome }).from(produto).where(eq(produto.id, id)).limit(1);
  if (!p) return { ok: false, msg: "Produto não encontrado." };
  if (ligar) {
    const [{ n }] = await eu.db.select({ n: sql<number>`count(*)::int` }).from(produtoFoto).where(eq(produtoFoto.produtoId, id));
    if (!n) return { ok: false, msg: "Envie pelo menos uma foto antes de publicar." };
  }
  await eu.db.update(produto).set({ ativo: ligar, atualizadoEm: new Date(), atualizadoPor: eu.primeiroNome }).where(eq(produto.id, id));
  await registrar(eu, ligar ? "publicou o produto" : "pausou o produto", p.nome);
  limparLoja();
  return { ok: true, msg: ligar ? "Publicado: já aparece no site." : "Pausado: saiu do site (a página do produto responde 404)." };
}

export async function duplicarProduto(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const [p] = await eu.db.select().from(produto).where(eq(produto.id, txt(f, "id", 80))).limit(1);
  if (!p) return { ok: false, msg: "Produto não encontrado." };
  const novoId = await idLivre(eu, p.nome + " copia");
  const { id: _i, criadoEm: _c, atualizadoEm: _a, ...resto } = p;
  void _i; void _c; void _a;
  await eu.db.insert(produto).values({ ...resto, id: novoId, nome: `${p.nome} (cópia)`, ativo: false, atualizadoPor: eu.primeiroNome });
  const fotos = await eu.db.select().from(produtoFoto).where(eq(produtoFoto.produtoId, p.id));
  for (const ft of fotos) {
    const { id: _fid, criadoEm: _fc, ...r } = ft;
    void _fid; void _fc;
    await eu.db.insert(produtoFoto).values({ ...r, produtoId: novoId });
  }
  await registrar(eu, "duplicou o produto", p.nome);
  return { ok: true, msg: "Cópia criada (pausada).", volta: `/painel/produtos/${novoId}` };
}

export async function apagarProduto(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const id = txt(f, "id", 80);
  const [p] = await eu.db.select({ nome: produto.nome }).from(produto).where(eq(produto.id, id)).limit(1);
  if (!p) return { ok: false, msg: "Produto não encontrado." };
  const [{ n }] = await eu.db.select({ n: sql<number>`count(*)::int` }).from(pedido).where(sql`exists (select 1 from jsonb_array_elements(${pedido.itens}) i where i->>'peca' = ${id})`);
  if (n) return { ok: false, msg: `Este produto está em ${n} ${n === 1 ? "pedido" : "pedidos"}. Pause em vez de apagar.` };
  await eu.db.delete(produto).where(eq(produto.id, id));
  await registrar(eu, "apagou o produto", p.nome);
  limparLoja();
  return { ok: true, msg: "Produto apagado.", volta: "/painel/produtos" };
}

/** Sobe ou desce o produto na vitrine. */
export async function moverProduto(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const id = txt(f, "id", 80);
  const dir = txt(f, "dir", 6) === "subir" ? -1 : 1;
  const todos = await eu.db.select({ id: produto.id }).from(produto).orderBy(asc(produto.ordem), asc(produto.nome));
  const i = todos.findIndex((x) => x.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= todos.length) return { ok: true, msg: "Já está na ponta." };
  [todos[i], todos[j]] = [todos[j], todos[i]];
  for (let k = 0; k < todos.length; k++) await eu.db.update(produto).set({ ordem: k }).where(eq(produto.id, todos[k].id));
  limparLoja();
  return { ok: true, msg: "Ordem salva." };
}

/** Fotos: legenda, capa (primeira), subir, descer e apagar. */
export async function mexerFoto(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const fotoId = Number(txt(f, "foto", 12));
  const fazer = txt(f, "fazer", 10);
  const [ft] = await eu.db.select({ id: produtoFoto.id, produtoId: produtoFoto.produtoId }).from(produtoFoto).where(eq(produtoFoto.id, fotoId)).limit(1);
  if (!ft) return { ok: false, msg: "Foto não encontrada." };
  if (fazer === "legenda") {
    await eu.db.update(produtoFoto).set({ legenda: txt(f, "legenda", 160) }).where(eq(produtoFoto.id, ft.id));
  } else if (fazer === "apagar") {
    await eu.db.delete(produtoFoto).where(eq(produtoFoto.id, ft.id));
    const [{ n }] = await eu.db.select({ n: sql<number>`count(*)::int` }).from(produtoFoto).where(eq(produtoFoto.produtoId, ft.produtoId));
    if (!n) await eu.db.update(produto).set({ ativo: false }).where(eq(produto.id, ft.produtoId));
  } else {
    const fotos = await eu.db.select({ id: produtoFoto.id }).from(produtoFoto).where(eq(produtoFoto.produtoId, ft.produtoId)).orderBy(asc(produtoFoto.ordem), asc(produtoFoto.id));
    const i = fotos.findIndex((x) => x.id === ft.id);
    const j = fazer === "capa" ? 0 : fazer === "subir" ? i - 1 : i + 1;
    if (j >= 0 && j < fotos.length && j !== i) {
      const [x] = fotos.splice(i, 1);
      fotos.splice(j, 0, x);
      for (let k = 0; k < fotos.length; k++) await eu.db.update(produtoFoto).set({ ordem: k }).where(eq(produtoFoto.id, fotos[k].id));
    }
  }
  await eu.db.update(produto).set({ atualizadoEm: new Date(), atualizadoPor: eu.primeiroNome }).where(eq(produto.id, ft.produtoId));
  await registrar(eu, fazer === "apagar" ? "apagou uma foto do produto" : "arrumou as fotos do produto", ft.produtoId);
  limparLoja();
  return { ok: true, msg: fazer === "apagar" ? "Foto apagada." : "Fotos salvas." };
}

// ---------- categorias ----------

export async function salvarCategoria(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const nome = txt(f, "nome", 40);
  if (nome.length < 2) return { ok: false, msg: "Nome da categoria." };
  const id = txt(f, "id", 60);
  if (id) {
    await eu.db.update(categoria).set({ nome }).where(eq(categoria.id, id));
  } else {
    const novo = slug(nome);
    const [{ ordem }] = await eu.db.select({ ordem: sql<number>`coalesce(max(${categoria.ordem}) + 1, 0)::int` }).from(categoria);
    const r = await eu.db.insert(categoria).values({ id: novo, nome, ordem }).onConflictDoNothing().returning({ id: categoria.id });
    if (!r.length) return { ok: false, msg: "Já existe uma categoria com esse nome." };
  }
  await registrar(eu, id ? "renomeou a categoria" : "criou a categoria", nome);
  limparLoja();
  return { ok: true, msg: "Categoria salva." };
}

export async function apagarCategoria(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const id = txt(f, "id", 60);
  await eu.db.batch([
    eu.db.update(produto).set({ categorias: sql`array_remove(${produto.categorias}, ${id})` }).where(sql`${id} = any(${produto.categorias})`),
    eu.db.delete(categoria).where(eq(categoria.id, id)),
  ]);
  await registrar(eu, "apagou a categoria", id);
  limparLoja();
  return { ok: true, msg: "Categoria apagada (saiu dos produtos também)." };
}

// ---------- ofertas ----------

const quando = (v: string) => (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) ? new Date(`${v}:00-03:00`) : /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00-03:00`) : null);

export async function salvarOferta(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const [p] = await eu.db.select().from(produto).where(eq(produto.id, txt(f, "produtoId", 80))).limit(1);
  if (!p) return { ok: false, msg: "Escolha o produto." };
  if (p.precoCentavos == null) return { ok: false, msg: `${p.nome} está "sob consulta". Coloque o preço normal no produto antes de criar oferta.` };
  const preco = centavosDeTexto(txt(f, "preco", 20));
  if (!preco || Number.isNaN(preco)) return { ok: false, msg: "Coloque o preço da oferta." };
  if (preco >= p.precoCentavos) return { ok: false, msg: `A oferta precisa ser menor que o preço normal (${reais(p.precoCentavos)}).` };
  const inicio = quando(txt(f, "inicio", 16)) ?? new Date();
  const fim = quando(txt(f, "fim", 16));
  if (fim && fim <= inicio) return { ok: false, msg: "O fim precisa ser depois do início." };
  const id = Number(txt(f, "id", 12));
  const dados = { produtoId: p.id, titulo: txt(f, "titulo", 60), precoCentavos: preco, inicio, fim, ativo: true };
  if (id) await eu.db.update(oferta).set(dados).where(eq(oferta.id, id));
  else await eu.db.insert(oferta).values({ ...dados, criadoPor: eu.primeiroNome });
  await registrar(eu, id ? "editou a oferta de" : "criou oferta para", p.nome, `${reais(p.precoCentavos)} → ${reais(preco)}`);
  limparLoja();
  return { ok: true, msg: "Oferta salva. No site: de " + reais(p.precoCentavos) + " por " + reais(preco) + "." };
}

export async function mexerOferta(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const id = Number(txt(f, "id", 12));
  const fazer = txt(f, "fazer", 10);
  if (fazer === "apagar") await eu.db.delete(oferta).where(eq(oferta.id, id));
  else await eu.db.update(oferta).set({ ativo: fazer === "ligar" }).where(eq(oferta.id, id));
  await registrar(eu, fazer === "apagar" ? "apagou uma oferta" : fazer === "ligar" ? "ligou uma oferta" : "encerrou uma oferta");
  limparLoja();
  return { ok: true, msg: fazer === "apagar" ? "Oferta apagada." : fazer === "ligar" ? "Oferta ligada." : "Oferta encerrada." };
}

/** Faixa de aviso no topo do site (com período). */
export async function salvarFaixa(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const texto = txt(f, "texto", 140);
  const link = txt(f, "link", 300);
  if (link && !/^(https:\/\/|\/)/.test(link)) return { ok: false, msg: "O link precisa começar com https:// ou / (página do site)." };
  const inicio = quando(txt(f, "inicio", 16));
  const fim = quando(txt(f, "fim", 16));
  if (inicio && fim && fim <= inicio) return { ok: false, msg: "O fim precisa ser depois do início." };
  const ligada = f.get("ligada") === "on";
  if (ligada && !texto) return { ok: false, msg: "Escreva o texto da faixa." };
  const valor: Faixa = { ligada, texto, link, inicio: inicio?.toISOString() ?? null, fim: fim?.toISOString() ?? null };
  await eu.db.insert(config).values({ chave: "faixa", valor, atualizadoPor: eu.primeiroNome })
    .onConflictDoUpdate({ target: config.chave, set: { valor, atualizadoEm: new Date(), atualizadoPor: eu.primeiroNome } });
  await registrar(eu, ligada ? "ligou a faixa do topo" : "desligou a faixa do topo", null, texto || null);
  limparLoja();
  return { ok: true, msg: ligada ? "Faixa salva." : "Faixa desligada." };
}
