"use client";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

export type Palavra = { t: string; foto: string };

/** Palavra que troca sozinha, letra por letra, com um adesivo redondo da peça daquela ocasião
 *  que descola e cola de novo a cada troca (ideia do Sticker Swap Headline, via 21st.dev, refeito com motion). */
export function TextoGirando({ palavras, intervalo = 2400 }: { palavras: Palavra[]; intervalo?: number }) {
  const calmo = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (calmo) return;
    const t = setInterval(() => setI((n) => (n + 1) % palavras.length), intervalo);
    return () => clearInterval(t);
  }, [calmo, palavras.length, intervalo]);
  const p = palavras[i];
  const giro = i % 2 ? 9 : -8;
  return (
    <>
      <span className="girando" aria-live="off">
        <span className="sr">{palavras.map((x) => x.t).join(", ")}</span>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={p.t} className="girando-p" aria-hidden="true" layout>
            {[...p.t].map((l, k) => (
              <motion.span key={k} style={{ display: "inline-block", whiteSpace: "pre" }} initial={{ y: "100%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: "-110%", opacity: 0 }} transition={{ type: "spring", stiffness: 300, damping: 26, delay: k * 0.02 }}>{l}</motion.span>
            ))}
          </motion.span>
        </AnimatePresence>
      </span>
      <span className="adesivo-lugar" aria-hidden="true">
        <AnimatePresence initial={false}>
          <motion.span
            key={p.foto}
            className="adesivo"
            initial={{ scale: 0, rotate: giro - 40, opacity: 0 }}
            animate={{ scale: 1, rotate: giro, opacity: 1 }}
            exit={{ scale: 0.6, rotate: giro + 35, x: 18, y: -26, opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 18 }}
          >
            <Image src={p.foto} alt="" width={96} height={96} sizes="48px" />
          </motion.span>
        </AnimatePresence>
      </span>
    </>
  );
}
