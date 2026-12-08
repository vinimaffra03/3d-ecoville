import { eq } from "drizzle-orm";
import { logo } from "@/db/schema";
import { ehDono, sessao } from "@/lib/auth";
import { db } from "@/lib/db";

// Mostra o logo só para quem enviou e para o dono (painel). SVG e PDF abrem isolados (sem script).
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const s = await sessao();
  const n = Number(id);
  if (!s || !db || !Number.isInteger(n)) return new Response("Não encontrado", { status: 404 });
  const [l] = await db.select().from(logo).where(eq(logo.id, n)).limit(1);
  if (!l || (l.userId !== s.user.id && !ehDono(s.user.email))) return new Response("Não encontrado", { status: 404 });
  return new Response(new Uint8Array(l.bytes), {
    headers: {
      "Content-Type": l.tipo,
      "Content-Disposition": `inline; filename="${encodeURIComponent(l.nome)}"`,
      ...(l.tipo === "image/svg+xml" ? { "Content-Security-Policy": "sandbox; default-src 'none'; img-src data:; style-src 'unsafe-inline'" } : {}),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
