"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { CATEGORIAS_DESPESA, despesa, pedido } from "@/db/schema";
import { registrar, socioDaAcao, type Resultado } from "@/lib/admin";
import { centavosDeTexto, reais } from "@/lib/dinheiro";
import { hojeBr } from "@/lib/painel";

const txt = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);

/** Despesa da oficina (filamento, energia, frete, anúncios…). */
export async function salvarDespesa(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const data = /^\d{4}-\d{2}-\d{2}$/.test(txt(f, "data", 10)) ? txt(f, "data", 10) : hojeBr();
  const categoria = txt(f, "categoria", 20);
  if (!(CATEGORIAS_DESPESA as readonly string[]).includes(categoria)) return { ok: false, msg: "Escolha a categoria." };
  const descricao = txt(f, "descricao", 200);
  if (descricao.length < 2) return { ok: false, msg: "Descreva a despesa." };
  const valor = centavosDeTexto(txt(f, "valor", 20));
  if (!valor || Number.isNaN(valor) || valor < 0) return { ok: false, msg: "Coloque o valor." };
  await eu.db.insert(despesa).values({ data, categoria, descricao, valorCentavos: valor, forma: txt(f, "forma", 30) || null, autorId: eu.id, autorNome: eu.primeiroNome });
  await registrar(eu, "lançou a despesa", descricao, reais(valor));
  revalidatePath("/painel/financeiro");
  return { ok: true, msg: `Despesa de ${reais(valor)} lançada.` };
}

export async function apagarDespesa(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const [d] = await eu.db.delete(despesa).where(eq(despesa.id, Number(txt(f, "id", 12)))).returning();
  if (!d) return { ok: false, msg: "Despesa não encontrada." };
  await registrar(eu, "apagou a despesa", d.descricao, reais(d.valorCentavos));
  revalidatePath("/painel/financeiro");
  return { ok: true, msg: "Despesa apagada." };
}

/** Número da nota fiscal emitida à mão (a nota automática fica para quando houver CNPJ e emissor). */
export async function anotarNf(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const codigo = txt(f, "codigo", 20);
  const nf = txt(f, "nf", 40);
  if (!nf) return { ok: false, msg: "Coloque o número da nota." };
  const [p] = await eu.db.update(pedido).set({ nf, atualizadoEm: new Date(), atualizadoPor: eu.primeiroNome }).where(eq(pedido.codigo, codigo)).returning({ codigo: pedido.codigo });
  if (!p) return { ok: false, msg: "Pedido não encontrado." };
  await registrar(eu, "anotou a NF do pedido", p.codigo, nf);
  revalidatePath("/painel/financeiro");
  return { ok: true, msg: `NF ${nf} anotada no ${p.codigo}.` };
}
