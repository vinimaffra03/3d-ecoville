"use client";
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useRef } from "react";
import { CuboImprimindo } from "./CuboImprimindo";
import { Surge } from "./Surge";
import { TituloImpresso } from "./TituloImpresso";

const PASSOS = [
  { t: "Você conta", d: "Pelo WhatsApp: a peça, a cor e o logo, ou uma foto do que quer." },
  { t: "A gente imprime", d: "Camada por camada, na cor que você escolheu." },
  { t: "Combina a entrega", d: "Preço e prazo vêm na conversa, antes de começar." },
];
const N = PASSOS.length;

/** Cada passo sobe com a rolagem e assenta sobre o anterior, como camada na mesa; os de baixo afundam em degraus.
 *  Ideia do Scroll Stacking Cards (via 21st.dev), refeita com motion. */
function Camada({ i, p, prog }: { i: number; p: (typeof PASSOS)[number]; prog: MotionValue<number> }) {
  // t vai de 0 (só o primeiro passo) até N-1 (todos assentados)
  const t = useTransform(prog, [0.05, 0.85], [0, N - 1], { clamp: true });
  const chegada = useTransform(t, (v) => (i === 0 ? 1 : Math.min(1, Math.max(0, v - (i - 1)))));
  const fundo = useTransform(t, (v) => Math.min(N - 1 - i, Math.max(0, v - i)));
  const y = useTransform([chegada, fundo] as MotionValue<number>[], ([c, f]: number[]) => `calc(${(1 - c) * 110}% + ${-f * 30}px)`);
  const rotateX = useTransform(chegada, [0, 1], [24, 0]);
  const scale = useTransform(fundo, (f) => 1 - f * 0.05);
  const filter = useTransform([chegada, fundo] as MotionValue<number>[], ([c, f]: number[]) => `blur(${(1 - c) * 5}px) brightness(${1 - f * 0.1})`);
  const opacity = useTransform(chegada, [0, 0.15, 1], [0, 1, 1]);
  return (
    <motion.article className="passo camada-passo" style={{ y, rotateX, scale, filter, opacity, zIndex: i + 1 }}>
      {i === 1 ? <CuboImprimindo /> : null}
      <span className="n">camada 0{i + 1}/0{N}</span>
      <h3>{p.t}</h3>
      <p>{p.d}</p>
    </motion.article>
  );
}

export function Como() {
  const calmo = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  if (calmo) {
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
  return (
    <>
      <div className="pilha" ref={ref}>
        <div className="pilha-cola">
          <TituloImpresso>Como funciona</TituloImpresso>
          <div className="pilha-mesa">
            {PASSOS.map((p, i) => <Camada key={p.t} i={i} p={p} prog={scrollYProgress} />)}
          </div>
        </div>
      </div>
    </>
  );
}
