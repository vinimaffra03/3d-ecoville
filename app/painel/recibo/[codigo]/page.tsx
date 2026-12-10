import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Recibo } from "@/components/Recibo";
import { exigirSocio } from "@/lib/admin";
import { dadosDoRecibo } from "@/lib/recibo";

type P = { params: Promise<{ codigo: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  return { title: `Recibo ${(await params).codigo}` };
}

export default async function ReciboPainel({ params }: P) {
  const { codigo } = await params;
  const eu = await exigirSocio(`/painel/recibo/${codigo}`);
  const d = await dadosDoRecibo(eu.db, codigo);
  if (!d) notFound();
  return <Recibo d={d} voltar={{ href: `/painel/pedidos/${codigo}`, texto: "Voltar ao pedido" }} />;
}
