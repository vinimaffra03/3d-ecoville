import type { Metadata } from "next";
import { Carretel } from "@/components/Carretel";
import { FormEntrar } from "@/components/FormEntrar";
import { peca } from "@/data/pecas";

export const metadata: Metadata = { title: "Entrar · 3D Ecoville", robots: { index: false } };

export default function Entrar() {
  return (
    <main className="login">
      <section className="login-lado" aria-hidden="true">
        <p className="mono">Área de clientes</p>
        <div className="login-peca"><Carretel peca={peca("chaveiro-logo")} claro tam="320px" /></div>
        <p className="login-frase">Seus pedidos, suas peças favoritas e o seu logo guardado pra próxima.</p>
      </section>
      <FormEntrar />
    </main>
  );
}
