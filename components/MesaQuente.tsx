"use client";
import { useEffect, useRef } from "react";

// A grade da mesa de impressão: as casas acendem sob o mouse e esfriam atrás, como rastro de calor.
// Ideia do Interactive Grid (balick, via 21st.dev), refeito em canvas. Só no computador e sem "reduzir movimento".
const CASA = 32;

export function MesaQuente() {
  const tela = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = tela.current;
    const mesa = c?.parentElement;
    const pai = mesa?.parentElement; // a seção da abertura recebe o mouse; a .mesa ignora o ponteiro
    if (!c || !mesa || !pai) return;
    const fino = matchMedia("(hover: hover) and (pointer: fine)").matches;
    const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fino || calmo) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;

    let cols = 0, lins = 0, dpr = 1;
    let calor = new Float32Array(0);
    let laco = 0;
    const mede = () => {
      dpr = Math.min(2, devicePixelRatio || 1);
      const r = pai.getBoundingClientRect();
      c.width = r.width * dpr; c.height = r.height * dpr;
      cols = Math.ceil(r.width / CASA); lins = Math.ceil(r.height / CASA);
      calor = new Float32Array(cols * lins);
    };
    const desenha = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, c.width, c.height);
      let vivo = false;
      for (let i = 0; i < calor.length; i += 1) {
        const q = calor[i];
        if (q < 0.02) { calor[i] = 0; continue; }
        vivo = true;
        const x = (i % cols) * CASA, y = Math.floor(i / cols) * CASA;
        // quente = latão; esfriando = verde
        ctx.fillStyle = q > 0.55 ? `rgba(239,191,58,${(q - 0.35) * 0.55})` : `rgba(94,159,44,${q * 0.7})`;
        ctx.fillRect(x + 1, y + 1, CASA - 2, CASA - 2);
        calor[i] = q * 0.955;
      }
      laco = vivo ? requestAnimationFrame(desenha) : 0;
    };
    const move = (e: PointerEvent) => {
      const r = pai.getBoundingClientRect();
      const cx = Math.floor((e.clientX - r.left) / CASA), cy = Math.floor((e.clientY - r.top) / CASA);
      if (cx < 0 || cy < 0 || cx >= cols || cy >= lins) return;
      calor[cy * cols + cx] = 1;
      if (!laco) laco = requestAnimationFrame(desenha);
    };
    mede();
    const ro = new ResizeObserver(mede);
    ro.observe(pai);
    pai.addEventListener("pointermove", move);
    return () => { ro.disconnect(); pai.removeEventListener("pointermove", move); cancelAnimationFrame(laco); };
  }, []);

  return (
    <div className="mesa" aria-hidden="true">
      <canvas ref={tela} />
    </div>
  );
}
