"use client";
import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";

/** Título de seção que aparece em camadas (8 degraus), com a linha do bico subindo, quando entra na tela. */
const N = 8;
const degraus = (t: number) => Math.ceil(t * N) / N;

export function TituloImpresso({ children, id, className = "sec" }: { children: ReactNode; id?: string; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const visto = useInView(ref, { once: true, margin: "0px 0px -12% 0px" });
  const calmo = useReducedMotion();
  const p = useMotionValue(calmo ? 1 : 0);
  const clip = useTransform(p, (v) => `inset(${(1 - v) * 100}% -4% -10% -4%)`);
  const topo = useTransform(p, (v) => `${(1 - v) * 100}%`);
  const op = useTransform(p, [0, 0.03, 0.94, 1], [0, 1, 1, 0]);
  useEffect(() => {
    if (calmo) { p.set(1); return; }
    if (!visto) return;
    const a = animate(p, 1, { duration: 0.7, ease: degraus });
    return () => a.stop();
  }, [visto, calmo, p]);
  return (
    <h2 ref={ref} id={id} className={className}>
      <span className="tit-imp">
        <motion.span className="tit-imp-corpo" style={{ clipPath: clip }}>{children}</motion.span>
        <motion.span className="tit-imp-bico" style={{ top: topo, opacity: op }} aria-hidden="true" />
      </span>
    </h2>
  );
}
