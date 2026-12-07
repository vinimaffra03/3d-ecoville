"use client";
import { motion, useReducedMotion } from "motion/react";

/** Título que sobe letra por letra (ideia do SplitText do React Bits, refeito com motion). Leitores de tela leem o texto inteiro. */
export function SplitText({ texto, className, atraso = 0.1 }: { texto: string; className?: string; atraso?: number }) {
  const calmo = useReducedMotion();
  let i = 0;
  return (
    <h1 className={className} aria-label={texto}>
      {texto.split(" ").map((p, k) => (
        <span key={k} className="palavra" aria-hidden="true">
          {[...p].map((l, j) => {
            const n = i++;
            return (
              <motion.span key={j} className="letra" initial={calmo ? false : { y: "110%" }} animate={{ y: 0 }} transition={{ type: "spring", stiffness: 220, damping: 22, delay: atraso + n * 0.022 }}>
                {l}
              </motion.span>
            );
          })}
          {" "}
        </span>
      ))}
    </h1>
  );
}
