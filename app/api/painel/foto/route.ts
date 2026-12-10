import { and, eq, sql } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { produto, produtoFoto } from "@/db/schema";
import { registrar, socio } from "@/lib/admin";
import { ETIQUETA_LOJA } from "@/lib/loja";

// Envio de foto de produto pelo painel. O navegador já reduz (até 2000 px) e converte para webp.
const TIPOS = ["image/webp", "image/jpeg", "image/png"];
const MAX = 1_500_000;

export async function POST(req: Request) {
  const eu = await socio();
  if (!eu || eu.trocarSenha) return Response.json({ ok: false, msg: "Sem permissão. Entre de novo no painel." }, { status: 403 });
  const f = await req.formData().catch(() => null);
  const arq = f?.get("foto");
  const produtoId = String(f?.get("produtoId") ?? "");
  const w = Math.round(Number(f?.get("w")));
  const h = Math.round(Number(f?.get("h")));
  const legenda = String(f?.get("legenda") ?? "").trim().slice(0, 160);
  if (!(arq instanceof File)) return Response.json({ ok: false, msg: "Escolha uma foto." }, { status: 400 });
  if (!TIPOS.includes(arq.type)) return Response.json({ ok: false, msg: "Use foto em JPG, PNG ou WebP." }, { status: 400 });
  if (arq.size > MAX) return Response.json({ ok: false, msg: "Foto acima de 1,5 MB, mesmo reduzida. Tente outra." }, { status: 400 });
  if (!(w > 0 && h > 0 && w <= 4000 && h <= 4000)) return Response.json({ ok: false, msg: "Medidas da foto inválidas." }, { status: 400 });
  const [p] = await eu.db.select({ id: produto.id, nome: produto.nome }).from(produto).where(eq(produto.id, produtoId)).limit(1);
  if (!p) return Response.json({ ok: false, msg: "Produto não encontrado." }, { status: 404 });
  const [{ prox }] = await eu.db.select({ prox: sql<number>`coalesce(max(${produtoFoto.ordem}) + 1, 0)::int` }).from(produtoFoto).where(and(eq(produtoFoto.produtoId, p.id)));
  const [nova] = await eu.db
    .insert(produtoFoto)
    .values({ produtoId: p.id, bytes: Buffer.from(await arq.arrayBuffer()), tipo: arq.type, w, h, legenda: legenda || `${p.nome}, peça impressa em 3D`, ordem: prox })
    .returning({ id: produtoFoto.id });
  await eu.db.update(produto).set({ atualizadoEm: new Date(), atualizadoPor: eu.primeiroNome }).where(eq(produto.id, p.id));
  await registrar(eu, "enviou foto do produto", p.nome);
  revalidateTag(ETIQUETA_LOJA, { expire: 0 });
  revalidatePath("/", "layout");
  return Response.json({ ok: true, msg: "Foto enviada.", id: nova.id });
}
