"use client";
import { motion, useAnimationFrame, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform, useVelocity, wrap } from "motion/react";
import { useRef } from "react";

/** Faixa de palavras que corre e acelera com a rolagem (ideia do ScrollVelocity do React Bits, refeito com motion). */
function Linha({ texto, base, vazada }: { texto: string; base: number; vazada?: boolean }) {
  const calmo = useReducedMotion();
  const x = useMotionValue(0);
  const { scrollY } = useScroll();
  const vel = useSpring(useVelocity(scrollY), { damping: 50, stiffness: 400 });
  const fator = useTransform(vel, [0, 1000], [0, 4], { clamp: false });
  const dir = useRef(1);
  const pos = useTransform(x, (v) => `${wrap(-25, 0, v)}%`);
  useAnimationFrame((_, delta) => {
    if (calmo) return;
    let m = dir.current * base * (delta / 1000);
    if (fator.get() < 0) dir.current = -1; else if (fator.get() > 0) dir.current = 1;
    m += dir.current * m * fator.get();
    x.set(x.get() + m);
  });
  return (
    <div className={`linha${vazada ? " vazada" : ""}`} aria-hidden="true">
      <motion.div style={{ x: pos, display: "flex" }}>
        {Array.from({ length: 4 }, (_, i) => <span key={i}>{texto}</span>)}
      </motion.div>
    </div>
  );
}
export function ScrollVelocity({ textos }: { textos: [string, string] }) {
  return (
    <div className="velocidade">
      <p className="sr">{textos.join(" ")}</p>
      <Linha texto={textos[0]} base={-3} />
      <Linha texto={textos[1]} base={3} vazada />
    </div>
  );
}
