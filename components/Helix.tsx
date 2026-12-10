"use client";
import { animate, motion, useAnimationFrame, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform, type MotionValue } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useSite } from "@/components/ProvedorSite";
import type { Peca } from "@/data/pecas";
import { Carretel } from "./Carretel";
import { Magnet } from "./Magnet";

/**
 * "Saíram da impressora" em espiral (helix), no formato do Gallery helix do Motion+, mas com código nosso:
 * cada peça fica num ângulo da espiral e numa altura proporcional a esse ângulo, como a rosca de um parafuso.
 * Arrastar gira com inércia e encaixa na peça mais próxima; roda do mouse e setas do teclado também giram;
 * parada, a espiral gira devagar sozinha. A peça da frente mostra nome, descrição e o pedido no WhatsApp.
 */
const POR_VOLTA = 6;
const PASSO = 360 / POR_VOLTA;

/** ângulo relativo à frente, dentro de um ciclo inteiro da rosca (n peças × PASSO), pra cada peça ter a sua altura */
const ajusta = (a: number, n: number) => { const c = n * PASSO; return ((((a + c / 2) % c) + c) % c) - c / 2; };

function Item({ peca, i, n, rot, raio, subida, frente, onEscolhe }: { peca: Peca; i: number; n: number; rot: MotionValue<number>; raio: number; subida: number; frente: boolean; onEscolhe: () => void }) {
  // ângulo desta peça em relação à frente (-180..180): define a posição na rosca e o destaque
  const ang = useTransform(rot, (r) => ajusta(i * PASSO + r, n));
  const transform = useTransform(ang, (a) => `translateY(${(-a / PASSO) * subida}px) rotateY(${a}deg) translateZ(${raio}px) scale(${1 - Math.min(Math.abs(a), 120) / 600})`);
  const opacity = useTransform(ang, (a) => { const m = Math.abs(a); return m > 215 ? 0 : m > 120 ? 0.3 * (1 - (m - 120) / 95) + 0.05 : 1 - m / 200; });
  const zIndex = useTransform(ang, (a) => Math.round(200 - Math.abs(a)));
  return (
    <motion.div className={`hx${frente ? " frente" : ""}`} style={{ transform, opacity, zIndex }} onClick={onEscolhe} aria-hidden={!frente}>
      <div className="cart">
        <Carretel peca={peca} claro imprimir={false} tam="200px" />
        <b>{peca.curto}</b>
      </div>
    </motion.div>
  );
}

export function Helix({ pecas, inicial = 0 }: { pecas: Peca[]; inicial?: number }) {
  const calmo = useReducedMotion();
  const { zap: linkZap } = useSite();
  const rot = useMotionValue(-inicial * PASSO);
  const [frente, setFrente] = useState(inicial);
  const [tam, setTam] = useState({ raio: 330, subida: 34 });
  const ocioso = useRef(0);
  const arrasto = useRef<{ x: number; r: number; t: number; v: number } | null>(null);
  const anim = useRef<ReturnType<typeof animate> | null>(null);
  const caixa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mede = () => setTam(innerWidth < 600 ? { raio: 150, subida: 22 } : innerWidth < 1000 ? { raio: 250, subida: 30 } : { raio: 330, subida: 34 });
    mede();
    addEventListener("resize", mede);
    return () => removeEventListener("resize", mede);
  }, []);

  useMotionValueEvent(rot, "change", (r) => {
    const n = pecas.length;
    const f = ((Math.round(-r / PASSO) % n) + n) % n;
    if (f !== frente) setFrente(f);
  });

  // giro lento quando ninguém mexe há 3 s
  useAnimationFrame((_, delta) => {
    if (calmo || arrasto.current || anim.current?.state === "running") return;
    ocioso.current += delta;
    if (ocioso.current > 3000) rot.set(rot.get() - (delta / 1000) * 7);
  });

  const encaixe = (alvo: number) => Math.round(alvo / PASSO) * PASSO;
  const vaiPara = (alvo: number) => {
    ocioso.current = 0;
    anim.current?.stop();
    if (calmo) { rot.set(alvo); return; }
    anim.current = animate(rot, alvo, { type: "spring", stiffness: 120, damping: 20 });
  };
  const gira = (dir: number) => vaiPara(encaixe(rot.get()) - dir * PASSO);

  // a peça escolhida no seletor "Preciso de uma peça pra…" vem por evento
  useEffect(() => {
    const ver = (e: Event) => {
      const i = pecas.findIndex((p) => p.id === (e as CustomEvent<string>).detail);
      if (i < 0) return;
      const atual = encaixe(rot.get()), alvoBase = -i * PASSO;
      const volta = 360 * (pecas.length / POR_VOLTA);
      const dif = ((((alvoBase - atual) % volta) + volta * 1.5) % volta) - volta / 2;
      vaiPara(atual + dif);
    };
    addEventListener("ver-peca", ver);
    return () => removeEventListener("ver-peca", ver);
  });

  // roda do mouse: um passo por gesto
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    let trava = 0;
    const roda = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) < Math.abs(e.deltaY) && !e.shiftKey) return; // rolagem vertical continua rolando a página
      e.preventDefault();
      const agora = Date.now();
      if (agora - trava < 260) return;
      trava = agora;
      gira(Math.sign(e.deltaX || e.deltaY));
    };
    el.addEventListener("wheel", roda, { passive: false });
    return () => el.removeEventListener("wheel", roda);
  });

  const p = pecas[frente];
  return (
    <>
      <div
        ref={caixa}
        className="helix"
        tabIndex={0}
        role="group"
        aria-roledescription="galeria em espiral"
        aria-label="Peças que já saíram da impressora. Arraste ou use as setas."
        onKeyDown={(e) => { if (e.key === "ArrowRight") { e.preventDefault(); gira(1); } if (e.key === "ArrowLeft") { e.preventDefault(); gira(-1); } }}
        onPointerDown={(e) => {
          anim.current?.stop();
          ocioso.current = 0;
          arrasto.current = { x: e.clientX, r: rot.get(), t: performance.now(), v: 0 };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const a = arrasto.current;
          if (!a) return;
          const agora = performance.now();
          const novo = a.r + (e.clientX - a.x) * 0.35;
          a.v = ((novo - rot.get()) / Math.max(agora - a.t, 1)) * 1000;
          a.t = agora;
          rot.set(novo);
        }}
        onPointerUp={() => {
          const a = arrasto.current;
          arrasto.current = null;
          if (!a) return;
          if (calmo) { rot.set(encaixe(rot.get())); return; }
          anim.current = animate(rot, rot.get(), { type: "inertia", velocity: a.v, power: 0.35, timeConstant: 320, modifyTarget: encaixe, bounceStiffness: 200, bounceDamping: 22 });
        }}
        onPointerCancel={() => { arrasto.current = null; }}
      >
        <div className="eixo">
          <div className="poste" aria-hidden="true" />
          {pecas.map((pc, i) => (
            <Item key={pc.id} peca={pc} i={i} n={pecas.length} rot={rot} raio={tam.raio} subida={tam.subida} frente={i === frente} onEscolhe={() => {
              const atual = encaixe(rot.get());
              const a = ajusta(i * PASSO + atual, pecas.length);
              if (Math.abs(a) > 1) vaiPara(atual - a);
            }} />
          ))}
        </div>
      </div>
      <div className="info" aria-live="polite"><b>{p.curto}</b><p>{p.desc}</p></div>
      <div className="navega">
        <button className="seta" type="button" aria-label="Peça anterior" onClick={() => gira(-1)}>←</button>
        <Magnet><a className="botao" href={linkZap(`Oi! Quero um orçamento: ${p.nome}.`)} target="_blank" rel="noopener">Pedir essa peça</a></Magnet>
        <button className="seta" type="button" aria-label="Próxima peça" onClick={() => gira(1)}>→</button>
      </div>
    </>
  );
}
