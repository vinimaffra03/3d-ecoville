import { count, eq } from "drizzle-orm";
import { logo } from "@/db/schema";
import { sessao } from "@/lib/auth";
import { db } from "@/lib/db";

// Envio do logo (até 2 MB; PNG, JPG, SVG ou PDF). Fica no banco, ligado à conta. Máximo de 5 por conta.
const MAX_LOGO = 2 * 1024 * 1024;
const TIPOS: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", svg: "image/svg+xml", pdf: "application/pdf" };

function confere(ext: string, b: Buffer) {
  if (ext === "png") return b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  if (ext === "jpg" || ext === "jpeg") return b[0] === 0xff && b[1] === 0xd8;
  if (ext === "pdf") return b.subarray(0, 5).toString("latin1") === "%PDF-";
  if (ext === "svg") return /<svg[\s>]/i.test(b.subarray(0, 4096).toString("utf8"));
  return false;
}

export async function POST(req: Request) {
  const s = await sessao();
  if (!s || !db) return Response.json({ msg: "Entre na sua conta para enviar o logo." }, { status: 401 });
  const f = await req.formData().catch(() => null);
  const arq = f?.get("arquivo");
  if (!(arq instanceof File) || arq.size === 0) return Response.json({ msg: "Escolha um arquivo." }, { status: 400 });
  if (arq.size > MAX_LOGO) return Response.json({ msg: "O arquivo passa de 2 MB. Mande uma versão menor ou pelo WhatsApp." }, { status: 413 });
  const ext = (arq.name.split(".").pop() ?? "").toLowerCase();
  const tipo = TIPOS[ext];
  const bytes = Buffer.from(await arq.arrayBuffer());
  if (!tipo || !confere(ext, bytes)) return Response.json({ msg: "Use PNG, JPG, SVG ou PDF." }, { status: 415 });
  const [{ n }] = await db.select({ n: count() }).from(logo).where(eq(logo.userId, s.user.id));
  if (n >= 5) return Response.json({ msg: "Você já tem 5 arquivos. Apague um para enviar outro." }, { status: 409 });
  const nome = arq.name.replace(/[^\p{L}\p{N}._ -]/gu, "").slice(0, 80) || `logo.${ext}`;
  const [r] = await db.insert(logo).values({ userId: s.user.id, nome, tipo, tamanho: arq.size, bytes }).returning({ id: logo.id });
  return Response.json({ ok: true, id: r.id, msg: "Logo guardado." });
}
