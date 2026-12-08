"use client";
import { motion, useReducedMotion } from "motion/react";
import { Fragment } from "react";
import { useHidratado } from "./useHidratado";

/**
 * Título que sobe letra por letra (ideia do SplitText do React Bits, refeito com motion). Leitores de tela leem o texto inteiro.
 * No primeiro carregamento o título já vem no lugar (não depende do JS); a subida acontece ao chegar por navegação interna.
 */
export function SplitText({ texto, className, atraso = 0.1 }: { texto: string; className?: string; atraso?: number }) {
  const calmo = useReducedMotion();
  const hidratado = useHidratado();
  let i = 0;
  return (
    <h1 className={className} aria-label={texto}>
      {texto.split(" ").map((p, k) => (
        <Fragment key={k}>
        {k > 0 ? " " : null}
        <span className="palavra" aria-hidden="true">
          {[...p].map((l, j) => {
            const n = i++;
            return (
              <motion.span key={j} className="letra" initial={calmo || !hidratado ? false : { y: "110%" }} animate={{ y: 0 }} transition={{ type: "spring", stiffness: 220, damping: 22, delay: atraso + n * 0.022 }}>
                {l}
              </motion.span>
            );
          })}
        </span>
        </Fragment>
      ))}
    </h1>
  );
}
