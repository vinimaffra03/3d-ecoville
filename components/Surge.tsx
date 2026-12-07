"use client";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

/** Aparece subindo quando entra na tela (whileInView), com atraso para formar sequência. */
export function Surge({ children, atraso = 0, className }: { children: ReactNode; atraso?: number; className?: string }) {
  const calmo = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={calmo ? false : { opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-10% 0px" }}
      transition={{ type: "spring", stiffness: 140, damping: 20, delay: atraso }}
    >
      {children}
    </motion.div>
  );
}
