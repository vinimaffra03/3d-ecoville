"use client";
import { useAnimationFrame, useInView, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform, useVelocity } from "motion/react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

// Palavras correndo ao longo de um fio de filamento em curva. Ideia do Marquee Along SVG Path
// (danielpetho, via 21st.dev), refeito com textPath: desacelera com o mouse em cima e acelera com a rolagem.
type Item = { t: string; href?: string };
const MAX_REP = 12;

function onda(w: number, y: number, amp: number, periodo: number, fase = 0) {
  let x = -60 - fase;
  let d = `M ${x} ${y}`;
  let sobe = true;
  while (x < w + 60) {
    const meio = periodo / 2;
    const a = sobe ? -amp : amp;
    d += ` C ${x + meio / 3} ${y + a}, ${x + (2 * meio) / 3} ${y + a}, ${x + meio} ${y}`;
    x += meio;
    sobe = !sobe;
  }
  return d;
}

function Linha({ d, itens, base, classe, ativo, devagar }: { d: string; itens: Item[]; base: number; classe: string; ativo: boolean; devagar: { get: () => number } }) {
  const id = useId().replace(/:/g, "");
  const caminho = useRef<SVGPathElement>(null);
  const medida = useRef<SVGTextElement>(null);
  const tp = useRef<SVGTextPathElement>(null);
  const [rep, setRep] = useState(4);
  const volta = useRef(1);
  const pos = useMotionValue(0);
  const { scrollY } = useScroll();
  const vel = useSpring(useVelocity(scrollY), { damping: 50, stiffness: 400 });
  const fator = useTransform(vel, [0, 1000], [0, 3], { clamp: false });
  const calmo = useReducedMotion();

  // Mede UMA volta num texto fora do caminho (no Safari, o texto sobre o caminho só mede o trecho visível,
  // e a conta de repetições crescia sem parar até travar a página). Repetições com teto.
  useLayoutEffect(() => {
    if (!medida.current || !caminho.current) return;
    const umaVolta = medida.current.getComputedTextLength();
    if (!(umaVolta > 20)) return;
    volta.current = umaVolta;
    const precisa = Math.min(MAX_REP, Math.max(2, Math.ceil(caminho.current.getTotalLength() / umaVolta) + 1));
    setRep((r) => (r === precisa ? r : precisa));
  }, [d]);

  useAnimationFrame((_, delta) => {
    if (calmo || !ativo || !tp.current) return;
    const m = base * (delta / 1000) * devagar.get() * (1 + Math.abs(fator.get()));
    pos.set(pos.get() + m);
    const v = volta.current;
    const off = ((pos.get() % v) + v) % v;
    tp.current.setAttribute("startOffset", String(-off));
  });

  return (
    <g className={classe}>
      <path id={id} ref={caminho} d={d} />
      <text ref={medida} visibility="hidden" aria-hidden="true">
        {itens.map((it, k) => <tspan key={k}>{it.t}<tspan className="sep">  ●  </tspan></tspan>)}
      </text>
      <text>
        <textPath ref={tp} href={`#${id}`} startOffset="0">
          {Array.from({ length: rep }, (_, r) =>
            itens.map((it, k) =>
              it.href ? (
                <a key={`${r}-${k}`} href={it.href} tabIndex={-1}><tspan>{it.t}</tspan><tspan className="sep">  ●  </tspan></a>
              ) : (
                <tspan key={`${r}-${k}`}>{it.t}<tspan className="sep">  ●  </tspan></tspan>
              ),
            ),
          )}
        </textPath>
      </text>
    </g>
  );
}

export function FioPalavras({ principal, apoio }: { principal: Item[]; apoio: Item[] }) {
  const caixa = useRef<HTMLDivElement>(null);
  const ativo = useInView(caixa);
  const [tam, setTam] = useState({ w: 1200, h: 300, cel: false });
  const alvo = useMotionValue(1);
  const devagar = useSpring(alvo, { damping: 40, stiffness: 300 });

  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      const cel = w < 700;
      setTam({ w, h: cel ? 220 : 300, cel });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { w, h, cel } = tam;
  const p1 = onda(w, h * 0.45, cel ? 26 : 46, cel ? 520 : Math.max(700, w / 1.6));
  const p2 = onda(w, h * 0.82, cel ? 12 : 20, cel ? 380 : 560, 120);

  return (
    <div className="fio-palavras" ref={caixa} onPointerEnter={() => alvo.set(0.2)} onPointerLeave={() => alvo.set(1)}>
      <nav className="fio-nav" aria-label="Peças por ocasião">
        {principal.filter((i) => i.href).map((i) => <a key={i.t} href={i.href}>{i.t}</a>)}
      </nav>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
        <Linha d={p2} itens={apoio} base={-26} classe="fio-apoio" ativo={ativo} devagar={devagar} />
        <Linha d={p1} itens={principal} base={cel ? 34 : 48} classe="fio-principal" ativo={ativo} devagar={devagar} />
      </svg>
    </div>
  );
}
