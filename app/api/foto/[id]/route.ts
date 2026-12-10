import { eq } from "drizzle-orm";
import { produtoFoto } from "@/db/schema";
import { db } from "@/lib/db";

// Foto de produto enviada pelo painel (guardada no banco). Cada envio ganha um id novo: cache para sempre.
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const n = Number((await ctx.params).id);
  if (!db || !Number.isInteger(n) || n <= 0) return new Response("Não encontrado", { status: 404 });
  const [f] = await db.select({ bytes: produtoFoto.bytes, tipo: produtoFoto.tipo, url: produtoFoto.url }).from(produtoFoto).where(eq(produtoFoto.id, n)).limit(1);
  if (!f) return new Response("Não encontrado", { status: 404 });
  if (!f.bytes) return f.url?.startsWith("/") ? new Response(null, { status: 308, headers: { Location: f.url } }) : new Response("Não encontrado", { status: 404 });
  return new Response(new Uint8Array(f.bytes), {
    headers: {
      "Content-Type": f.tipo ?? "image/webp",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
