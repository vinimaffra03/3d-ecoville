import type { Metadata } from "next";
import Link from "next/link";
import { GradeProdutos } from "@/components/GradeProdutos";
import { JsonLd } from "@/components/JsonLd";
import { Magnet } from "@/components/Magnet";
import { TituloImpresso } from "@/components/TituloImpresso";
import { linkZapDe, loja } from "@/lib/loja";
import { SITE_URL } from "@/data/site";

export const metadata: Metadata = {
  title: "Impressão 3D em Curitiba: peças sob medida e brindes com logo",
  description: "Serviço de impressão 3D em Curitiba, com fábrica no Ecoville (Mossunguê). Peças sob medida, reposição de peças, chaveiros e brindes com o logo da sua empresa ou time. Orçamento pelo WhatsApp.",
  alternates: { canonical: "/impressao-3d-curitiba" },
};

// Perguntas só com fatos já confirmados pelo dono. Prazo, preço e material entram quando ele informar.
const perguntas = (PARCELAS: { max: number }) => [
  { p: "Vocês fazem impressão 3D sob medida em Curitiba?", r: "Sim. Você manda a ideia, uma foto ou a medida da peça pelo WhatsApp, e a gente modela e imprime aqui em Curitiba, na fábrica do Ecoville." },
  { p: "Dá para imprimir o logo da minha empresa ou do meu time?", r: "Dá. O logo sai em relevo, em até duas cores, em chaveiros, tampas, porta-latas e outras peças. Mande a arte em PNG, PDF ou uma foto boa." },
  { p: "Como faço o pedido?", r: "Pelo WhatsApp: conte a peça, a cor e a quantidade. A gente confirma o valor e a entrega e manda o link de pagamento." },
  { p: "Quais as formas de pagamento?", r: `Cartão de crédito${PARCELAS.max > 1 ? ` em até ${PARCELAS.max}x` : ""}, pelo link de pagamento da InfinitePay.` },
  { p: "Vocês atendem no local?", r: "A fábrica não recebe visitas. A entrega é combinada pelo WhatsApp, com retirada combinada no Ecoville quando for melhor para você." },
];

export default async function Impressao3dCuritiba() {
  const { pecas: PECAS, contato: CONTATO, vendas } = await loja();
  const PARCELAS = { max: vendas.parcelasMax };
  const PERGUNTAS = perguntas(PARCELAS);
  const linkZap = (msg: string) => linkZapDe(CONTATO.whatsapp, msg);
  const ld = {
    "@context": "https://schema.org",
    "@type": "Service",
    serviceType: "Impressão 3D",
    name: "Impressão 3D em Curitiba",
    provider: { "@id": `${SITE_URL}/#empresa` },
    areaServed: { "@type": "City", name: "Curitiba" },
    url: `${SITE_URL}/impressao-3d-curitiba`,
  };
  return (
    <main className="pg-local">
      <JsonLd dados={ld} />
      <section className="local-abre">
        <p className="mono local-onde">No Ecoville · Curitiba - PR</p>
        <h1>Impressão 3D em Curitiba</h1>
        <p className="local-lead">A 3D Ecoville imprime peças sob medida, brindes com o seu logo e presentes que não existem em loja. Tudo sai da nossa fábrica no Ecoville (Mossunguê), camada por camada, e chega a você em Curitiba e região.</p>
        <div className="acoes">
          <Magnet><a className="botao" href={linkZap("Oi! Vim pela página de impressão 3D em Curitiba e quero um orçamento.")} target="_blank" rel="noopener">Pedir orçamento no WhatsApp</a></Magnet>
          <Magnet><Link className="botao contorno claro" href="/produtos">Ver os produtos</Link></Magnet>
        </div>
      </section>

      <section className="local-cols">
        <div>
          <h2>O que a gente imprime</h2>
          <ul>
            <li><b>Peças sob medida:</b> reposição de peça que não se acha mais, peça de carro, tampas e suportes, a partir da medida ou da foto.</li>
            <li><b>Brindes com logo:</b> chaveiros em duas cores, porta-latas com alça e tampas gravadas para empresas, times e assessorias de corrida de Curitiba.</li>
            <li><b>Presentes:</b> a Cartucheira para o churrasco, porta-medalhas para quem corre e pedala, caixinhas com tampa e o chaveiro taça.</li>
            <li><b>Decoração:</b> luminária, espiral e peças de mesa, do jeito que você imaginar.</li>
          </ul>
        </div>
        <div>
          <h2>Como funciona</h2>
          <ol>
            <li>Você conta a ideia no WhatsApp {CONTATO.telefone}, com foto, medida ou logo.</li>
            <li>A gente confirma o valor, a cor e a entrega.</li>
            <li>Você paga pelo link{PARCELAS.max > 1 ? `, em até ${PARCELAS.max}x no cartão` : ""}, e a peça é impressa aqui no Ecoville.</li>
            <li>Entrega combinada em Curitiba e região, ou retirada combinada.</li>
          </ol>
        </div>
      </section>

      <section className="pp-bloco">
        <TituloImpresso>Peças impressas em 3D</TituloImpresso>
        <GradeProdutos pecas={PECAS} filtros={false} />
      </section>

      <section className="pp-bloco local-faq">
        <h2>Perguntas sobre impressão 3D em Curitiba</h2>
        {PERGUNTAS.map((q) => (
          <details key={q.p}>
            <summary>{q.p}</summary>
            <p>{q.r}</p>
          </details>
        ))}
      </section>
    </main>
  );
}
