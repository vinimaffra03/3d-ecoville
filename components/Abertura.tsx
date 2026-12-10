import { peca } from "@/data/pecas";
import { Filamento } from "./Filamento";
import { Impressora } from "./Impressora";
import { Magnet } from "./Magnet";
import { MesaQuente } from "./MesaQuente";
import { SplitText } from "./SplitText";
import { Tambor } from "./Tambor";
import { TextoGirando, type Palavra } from "./TextoGirando";

// Cada ocasião com a foto real da peça que combina com ela.
const PRA: Palavra[] = [
  { t: "o seu time", foto: "/img/pecas/chaveiro-logo.webp" },
  { t: "o seu carro", foto: "/img/pecas/porta-lata-carro.webp" },
  { t: "o churrasco", foto: "/img/pecas/cartucheira.webp" },
  { t: "a sua empresa", foto: "/img/pecas/caneco.webp" },
  { t: "dar de presente", foto: "/img/pecas/caixinhas.webp" },
];

export function Abertura({ whatsapp }: { whatsapp: string }) {
  const linkZap = (msg: string) => `https://wa.me/${whatsapp}?text=${encodeURIComponent(msg)}`;
  return (
    <section className="abre">
      <MesaQuente />
      <Filamento />
      <div className="abre-texto">
        <p className="pra mono">Sob medida pra <TextoGirando palavras={PRA} /></p>
        <SplitText className="tit" texto="Impressão 3D em Curitiba, peça que não tem na loja" />
        <p>Porta-lata que parece cartucho, chaveiro com o seu logo, porta-medalhas e peça de carro. Você conta o que precisa e a gente imprime em 3D, camada por camada.</p>
        <div className="acoes">
          <Magnet><a className="botao" href={linkZap("Oi! Vim pelo site da 3D Ecoville e quero um orçamento.")} target="_blank" rel="noopener">Pedir no WhatsApp</a></Magnet>
          <Magnet><a className="botao contorno" href="/produtos">Ver os produtos</a></Magnet>
        </div>
      </div>
      <div className="palco"><Impressora peca={peca("cartucheira")} /></div>
      <div className="nums">
        <div className="numero"><b><Tambor valor={350} sufixo=" ml" /></b><span>a lata slim da Cartucheira</span></div>
        <div className="numero"><b><Tambor valor={2} sufixo=" cores" dur={0.8} /></b><span>numa peça só</span></div>
        <div className="numero"><b>Seu logo</b><span>no chaveiro, na tampa, no caneco</span></div>
      </div>
    </section>
  );
}
