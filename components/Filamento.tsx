"use client";
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import { useRef } from "react";

/** O fio de filamento que sai do carretel e se desenrola conforme a rolagem (pathLength). */
export function Filamento() {
  const calmo = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 80%", "end 10%"] });
  const p = useSpring(useTransform(scrollYProgress, [0, 1], [0.15, 1]), { stiffness: 80, damping: 22 });
  return (
    <div ref={ref} className="filamento" aria-hidden="true">
    <svg viewBox="0 0 600 420" preserveAspectRatio="none">
      <motion.path
        d="M600 40 C 470 30, 430 130, 500 170 S 560 290, 420 300 S 240 250, 260 360 S 120 420, 40 380"
        fill="none" stroke="var(--latao)" strokeWidth="4" strokeLinecap="round"
        style={calmo ? undefined : { pathLength: p }}
      />
    </svg>
    </div>
  );
}
