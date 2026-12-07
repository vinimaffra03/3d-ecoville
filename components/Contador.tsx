"use client";
import { animate, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

/** Número que conta ao aparecer (ideia do CountUp do React Bits). */
export function Contador({ ate, sufixo = "", dur = 1.4 }: { ate: number; sufixo?: string; dur?: number }) {
  const ref = useRef<HTMLElement>(null);
  const visto = useInView(ref, { once: true });
  const calmo = useReducedMotion();
  const [v, setV] = useState(calmo ? ate : 0);
  useEffect(() => {
    if (calmo) { setV(ate); return; }
    if (!visto) return;
    const a = animate(0, ate, { duration: dur, ease: [0.2, 0.8, 0.2, 1], onUpdate: (n) => setV(Math.round(n)) });
    return () => a.stop();
  }, [visto, calmo, ate, dur]);
  return <b ref={ref}>{v}{sufixo}</b>;
}
