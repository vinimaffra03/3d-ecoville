import type { Metadata } from "next";
import { GradeProdutos } from "@/components/GradeProdutos";
import { SplitText } from "@/components/SplitText";
import { PECAS } from "@/data/pecas";
import { FRETE_GRATIS, PARCELAS } from "@/data/contato";

export const metadata: Metadata = { title: "Produtos · 3D Ecoville", description: "Peças impressas em 3D: cartucheira, porta-medalhas, chaveiro com logo, porta-latas e mais." };

export default function Produtos() {
  return (
    <main>
      <div className="prod-topo">
        <div>
          <SplitText className="tit-prod" texto="Produtos" />
          <p>Tudo impresso aqui em Curitiba, camada por camada. Toque na peça para pedir pelo WhatsApp{PARCELAS.max > 1 ? ` · em até ${PARCELAS.max}x no cartão de crédito` : ""}{FRETE_GRATIS ? " · frete grátis" : ""}.</p>
        </div>
      </div>
      <GradeProdutos pecas={PECAS} />
    </main>
  );
}
