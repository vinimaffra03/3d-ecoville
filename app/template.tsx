"use client";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

/** Transição entre páginas: a página nova sobe e aparece. */
export default function Template({ children }: { children: ReactNode }) {
  const calmo = useReducedMotion();
  return (
    <motion.div initial={calmo ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 160, damping: 24 }}>
      {children}
    </motion.div>
  );
}
