import { linkZap } from "@/data/contato";
import { peca } from "@/data/pecas";
import { Carretel } from "./Carretel";
import { Contador } from "./Contador";
import { Filamento } from "./Filamento";
import { Magnet } from "./Magnet";
import { SplitText } from "./SplitText";
import { TextoGirando } from "./TextoGirando";

export function Abertura() {
  return (
    <section className="abre">
      <Filamento />
      <div className="abre-texto">
        <p className="pra mono">Sob medida pra <TextoGirando palavras={["o seu time", "o seu carro", "o churrasco", "a sua empresa", "dar de presente"]} /></p>
        <SplitText className="tit" texto="Peça que não tem na loja, impressa pra você" />
        <p>Porta-lata que parece cartucho, chaveiro com o seu logo, porta-medalhas e peça de carro. Você conta o que precisa e a gente imprime em 3D, camada por camada.</p>
        <div className="acoes">
          <Magnet><a className="botao" href={linkZap("Oi! Vim pelo site da 3D Ecoville e quero um orçamento.")} target="_blank" rel="noopener">Pedir no WhatsApp</a></Magnet>
          <Magnet><a className="botao contorno" href="/produtos">Ver os produtos</a></Magnet>
        </div>
      </div>
      <div className="palco"><Carretel peca={peca("cartucheira")} prioridade tam="(max-width: 860px) 70vw, 430px" /></div>
      <div className="nums">
        <div className="numero"><b><Contador ate={350} sufixo=" ml" /></b><span>a lata slim da Cartucheira</span></div>
        <div className="numero"><b><Contador ate={2} sufixo=" cores" dur={0.8} /></b><span>numa peça só</span></div>
        <div className="numero"><b>Seu logo</b><span>no chaveiro, na tampa, no caneco</span></div>
      </div>
    </section>
  );
}
