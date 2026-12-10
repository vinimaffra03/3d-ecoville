import type { Metadata } from "next";
import { GradeProdutos } from "@/components/GradeProdutos";
import { SplitText } from "@/components/SplitText";
import { loja } from "@/lib/loja";

export const metadata: Metadata = {
  title: "Produtos impressos em 3D em Curitiba",
  description: "Peças impressas em 3D em Curitiba: Cartucheira porta-latas, porta-medalhas, chaveiro com o seu logo, porta-lata de carro, tampas e caixinhas. Feito sob encomenda pela 3D Ecoville, no Ecoville.",
  alternates: { canonical: "/produtos" },
};

export default async function Produtos() {
  const { pecas: PECAS, vendas } = await loja();
  const PARCELAS = { max: vendas.parcelasMax };
  const FRETE_GRATIS = vendas.freteGratis;
  return (
    <main>
      <div className="prod-topo">
        <div>
          <SplitText className="tit-prod" texto="Produtos" />
          <p>Tudo impresso aqui em Curitiba, camada por camada. Toque na peça para ver fotos, medidas e comprar{PARCELAS.max > 1 ? ` · em até ${PARCELAS.max}x no cartão de crédito` : ""}{FRETE_GRATIS ? " · frete grátis" : ""}.</p>
        </div>
      </div>
      <GradeProdutos pecas={PECAS} />
    </main>
  );
}
