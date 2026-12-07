"use client";
import { animate, useInView, useMotionValue, useMotionValueEvent, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

// Contador de tambor, como o visor de uma máquina. Ideia do Mechanical Odometer (cipriantitire, MIT, via 21st.dev),
// reescrito do zero: só a última casa é girada; as outras só andam enquanto a casa de baixo passa do 9 para o 0.
const TRANSPORTE = 0.1; // a primeira virada usa o último décimo da volta da casa de baixo
const ALTURA = 1.1; // altura de cada número, em em

function posicoes(v: number, casas: number) {
  const out: number[] = [];
  let abaixo = v % 10;
  out.push(abaixo);
  for (let k = 1; k < casas; k += 1) {
    const w = k === 1 ? TRANSPORTE : 1;
    const digito = Math.floor(v / 10 ** k) % 10;
    abaixo = digito + Math.min(1, Math.max(0, (abaixo - 10 + w) / w));
    out.push(abaixo);
  }
  return out; // índice 0 = unidade
}

export function Tambor({ valor, casas, sufixo = "", dur = 1.3, aoAparecer = true }: { valor: number; casas?: number; sufixo?: string; dur?: number; aoAparecer?: boolean }) {
  const n = casas ?? String(valor).length;
  const ref = useRef<HTMLSpanElement>(null);
  const tiras = useRef<(HTMLSpanElement | null)[]>([]);
  const visto = useInView(ref, { once: true });
  const calmo = useReducedMotion();
  const v = useMotionValue(0);

  const pinta = (x: number) => {
    posicoes(Math.max(0, x), n).forEach((p, k) => {
      const el = tiras.current[n - 1 - k];
      if (el) el.style.transform = `translateY(${-p * ALTURA}em)`;
    });
  };
  useMotionValueEvent(v, "change", pinta);

  useEffect(() => {
    if (calmo) { v.set(valor); pinta(valor); return; }
    if (aoAparecer && !visto) return;
    const a = animate(v, valor, { duration: dur, ease: [0.2, 0.8, 0.2, 1] });
    return () => a.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valor, visto, calmo]);

  return (
    <span ref={ref} className="tambor">
      <span className="sr">{valor}{sufixo}</span>
      <span className="tambor-janela" aria-hidden="true">
        {Array.from({ length: n }, (_, i) => (
          <span key={i} className="tambor-roda">
            <span className="tambor-tira" ref={(el) => { tiras.current[i] = el; }}>
              {"01234567890".split("").map((d, j) => <span key={j}>{d}</span>)}
            </span>
          </span>
        ))}
      </span>
      {sufixo ? <span aria-hidden="true" style={{ whiteSpace: "pre" }}>{sufixo}</span> : null}
    </span>
  );
}
