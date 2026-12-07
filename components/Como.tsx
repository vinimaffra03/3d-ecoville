import { CuboImprimindo } from "./CuboImprimindo";
import { Surge } from "./Surge";
import { TituloImpresso } from "./TituloImpresso";

const PASSOS = [
  { t: "Você conta", d: "Pelo WhatsApp: a peça, a cor e o logo, ou uma foto do que quer." },
  { t: "A gente imprime", d: "Camada por camada, na cor que você escolheu." },
  { t: "Combina a entrega", d: "Preço e prazo vêm na conversa, antes de começar." },
];

export function Como() {
  return (
    <>
      <TituloImpresso>Como funciona</TituloImpresso>
      <div className="como">
        {PASSOS.map((p, i) => (
          <Surge key={p.t} className="passo" atraso={i * 0.12}>
            {i === 1 ? <CuboImprimindo /> : null}
            <span className="n">0{i + 1}</span>
            <h3>{p.t}</h3>
            <p>{p.d}</p>
          </Surge>
        ))}
      </div>
    </>
  );
}
