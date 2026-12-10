import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Recibo } from "@/components/Recibo";
import { ehAdmin, sessao } from "@/lib/auth";
import { db } from "@/lib/db";
import { pedidoDaConta } from "@/lib/meu-pedido";
import { dadosDoRecibo } from "@/lib/recibo";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ codigo: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  return { title: `Recibo ${(await params).codigo}`, robots: { index: false, follow: false } };
}

/** Recibo do cliente: só da própria conta (ou de um sócio). */
export default async function ReciboCliente({ params }: P) {
  const { codigo } = await params;
  const s = await sessao();
  if (!s) redirect(`/entrar?volta=/recibo/${codigo}`);
  if (!db) notFound();
  if (!ehAdmin(s.user) && !(await pedidoDaConta(db, codigo, s.user.id))) notFound();
  const d = await dadosDoRecibo(db, codigo);
  if (!d) notFound();
  return <Recibo d={d} voltar={{ href: `/conta/pedido/${codigo}`, texto: "Voltar ao pedido" }} />;
}
