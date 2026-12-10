"use server";
import { and, eq, isNotNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { estoqueItem, estoqueMov, pedido, produto, type TipoEstoque } from "@/db/schema";
import { registrar, socioDaAcao, type Resultado } from "@/lib/admin";
import { centavosDeTexto } from "@/lib/dinheiro";
import { lancar, MOTIVOS, type Motivo } from "@/lib/estoque";
import { lerQtd, qtdTexto } from "@/lib/estoque-formato";
import type { Db } from "@/lib/db";

const txt = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const TIPOS: TipoEstoque[] = ["peca", "filamento", "insumo"];

/** A baixa automática acha a peça por produto e cor: duas fichas ativas iguais deixariam a baixa sem dono certo. */
async function pecaRepetida(db: Db, produtoId: string, variante: string | null, fora: number | null) {
  const cor = (variante ?? "").trim().toLowerCase();
  const linhas = await db
    .select({ id: estoqueItem.id, variante: estoqueItem.variante })
    .from(estoqueItem)
    .where(and(eq(estoqueItem.tipo, "peca"), eq(estoqueItem.produtoId, produtoId), eq(estoqueItem.ativo, true)));
  return linhas.some((l) => l.id !== fora && (l.variante ?? "").trim().toLowerCase() === cor);
}

/** Item novo ou edição: peça pronta (produto + cor), filamento (gramas, preço do quilo) ou insumo (unidades). */
export async function salvarItem(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const id = Number(txt(f, "id", 12)) || null;
  const tipo = txt(f, "tipo", 12) as TipoEstoque;
  if (!TIPOS.includes(tipo)) return { ok: false, msg: "Escolha o tipo." };
  const unidade = tipo === "filamento" ? "g" : "un";
  let nome = txt(f, "nome", 120);
  const produtoId = tipo === "peca" ? txt(f, "produtoId", 80) || null : null;
  if (tipo === "peca" && produtoId) {
    const [pr] = await eu.db.select({ nome: produto.nome }).from(produto).where(eq(produto.id, produtoId)).limit(1);
    if (!pr) return { ok: false, msg: "Produto não encontrado." };
    if (!nome) nome = pr.nome;
  }
  if (nome.length < 2) return { ok: false, msg: tipo === "filamento" ? "Coloque o nome (ex.: PLA preto 1,75 mm)." : "Coloque o nome." };
  const minimo = lerQtd(txt(f, "minimo", 20) || "0", unidade);
  if (minimo == null || minimo < 0) return { ok: false, msg: "Mínimo inválido." };
  const custo = txt(f, "custo", 20) ? centavosDeTexto(txt(f, "custo", 20)) : null;
  if (custo != null && (Number.isNaN(custo) || custo < 0)) return { ok: false, msg: "Custo inválido." };
  const dados = {
    tipo, unidade, nome, produtoId, minimo, custoCentavos: custo,
    variante: txt(f, "variante", 60) || null,
    material: tipo === "filamento" ? txt(f, "material", 40) || null : null,
    local: txt(f, "local", 80) || null,
    atualizadoEm: new Date(),
  } as const;
  if (tipo === "peca" && produtoId && (await pecaRepetida(eu.db, produtoId, dados.variante, id)))
    return { ok: false, msg: `Essa peça${dados.variante ? ` (${dados.variante})` : " sem cor"} já está no estoque. Abra a ficha dela e lance a entrada lá.` };
  if (id) {
    const [it] = await eu.db.update(estoqueItem).set(dados).where(eq(estoqueItem.id, id)).returning();
    if (!it) return { ok: false, msg: "Item não encontrado." };
    await registrar(eu, "editou o item de estoque", `${it.nome}${it.variante ? ` ${it.variante}` : ""}`);
    revalidatePath("/painel/estoque", "layout");
    return { ok: true, msg: "Item salvo." };
  }
  const inicial = lerQtd(txt(f, "saldo", 20) || "0", unidade);
  if (inicial == null || inicial < 0) return { ok: false, msg: "Saldo inicial inválido." };
  const [it] = await eu.db.insert(estoqueItem).values(dados).returning();
  if (inicial) await lancar(eu.db, it.id, inicial, "entrada", eu, { obs: "saldo inicial" });
  await registrar(eu, "cadastrou no estoque", `${it.nome}${it.variante ? ` ${it.variante}` : ""}`, inicial ? qtdTexto(inicial, unidade) : null);
  revalidatePath("/painel/estoque", "layout");
  return { ok: true, msg: "Item cadastrado.", volta: `/painel/estoque/${it.id}` };
}

const ENTRAM: Motivo[] = ["entrada", "producao"];
const SAEM: Motivo[] = ["uso", "perda"];

/** Entrada, produção, uso, perda ou ajuste de contagem (o saldo vira o número contado). */
export async function movimentar(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const id = Number(txt(f, "id", 12));
  const [it] = await eu.db.select().from(estoqueItem).where(eq(estoqueItem.id, id)).limit(1);
  if (!it) return { ok: false, msg: "Item não encontrado." };
  const motivo = txt(f, "motivo", 12) as Motivo;
  if (![...ENTRAM, ...SAEM, "ajuste"].includes(motivo)) return { ok: false, msg: "Escolha o movimento." };
  const q = lerQtd(txt(f, "qtd", 20), it.unidade);
  if (q == null || q < 0 || (motivo !== "ajuste" && q === 0)) return { ok: false, msg: motivo === "ajuste" ? "Coloque quanto tem agora (a contagem)." : "Coloque a quantidade." };
  const delta = motivo === "ajuste" ? q - it.saldo : SAEM.includes(motivo) ? -q : q;
  if (!delta) return { ok: true, msg: "A contagem bate com o saldo. Nada mudou." };
  let pedidoId: number | null = null;
  const cod = txt(f, "pedido", 20).toUpperCase();
  if (cod) {
    const [p] = await eu.db.select({ id: pedido.id }).from(pedido).where(eq(pedido.codigo, cod)).limit(1);
    if (!p) return { ok: false, msg: `Pedido ${cod} não encontrado.` };
    pedidoId = p.id;
  }
  await lancar(eu.db, it.id, delta, motivo, eu, { pedidoId, obs: txt(f, "obs", 300) || (cod || null) });
  const nome = `${it.nome}${it.variante ? ` ${it.variante}` : ""}`;
  await registrar(eu, `lançou ${MOTIVOS[motivo].toLowerCase()} no estoque`, nome, `${delta > 0 ? "+" : "−"}${qtdTexto(Math.abs(delta), it.unidade)}`);
  revalidatePath("/painel", "layout");
  return { ok: true, msg: `${MOTIVOS[motivo]}: ${delta > 0 ? "+" : "−"}${qtdTexto(Math.abs(delta), it.unidade)}. Saldo: ${qtdTexto(it.saldo + delta, it.unidade)}.` };
}

/** Desativa (some das listas e do pedido) ou reativa. */
export async function ativarItem(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const id = Number(txt(f, "id", 12));
  const ativo = txt(f, "fazer", 12) === "ativar";
  if (ativo) {
    const [antes] = await eu.db.select().from(estoqueItem).where(eq(estoqueItem.id, id)).limit(1);
    if (antes?.tipo === "peca" && antes.produtoId && (await pecaRepetida(eu.db, antes.produtoId, antes.variante, id)))
      return { ok: false, msg: "Já existe outra ficha ativa dessa peça e cor. Desative a outra antes de reativar esta." };
  }
  const [it] = await eu.db.update(estoqueItem).set({ ativo, atualizadoEm: new Date() }).where(eq(estoqueItem.id, id)).returning();
  if (!it) return { ok: false, msg: "Item não encontrado." };
  await registrar(eu, ativo ? "reativou o item de estoque" : "desativou o item de estoque", it.nome);
  revalidatePath("/painel/estoque", "layout");
  return { ok: true, msg: ativo ? "Item reativado." : "Item desativado: o histórico continua guardado." };
}

/** Apaga só item sem histórico de pedidos (cadastro errado). Com histórico, desative. */
export async function apagarItem(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const id = Number(txt(f, "id", 12));
  const [{ n }] = await eu.db.select({ n: sql<number>`count(*)::int` }).from(estoqueMov).where(and(eq(estoqueMov.itemId, id), isNotNull(estoqueMov.pedidoId)));
  if (n) return { ok: false, msg: "Este item já entrou em pedidos. Desative em vez de apagar." };
  const [it] = await eu.db.delete(estoqueItem).where(eq(estoqueItem.id, id)).returning();
  if (!it) return { ok: false, msg: "Item não encontrado." };
  await registrar(eu, "apagou o item de estoque", it.nome);
  revalidatePath("/painel/estoque", "layout");
  return { ok: true, msg: "Item apagado.", volta: "/painel/estoque" };
}
