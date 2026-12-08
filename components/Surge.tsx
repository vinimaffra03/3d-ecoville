"use client";
import { motion, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Aparece subindo quando entra na tela, com atraso para formar sequência.
 * O HTML do servidor chega visível: só depois que o JS roda, o que está abaixo da tela é escondido
 * para aparecer na rolagem. Sem JS (ou com erro no celular), nada fica invisível.
 */
export function Surge({ children, atraso = 0, className }: { children: ReactNode; atraso?: number; className?: string }) {
  const calmo = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const visto = useInView(ref, { once: true, margin: "-10% 0px" });
  const [esconde, setEsconde] = useState(false);
  useEffect(() => {
    if (calmo || !ref.current) return;
    const abaixo = ref.current.getBoundingClientRect().top > window.innerHeight;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- medir a posição só dá depois de montar
    if (abaixo) setEsconde(true);
  }, [calmo]);
  const fora = esconde && !visto;
  return (
    <motion.div
      ref={ref}
      className={className}
      initial={false}
      animate={fora ? { opacity: 0, y: 28 } : { opacity: 1, y: 0 }}
      transition={fora ? { duration: 0 } : { type: "spring", stiffness: 140, damping: 20, delay: atraso }}
    >
      {children}
    </motion.div>
  );
}
