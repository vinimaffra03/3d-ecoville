"use client";
import { motion, useScroll, useSpring, useTransform } from "motion/react";

/** Barra de progresso no topo: o fio vai sendo depositado e o bico anda conforme a rolagem. */
export function BarraImpressao() {
  const { scrollYProgress } = useScroll();
  const p = useSpring(scrollYProgress, { stiffness: 120, damping: 24, restDelta: 0.001 });
  const left = useTransform(p, (v) => `${v * 100}%`);
  return (
    <div className="barra-imp" aria-hidden="true">
      <motion.div className="fio" style={{ scaleX: p }} />
      <motion.div className="bico" style={{ left }} />
    </div>
  );
}
