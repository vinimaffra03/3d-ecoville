"use client";
import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";

/** Assinatura da marca: o conteúdo aparece de baixo pra cima em degraus, como camadas de impressão, com o bico passando. */
const CAMADAS = 16;
const degraus = (t: number) => Math.ceil(t * CAMADAS) / CAMADAS;

export function ImprimeCamadas({ children, atraso = 0, duracao = 1.3, sempre = false }: { children: ReactNode; atraso?: number; duracao?: number; sempre?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const visto = useInView(ref, { once: true, margin: "0px 0px -15% 0px" });
  const calmo = useReducedMotion();
  const p = useMotionValue(calmo ? 1 : 0);
  const clip = useTransform(p, (v) => `inset(${(1 - v) * 100}% -30% -30% -30%)`);
  const topo = useTransform(p, (v) => `${(1 - v) * 100}%`);
  const bicoOp = useTransform(p, [0, 0.02, 0.95, 1], [0, 1, 1, 0]);

  useEffect(() => {
    if (calmo) { p.set(1); return; }
    if (!visto && !sempre) return;
    p.set(0);
    const a = animate(p, 1, { duration: duracao, delay: atraso, ease: degraus });
    return () => a.stop();
  }, [visto, sempre, calmo, atraso, duracao, p]);

  return (
    <div ref={ref} className="imprime">
      <motion.div className="corpo" style={{ clipPath: clip }}>{children}</motion.div>
      <motion.span className="bico-linha" style={{ top: topo, opacity: bicoOp }} aria-hidden="true" />
    </div>
  );
}
