"use client";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { useHidratado } from "@/components/useHidratado";

/**
 * Transição entre páginas: a página nova sobe e aparece.
 * No primeiro carregamento não esconde nada (o HTML do servidor já chega visível);
 * a animação vale só quando a pessoa troca de página dentro do site.
 */
export default function Template({ children }: { children: ReactNode }) {
  const calmo = useReducedMotion();
  const hidratado = useHidratado();
  return (
    <motion.div initial={calmo || !hidratado ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 160, damping: 24 }}>
      {children}
    </motion.div>
  );
}
