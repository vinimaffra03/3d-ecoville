import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Carretel } from "@/components/Carretel";
import { FormEntrar } from "@/components/FormEntrar";
import { peca } from "@/data/pecas";
import { authLigado, googleLigado, sessao } from "@/lib/auth";

export const metadata: Metadata = { title: "Entrar", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ volta?: string; erro?: string }> };

export default async function Entrar({ searchParams }: Props) {
  const { volta, erro } = await searchParams;
  const destino = volta && volta.startsWith("/") && !volta.startsWith("//") ? volta : "/conta";
  if (await sessao()) redirect(destino);
  const painel = destino.startsWith("/painel");
  return (
    <main className="login">
      <section className="login-lado" aria-hidden="true">
        <p className="mono">{painel ? "Painel dos sócios" : "Área de clientes"}</p>
        <div className="login-peca"><Carretel peca={peca(painel ? "caixinhas" : "chaveiro-logo")} claro tam="320px" /></div>
        <p className="login-frase">{painel ? "Pedidos, clientes, produtos, estoque e o caixa da oficina num lugar só." : "Seus pedidos, suas peças favoritas e o seu logo guardado pra próxima."}</p>
      </section>
      <FormEntrar painel={painel} ligado={authLigado} google={googleLigado} volta={destino} erroInicial={erro === "google" ? "Não deu para entrar com o Google. Tente de novo ou use e-mail e senha." : undefined} />
    </main>
  );
}
