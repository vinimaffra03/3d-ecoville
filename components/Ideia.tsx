"use client";
import { motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { useSite } from "@/components/ProvedorSite";
import { peca } from "@/data/pecas";
import { Carretel } from "./Carretel";
import { useHidratado } from "./useHidratado";

/** Texto em círculo girando em volta da foto (ideia do CircularText do React Bits, em SVG puro). */
function CirculoTexto({ texto, r, rot }: { texto: string; r: number; rot: number }) {
  const m = r + 22;
  const id = `c-${texto.length}-${r}`;
  const repete = Math.max(1, Math.round((2 * Math.PI * r) / (texto.length * 9.6)));
  return (
    <svg className="circulo-txt" viewBox={`0 0 ${m * 2} ${m * 2}`} aria-hidden="true" style={{ inset: `${(-22 / (2 * r)) * 100}%`, transform: `rotate(${rot}deg)` }}>
      <defs><path id={id} d={`M ${m - r} ${m} a ${r} ${r} 0 1 1 ${r * 2} 0 a ${r} ${r} 0 1 1 ${-r * 2} 0`} /></defs>
      <text><textPath href={`#${id}`} textLength={2 * Math.PI * r - 4} lengthAdjust="spacing">{texto.repeat(repete)}</textPath></text>
    </svg>
  );
}

const FOTOS: { cls: string; txt: string; r: number; rot: number; conteudo: ReactNode }[] = [
  { cls: "r1", txt: "LUMINÁRIA TURBO · ", r: 115, rot: -40, conteudo: <div className="redonda"><Image src="/img/fotos/turbo.jpg" alt="Luminária em forma de turbina" fill sizes="280px" /></div> },
  { cls: "r2", txt: "PEÇA DE CARRO, DO JEITO DO CLIENTE · ", r: 140, rot: -60, conteudo: <div className="redonda"><Image src="/img/fotos/farol.jpg" alt="Peça de farol de carro impressa" fill sizes="280px" style={{ objectPosition: "75% 50%" }} /></div> },
  { cls: "r3", txt: "TAMPA COM O LOGO DA EQUIPE · ", r: 125, rot: -50, conteudo: <Carretel peca={peca("tampa")} tam="250px" /> },
  { cls: "r4", txt: "ESPIRAL, A DA SESSÃO ASMR · ", r: 110, rot: -30, conteudo: <div className="redonda"><Image src="/img/fotos/espiral-mao.jpg" alt="Espiral impressa na mão" fill sizes="240px" /></div> },
];

export function Ideia() {
  const calmo = useReducedMotion();
  const { zap: linkZap } = useSite();
  const hidratado = useHidratado();
  const [brinca, setBrinca] = useState(false);
  useEffect(() => { setBrinca(!calmo && matchMedia("(pointer: fine)").matches); }, [calmo]);
  return (
    <section className="ideia" id="ideia">
      <div className="dentro">
        <h2 className="tit">Manda a ideia. A gente imprime.</h2>
        <p className="sub">Peça de carro que não fabricam mais, luminária, brinde de empresa. Manda foto, desenho ou medida.</p>
        <a className="botao claro chama" href={linkZap("Oi! Tenho uma ideia de peça pra imprimir.")} target="_blank" rel="noopener">Mandar a ideia</a>
        <div className="rodas">
        {FOTOS.map((f, k) => (
          <motion.div
            key={f.cls}
            className={`r ${f.cls}`}
            drag={brinca}
            dragSnapToOrigin
            dragElastic={0.6}
            whileHover={brinca ? { scale: 1.04 } : undefined}
            whileDrag={{ scale: 1.08, zIndex: 5, cursor: "grabbing" }}
            initial={calmo || !hidratado ? false : { opacity: 0, scale: 0.6, rotate: k % 2 ? 12 : -12 }}
            whileInView={{ opacity: 1, scale: 1, rotate: 0 }}
            viewport={{ once: true, margin: "-10% 0px" }}
            transition={{ type: "spring", stiffness: 120, damping: 14, delay: k * 0.12 }}
            style={{ cursor: brinca ? "grab" : undefined } as CSSProperties}
          >
            {f.conteudo}
            <CirculoTexto texto={f.txt} r={f.r} rot={f.rot} />
          </motion.div>
        ))}
        </div>
        {brinca ? <p className="brinca mono">Pode arrastar as peças</p> : null}
      </div>
    </section>
  );
}
