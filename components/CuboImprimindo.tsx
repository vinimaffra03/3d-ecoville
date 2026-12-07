"use client";
import { useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

/** Cubo pequeno sendo impresso camada por camada, em loop, só enquanto está na tela. */
const N = 9;
export function CuboImprimindo() {
  const ref = useRef<HTMLDivElement>(null);
  const visivel = useInView(ref, { margin: "-10% 0px" });
  const calmo = useReducedMotion();
  const [k, setK] = useState(N);
  useEffect(() => {
    if (calmo || !visivel) { setK(N); return; }
    setK(0);
    const t = setInterval(() => setK((x) => (x >= N + 4 ? 0 : x + 1)), 260);
    return () => clearInterval(t);
  }, [visivel, calmo]);
  return (
    <div ref={ref} className="cubo" aria-hidden="true">
      {Array.from({ length: N }, (_, i) => (
        <span key={i} className={`cam${i < k ? " on" : ""}${i === k - 1 && k <= N ? " nova" : ""}`} style={{ ["--i" as string]: i }} />
      ))}
      <span className="bico-cubo" style={{ ["--k" as string]: Math.min(k, N) }} />
    </div>
  );
}
