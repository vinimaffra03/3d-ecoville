import Link from "next/link";
import { Abertura } from "@/components/Abertura";
import { AchaPeca } from "@/components/AchaPeca";
import { Como } from "@/components/Como";
import { GradeProdutos } from "@/components/GradeProdutos";
import { Helix } from "@/components/Helix";
import { Ideia } from "@/components/Ideia";
import { Magnet } from "@/components/Magnet";
import { ScrollVelocity } from "@/components/ScrollVelocity";
import { Showcase } from "@/components/Showcase";
import { linkZap } from "@/data/contato";
import { PECAS } from "@/data/pecas";

export default function Inicio() {
  return (
    <main>
      <Abertura />

      <h2 className="sec" id="pecas">Peças da bancada</h2>
      <Showcase pecas={PECAS.slice(0, 4)} />

      <AchaPeca />

      <section className="vitrine" id="vitrine">
        <h2 className="sec">Saíram da impressora</h2>
        <p className="dica">Arraste para girar a espiral</p>
        <Helix pecas={PECAS} inicial={0} />
      </section>

      <Ideia />

      <Como />

      <section className="prod-home" aria-labelledby="t-prod">
        <div className="sec-topo">
          <h2 className="sec" id="t-prod">Produtos</h2>
          <Link className="ver-todos" href="/produtos">Ver todos os produtos →</Link>
        </div>
        <GradeProdutos pecas={PECAS.slice(0, 4)} filtros={false} />
      </section>

      <ScrollVelocity textos={["Impresso camada por camada · Sob medida · Com o seu logo · ", "Churrasco · Corrida · Carro · Empresa · Futebol · Presente · "]} />

      <section className="fim" id="pedir">
        <div><h2 className="tit">Chama no WhatsApp</h2><p>Orçamento pela conversa: peça, cor, preço e prazo.</p></div>
        <Magnet><a className="botao" href={linkZap("Oi! Vim pelo site da 3D Ecoville e quero um orçamento.")} target="_blank" rel="noopener">Pedir orçamento</a></Magnet>
      </section>
    </main>
  );
}
