import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { lerAviso } from "@/lib/infinitepay";
import { receberPagamento } from "@/lib/pagamento-ip";

export const dynamic = "force-dynamic";

/** Aviso de pagamento da InfinitePay. Não é assinado: o pagamento só entra depois da conferência em /payment_check. */
export async function POST(req: Request) {
  if (!db) return Response.json({ ok: false }, { status: 503 });
  const corpo = await req.json().catch(() => null);
  const a = lerAviso(corpo);
  if (!a) return Response.json({ ok: false, erro: "aviso fora do formato" }, { status: 400 });
  const r = await receberPagamento(db, a);
  if (r.estado === "pago") revalidatePath("/painel", "layout");
  // erro na conferência → 503 para a InfinitePay tentar de novo
  return Response.json({ ok: r.estado !== "erro", estado: r.estado }, { status: r.estado === "erro" ? 503 : 200 });
}
