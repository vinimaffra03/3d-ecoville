import Link from "next/link";
import { Abertura } from "@/components/Abertura";
import { AchaPeca } from "@/components/AchaPeca";
import { Como } from "@/components/Como";
import { GradeProdutos } from "@/components/GradeProdutos";
import { Helix } from "@/components/Helix";
import { Ideia } from "@/components/Ideia";
import { Magnet } from "@/components/Magnet";
import { FioPalavras } from "@/components/FioPalavras";
import { Showcase } from "@/components/Showcase";
import { TituloImpresso } from "@/components/TituloImpresso";
import { linkZapDe, loja } from "@/lib/loja";

export default async function Inicio() {
  const { pecas: PECAS, categorias: OCASIOES, contato } = await loja();
  const linkZap = (msg: string) => linkZapDe(contato.whatsapp, msg);
  return (
    <main>
      <Abertura whatsapp={contato.whatsapp} />

      <TituloImpresso id="pecas">Peças da bancada</TituloImpresso>
      <Showcase pecas={PECAS.slice(0, 4)} />

      <AchaPeca />

      <section className="vitrine" id="vitrine">
        <TituloImpresso>Saíram da impressora</TituloImpresso>
        <p className="dica">Arraste para girar a espiral</p>
        <Helix pecas={PECAS} inicial={0} />
      </section>

      <Ideia />

      <Como />

      <section className="prod-home" aria-labelledby="t-prod">
        <div className="sec-topo">
          <TituloImpresso id="t-prod">Produtos</TituloImpresso>
          <Link className="ver-todos" href="/produtos">Ver todos os produtos →</Link>
        </div>
        <GradeProdutos pecas={PECAS.slice(0, 4)} filtros={false} />
      </section>

      <FioPalavras
        principal={OCASIOES.map((o) => ({ t: o.nome, href: `/produtos?f=${o.id}` }))}
        apoio={[{ t: "Impresso camada por camada" }, { t: "Sob medida" }, { t: "Com o seu logo" }, { t: "Feito em Curitiba" }]}
      />

      <section className="fim" id="pedir">
        <div><h2 className="tit">Chama no WhatsApp</h2><p>Orçamento pela conversa: peça, cor, preço e prazo.</p></div>
        <Magnet><a className="botao" href={linkZap("Oi! Vim pelo site da 3D Ecoville e quero um orçamento.")} target="_blank" rel="noopener">Pedir orçamento</a></Magnet>
      </section>
    </main>
  );
}
