"use server";
import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cupom, pedido } from "@/db/schema";
import { registrar, socioDaAcao, type Resultado } from "@/lib/admin";
import { normalizaCodigo } from "@/lib/cupom";
import { centavosDeTexto } from "@/lib/dinheiro";

// Cupons: percentual ou valor fixo, com mínimo, validade, limites e produtos. O site e o painel conferem no servidor.

const txt = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const quando = (v: string, fimDoDia = false) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T${fimDoDia ? "23:59:59" : "00:00:00"}-03:00`) : null);
const inteiro = (v: string) => (v ? Math.round(Number(v)) : null);

export async function salvarCupom(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const codigo = normalizaCodigo(txt(f, "codigo", 30));
  if (!/^[A-Z0-9_-]{3,30}$/.test(codigo)) return { ok: false, msg: "Código com 3 a 30 letras ou números, sem espaço (ex.: BEMVINDO10)." };
  const tipo = txt(f, "tipo", 12) === "valor" ? "valor" : "percentual";
  let valor: number;
  if (tipo === "percentual") {
    valor = Math.round(Number(txt(f, "valor", 6).replace(",", ".")));
    if (!(valor >= 1 && valor <= 100)) return { ok: false, msg: "Percentual de 1 a 100." };
  } else {
    const c = centavosDeTexto(txt(f, "valor", 20));
    if (!c || Number.isNaN(c)) return { ok: false, msg: "Valor do desconto em reais." };
    valor = c;
  }
  const minimo = centavosDeTexto(txt(f, "minimo", 20));
  if (Number.isNaN(minimo)) return { ok: false, msg: "Mínimo inválido." };
  const limiteTotal = inteiro(txt(f, "limiteTotal", 8));
  const limiteCliente = inteiro(txt(f, "limiteCliente", 8));
  if ((limiteTotal != null && !(limiteTotal > 0)) || (limiteCliente != null && !(limiteCliente > 0))) return { ok: false, msg: "Limites: números maiores que zero (ou vazio)." };
  const inicio = quando(txt(f, "inicio", 10));
  const fim = quando(txt(f, "fim", 10), true);
  if (inicio && fim && fim <= inicio) return { ok: false, msg: "O fim precisa ser depois do início." };
  const dados = {
    codigo, tipo: tipo as "percentual" | "valor", valor, minimoCentavos: minimo, inicio, fim, limiteTotal, limiteCliente,
    produtos: f.getAll("produtos").map(String).filter(Boolean).slice(0, 50), descricao: txt(f, "descricao", 200), ativo: f.get("ativo") !== "off",
    atualizadoEm: new Date(),
  };
  const id = Number(txt(f, "id", 12));
  if (id) {
    const r = await eu.db.update(cupom).set(dados).where(eq(cupom.id, id)).returning({ id: cupom.id }).catch(() => null);
    if (!r) return { ok: false, msg: "Já existe outro cupom com esse código." };
  } else {
    const r = await eu.db.insert(cupom).values({ ...dados, criadoPor: eu.primeiroNome }).onConflictDoNothing().returning({ id: cupom.id });
    if (!r.length) return { ok: false, msg: "Já existe um cupom com esse código." };
  }
  await registrar(eu, id ? "editou o cupom" : "criou o cupom", codigo);
  revalidatePath("/painel/cupons");
  return { ok: true, msg: `Cupom ${codigo} salvo.` };
}

export async function mexerCupom(_: Resultado | null, f: FormData): Promise<Resultado> {
  const eu = await socioDaAcao();
  const id = Number(txt(f, "id", 12));
  const fazer = txt(f, "fazer", 10);
  const [c] = await eu.db.select().from(cupom).where(eq(cupom.id, id)).limit(1);
  if (!c) return { ok: false, msg: "Cupom não encontrado." };
  if (fazer === "apagar") {
    const [{ n }] = await eu.db.select({ n: sql<number>`count(*)::int` }).from(pedido).where(eq(pedido.cupom, c.codigo));
    if (n) return { ok: false, msg: `Já foi usado em ${n} ${n === 1 ? "pedido" : "pedidos"}. Desligue em vez de apagar.` };
    await eu.db.delete(cupom).where(eq(cupom.id, id));
  } else {
    await eu.db.update(cupom).set({ ativo: fazer === "ligar", atualizadoEm: new Date() }).where(eq(cupom.id, id));
  }
  await registrar(eu, fazer === "apagar" ? "apagou o cupom" : fazer === "ligar" ? "ligou o cupom" : "desligou o cupom", c.codigo);
  revalidatePath("/painel/cupons");
  return { ok: true, msg: fazer === "apagar" ? "Cupom apagado." : fazer === "ligar" ? "Cupom ligado." : "Cupom desligado." };
}
