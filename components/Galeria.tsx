"use client";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as PE } from "react";
import type { Foto } from "@/data/produtos";

// Galeria no formato do Mercado Livre: miniaturas ao lado, lupa ao passar o mouse e foto aberta em tela cheia
// com zoom (clique ou toque para aproximar, mova para percorrer).
// Proteção contra cópia: sem clique direito, sem arrastar, sem "salvar imagem" no toque longo e uma película
// transparente por cima da foto. Isso dificulta; print de tela nenhum site consegue impedir.
const bloqueia = (e: { preventDefault: () => void }) => e.preventDefault();

function Vista({ f, sizes, prioridade }: { f: Foto; sizes: string; prioridade?: boolean }) {
  return (
    <span className="gal-vista" style={{ background: f.fundo } as CSSProperties}>
      <Image src={f.src} alt={f.legenda} width={f.w} height={f.h} sizes={sizes} priority={prioridade} draggable={false} style={f.zoom ? { transform: `scale(${f.zoom})` } : undefined} />
    </span>
  );
}

export function Galeria({ fotos, nome }: { fotos: Foto[]; nome: string }) {
  const calmo = useReducedMotion();
  const [i, setI] = useState(0);
  const [lupa, setLupa] = useState<{ x: number; y: number } | null>(null);
  const [aberta, setAberta] = useState(false);
  const [perto, setPerto] = useState<{ x: number; y: number } | null>(null);
  const fechar = useRef<HTMLButtonElement>(null);
  const toque = useRef<number | null>(null);
  const [montado, setMontado] = useState(false);
  useEffect(() => setMontado(true), []);
  const n = fotos.length;
  const vai = useCallback((k: number) => setI(((k % n) + n) % n), [n]);

  useEffect(() => {
    if (!aberta) return;
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    fechar.current?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAberta(false);
      if (e.key === "ArrowRight") { setPerto(null); vai(i + 1); }
      if (e.key === "ArrowLeft") { setPerto(null); vai(i - 1); }
    };
    addEventListener("keydown", tecla);
    return () => { document.body.style.overflow = antes; removeEventListener("keydown", tecla); };
  }, [aberta, i, vai]);

  const ponto = (e: PE<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 };
  };

  return (
    <div className="galeria" onContextMenu={bloqueia} onDragStart={bloqueia}>
      <div className="gal-minis" role="tablist" aria-label={`Fotos de ${nome}`}>
        {fotos.map((f, k) => (
          <button key={k} type="button" role="tab" aria-selected={k === i} aria-label={`Foto ${k + 1}: ${f.legenda}`} className="gal-mini" onClick={() => vai(k)} onMouseEnter={() => vai(k)}>
            <Vista f={f} sizes="64px" />
          </button>
        ))}
      </div>

      <div
        className={`gal-palco${lupa ? " com-lupa" : ""}`}
        onPointerMove={(e) => { if (e.pointerType === "mouse" && !calmo) setLupa(ponto(e)); }}
        onPointerLeave={() => setLupa(null)}
        onPointerDown={(e) => { toque.current = e.clientX; }}
        onPointerUp={(e) => {
          const dx = toque.current === null ? 0 : e.clientX - toque.current;
          toque.current = null;
          if (e.pointerType !== "mouse" && Math.abs(dx) > 40) vai(i + (dx < 0 ? 1 : -1));
        }}
        style={lupa ? ({ "--zx": `${lupa.x}%`, "--zy": `${lupa.y}%` } as CSSProperties) : undefined}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={i} className="gal-atual" initial={calmo ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
            <Vista f={fotos[i]} sizes="(max-width: 860px) 100vw, 900px" prioridade={i === 0} />
          </motion.div>
        </AnimatePresence>
        <button type="button" className="gal-escudo" aria-label={`Abrir foto ${i + 1} de ${n} em tela cheia`} onClick={() => setAberta(true)} />
        <span className="gal-conta mono" aria-hidden="true">{i + 1}/{n}</span>
        <span className="gal-dica" aria-hidden="true">Clique para ampliar</span>
      </div>

      {montado ? createPortal(<AnimatePresence>
        {aberta ? (
          <motion.div className="gal-tela" role="dialog" aria-modal="true" aria-label={`Fotos de ${nome}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onContextMenu={bloqueia} onDragStart={bloqueia}>
            <button ref={fechar} type="button" className="gal-fechar" onClick={() => { setAberta(false); setPerto(null); }} aria-label="Fechar">×</button>
            <button type="button" className="gal-seta esq" onClick={() => { setPerto(null); vai(i - 1); }} aria-label="Foto anterior">‹</button>
            <div
              className={`gal-grande${perto ? " perto" : ""}`}
              onClick={(e) => setPerto(perto ? null : ponto(e as unknown as PE<HTMLElement>))}
              onPointerMove={(e) => { if (perto) setPerto(ponto(e)); }}
              style={perto ? ({ "--zx": `${perto.x}%`, "--zy": `${perto.y}%` } as CSSProperties) : undefined}
            >
              <Vista f={fotos[i]} sizes="(max-width: 860px) 200vw, 1200px" />
              <span className="gal-pelicula" aria-hidden="true" />
            </div>
            <button type="button" className="gal-seta dir" onClick={() => { setPerto(null); vai(i + 1); }} aria-label="Próxima foto">›</button>
            <p className="gal-legenda">{fotos[i].legenda} · {i + 1}/{n} · {perto ? "toque de novo para afastar" : "toque na foto para aproximar"}</p>
          </motion.div>
        ) : null}
      </AnimatePresence>, document.body) : null}
    </div>
  );
}
