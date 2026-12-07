"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

/** Palavra que troca sozinha, letra por letra (ideia do RotatingText do React Bits, refeito com motion). */
export function TextoGirando({ palavras, intervalo = 2200 }: { palavras: string[]; intervalo?: number }) {
  const calmo = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (calmo) return;
    const t = setInterval(() => setI((n) => (n + 1) % palavras.length), intervalo);
    return () => clearInterval(t);
  }, [calmo, palavras.length, intervalo]);
  return (
    <span className="girando" aria-live="off">
      <span className="sr">{palavras.join(", ")}</span>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={palavras[i]} className="girando-p" aria-hidden="true" layout>
          {[...palavras[i]].map((l, k) => (
            <motion.span key={k} style={{ display: "inline-block", whiteSpace: "pre" }} initial={{ y: "100%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: "-110%", opacity: 0 }} transition={{ type: "spring", stiffness: 300, damping: 26, delay: k * 0.02 }}>{l}</motion.span>
          ))}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
