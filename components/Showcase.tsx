"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import { useState } from "react";
import type { Peca } from "@/data/pecas";
import { Carretel } from "./Carretel";
import { Icone } from "./Icones";

/**
 * "Peças da bancada" no formato do Gallery Showcase em slide (Motion+), com código nosso:
 * palco grande com a peça no cartão de duas cores e miniaturas ao lado. A troca desliza na direção escolhida
 * (spring) e a peça nova aparece imprimindo, camada por camada. Arrastar no palco, setas e teclado também trocam.
 */
const icones = (p: Peca) => p.fatos.map((_, i) => ["lata", "cores", "camadas", "regua", "logo", "alca"][(i + p.id.length) % 6]);

export function Showcase({ pecas }: { pecas: Peca[] }) {
  const calmo = useReducedMotion();
  const [[i, dir], setI] = useState<[number, number]>([0, 1]);
  const vai = (n: number, d?: number) => setI(([atual]) => [((n % pecas.length) + pecas.length) % pecas.length, d ?? (n > atual ? 1 : -1)]);
  const p = pecas[i];
  const variantes = {
    entra: (d: number) => ({ x: calmo ? 0 : `${d * 60}%`, opacity: 0 }),
    centro: { x: "0%", opacity: 1 },
    sai: (d: number) => ({ x: calmo ? 0 : `${d * -40}%`, opacity: 0 }),
  };
  return (
    <div className="bancada" onKeyDown={(e) => { if (e.key === "ArrowRight") vai(i + 1, 1); if (e.key === "ArrowLeft") vai(i - 1, -1); }}>
      <motion.div
        className="palco-show"
        tabIndex={0}
        role="group"
        aria-roledescription="vitrine"
        aria-label={`${p.curto}: ${i + 1} de ${pecas.length}. Arraste ou use as setas.`}
        drag={calmo ? false : "x"}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.25}
        onDragEnd={(_, info) => { if (info.offset.x < -70 || info.velocity.x < -400) vai(i + 1, 1); else if (info.offset.x > 70 || info.velocity.x > 400) vai(i - 1, -1); }}
        style={{ background: `linear-gradient(180deg, ${p.cores[0]} 0 58%, ${p.cores[1]} 58% 100%)`, transition: "background .45s ease" }}
      >
        <AnimatePresence initial={false} custom={dir} mode="popLayout">
          <motion.div key={p.id} className={`slide${p.claro ? " claro" : ""}`} custom={dir} variants={variantes} initial="entra" animate="centro" exit="sai" transition={{ type: "spring", stiffness: 220, damping: 28 }}>
            <ul className="attrs">
              {p.fatos.map((f, k) => <li key={f}><Icone nome={icones(p)[k]} />{f}</li>)}
            </ul>
            <Carretel peca={p} claro={p.claro} sempre tam="(max-width: 860px) 230px, 380px" />
            <div className="rodape">
              <div><span className="pilula">{p.fatos[0]}</span><div className="nome" style={{ marginTop: 10 }}>{p.curto}</div></div>
              <p className="desc">{p.desc}</p>
            </div>
          </motion.div>
        </AnimatePresence>
      </motion.div>
      <div>
        <div className="miniaturas" role="tablist" aria-label="Escolha a peça">
          {pecas.map((pc, k) => (
            <button key={pc.id} className="mini" role="tab" aria-selected={k === i} type="button" onClick={() => vai(k)}>
              {k === i ? <motion.span layoutId="mini-sel" className="fundo-sel" transition={{ type: "spring", stiffness: 380, damping: 32 }} /> : null}
              <span className="bolinha" style={{ background: `linear-gradient(180deg, ${pc.cores[0]} 0 58%, ${pc.cores[1]} 58%)` }}>
                <Image src={pc.foto} alt="" width={pc.w} height={pc.h} sizes="80px" />
              </span>
              <span><b>{pc.curto}</b><small>{pc.fatos[0]}</small></span>
            </button>
          ))}
        </div>
        <div className="show-setas">
          <button className="seta" type="button" aria-label="Peça anterior" onClick={() => vai(i - 1, -1)}>←</button>
          <button className="seta" type="button" aria-label="Próxima peça" onClick={() => vai(i + 1, 1)}>→</button>
        </div>
      </div>
    </div>
  );
}
