"use client";
import { useEffect } from "react";

/** Faíscas no clique de botões e chips (ideia do ClickSpark do React Bits), sem canvas: 8 riscos animados e removidos. */
export function Faiscas() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const clique = (e: PointerEvent) => {
      const alvo = (e.target as Element | null)?.closest(".botao, .chip, .seta, .sp-botao, .favorito");
      if (!alvo) return;
      const raiz = document.createElement("div");
      raiz.className = "faisca";
      raiz.style.left = `${e.clientX}px`;
      raiz.style.top = `${e.clientY}px`;
      for (let k = 0; k < 8; k++) {
        const s = document.createElement("i");
        s.style.rotate = `${k * 45}deg`;
        raiz.appendChild(s);
        s.animate([{ transform: "translateX(6px) scaleX(1)", opacity: 1 }, { transform: "translateX(26px) scaleX(0.2)", opacity: 0 }], { duration: 420, easing: "cubic-bezier(.2,.7,.3,1)" });
      }
      document.body.appendChild(raiz);
      setTimeout(() => raiz.remove(), 450);
    };
    document.addEventListener("pointerdown", clique);
    return () => document.removeEventListener("pointerdown", clique);
  }, []);
  return null;
}
