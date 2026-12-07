"use client";
import { animate, motion, useInView, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";

/**
 * Assinatura da marca: o conteúdo aparece de baixo pra cima em degraus, como camadas de impressão, com o bico passando.
 * Com `cabecote`, mostra também o pórtico da impressora: o trilho sobe camada a camada e o cabeçote vai e volta;
 * no fim, ele estaciona no alto. `onCamada` informa a camada atual (0..16).
 */
export const CAMADAS = 16;
export const degraus = (t: number) => Math.ceil(t * CAMADAS) / CAMADAS;

export function ImprimeCamadas({ children, atraso = 0, duracao = 1.3, sempre = false, cabecote = false, onCamada }: { children: ReactNode; atraso?: number; duracao?: number; sempre?: boolean; cabecote?: boolean; onCamada?: (n: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const visto = useInView(ref, { once: true, margin: "0px 0px -15% 0px" });
  const calmo = useReducedMotion();
  const p = useMotionValue(calmo ? 1 : 0);
  const clip = useTransform(p, (v) => `inset(${(1 - v) * 100}% -30% -30% -30%)`);
  const topo = useTransform(p, (v) => `${(1 - v) * 100}%`);
  const bicoOp = useTransform(p, [0, 0.02, 0.95, 1], [0, 1, 1, 0]);
  const cabX = useTransform(p, (v) => (v >= 1 ? "92%" : Math.round(v * CAMADAS) % 2 ? "84%" : "16%"));
  useMotionValueEvent(p, "change", (v) => onCamada?.(Math.round(v * CAMADAS)));

  useEffect(() => {
    if (calmo) { p.set(1); onCamada?.(CAMADAS); return; }
    if (!visto && !sempre) return;
    p.set(0);
    const a = animate(p, 1, { duration: duracao, delay: atraso, ease: degraus });
    return () => a.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visto, sempre, calmo, atraso, duracao, p]);

  return (
    <div ref={ref} className="imprime">
      <motion.div className="corpo" style={{ clipPath: clip }}>{children}</motion.div>
      {cabecote ? (
        <motion.div className="portico" style={{ top: topo }} aria-hidden="true">
          <span className="trilho" />
          <motion.span className="cabeca" style={{ left: cabX }} />
        </motion.div>
      ) : (
        <motion.span className="bico-linha" style={{ top: topo, opacity: bicoOp }} aria-hidden="true" />
      )}
    </div>
  );
}
