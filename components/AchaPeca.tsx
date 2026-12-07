"use client";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";

/** "Preciso de uma peça pra…": escolhe a ocasião, mostra o que já foi impresso e leva a peça pra frente da espiral. */
const OPS = [
  { nome: "Churrasco", r: "Cartucheira · porta-latas com alça", ir: "cartucheira" },
  { nome: "Corrida e pedal", r: "Porta-medalhas sextavado", ir: "porta-medalhas" },
  { nome: "Carro", r: "Porta-lata de carro · tampa com logo", ir: "porta-lata-carro" },
  { nome: "Empresa e time", r: "Chaveiro com o seu logo", ir: "chaveiro-logo" },
  { nome: "Futebol", r: "Chaveiro taça · caixinhas", ir: "chaveiro-taca" },
  { nome: "Presente", r: "Cartucheira · chaveiro com logo · porta-medalhas", ir: "chaveiro-logo" },
];

export function AchaPeca() {
  const [sel, setSel] = useState(0);
  const o = OPS[sel];
  return (
    <section className="acha" id="acha">
      <div><h2>Ache a peça certa pro que você precisa</h2><p>Escolhe a ocasião e a gente mostra o que já imprimiu pra ela. Não achou? Manda a ideia.</p></div>
      <div className="seletor">
        <span className="rot" id="rot-ocasiao">Preciso de uma peça pra…</span>
        <div className="ops" role="group" aria-labelledby="rot-ocasiao">
          {OPS.map((op, i) => (
            <button key={op.nome} type="button" className="chip" aria-pressed={i === sel} onClick={() => setSel(i)}>
              {i === sel ? <motion.span layoutId="chip-acha" className="chip-fundo" transition={{ type: "spring", stiffness: 400, damping: 32 }} /> : null}
              <span>{op.nome}</span>
            </button>
          ))}
        </div>
        <div className="res">
          <AnimatePresence mode="wait">
            <motion.span key={o.r} aria-live="polite" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>{o.r}</motion.span>
          </AnimatePresence>
          <a className="botao" href="#vitrine" onClick={() => dispatchEvent(new CustomEvent("ver-peca", { detail: o.ir }))}>Ver</a>
        </div>
      </div>
    </section>
  );
}
