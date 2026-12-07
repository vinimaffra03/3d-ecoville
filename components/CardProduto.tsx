"use client";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { FRETE_GRATIS, PARCELAS } from "@/data/contato";
import type { Peca } from "@/data/pecas";
import { Caminhao } from "./Icones";

const reais = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function lerFavs(): string[] {
  try { return JSON.parse(localStorage.getItem("eco-favoritos") ?? "[]"); } catch { return []; }
}

/**
 * Cartão no formato do Mercado Livre, na paleta da marca: foto, favorito, nome em 2 linhas, preço, parcelas e "Frete grátis".
 * Sem estrelas, "vendidos", preço riscado, "% OFF" ou "chega amanhã": não temos esses dados.
 * Preço e parcelas só aparecem quando estão em data/pecas.ts e data/contato.ts.
 */
export function CardProduto({ p }: { p: Peca }) {
  const calmo = useReducedMotion();
  const [fav, setFav] = useState(false);
  const [acesa, setAcesa] = useState(false);
  useEffect(() => { setFav(lerFavs().includes(p.id)); }, [p.id]);
  const alterna = () => {
    const novo = !fav;
    setFav(novo);
    try {
      const l = lerFavs().filter((x) => x !== p.id);
      localStorage.setItem("eco-favoritos", JSON.stringify(novo ? [...l, p.id] : l));
    } catch { /* sem armazenamento: o coração vale só nesta visita */ }
  };

  // inclinação leve seguindo o mouse (ideia do TiltedCard do React Bits)
  const mx = useMotionValue(0.5), my = useMotionValue(0.5);
  const rY = useSpring(useTransform(mx, [0, 1], [-7, 7]), { stiffness: 200, damping: 18 });
  const rX = useSpring(useTransform(my, [0, 1], [6, -6]), { stiffness: 200, damping: 18 });

  const parcela = p.preco && PARCELAS.max > 1 ? p.preco / PARCELAS.max : null;
  const linhaParcela = PARCELAS.max > 1
    ? `em até ${PARCELAS.max}x${parcela ? ` de R$ ${reais(parcela)}` : ""}${PARCELAS.semJuros ? " sem juros" : " no cartão"}`
    : null;
  const inteiro = p.preco ? Math.floor(p.preco) : 0;
  const centavos = p.preco ? Math.round((p.preco - inteiro) * 100) : 0;

  return (
    <div className={`card-wrap${acesa ? " acesa" : ""}`}>
    {/* a "saia": a primeira linha que a impressora faz em volta da peça antes de começar */}
    <svg className="saia" aria-hidden="true">
      <motion.rect x="0" y="0" width="100%" height="100%" rx="16" initial={false} animate={{ pathLength: acesa || calmo ? 1 : 0, opacity: acesa ? 1 : 0 }} transition={{ duration: calmo ? 0 : 0.55, ease: "easeInOut" }} />
    </svg>
    <motion.article
      className="card"
      onHoverStart={() => setAcesa(true)}
      onHoverEnd={() => setAcesa(false)}
      onTapStart={() => setAcesa(true)}
      style={calmo ? undefined : { rotateX: rX, rotateY: rY, transformPerspective: 900 }}
      onPointerMove={(e) => { if (e.pointerType !== "mouse") return; const r = e.currentTarget.getBoundingClientRect(); mx.set((e.clientX - r.left) / r.width); my.set((e.clientY - r.top) / r.height); }}
      onPointerLeave={() => { mx.set(0.5); my.set(0.5); }}
      whileHover={calmo ? undefined : { y: -6 }}
    >
      <div className="foto-card">
        <Image src={p.foto} alt={`${p.nome}, peça impressa em 3D`} width={p.w} height={p.h} sizes="(max-width: 860px) 45vw, 300px" draggable={false} />
      </div>
      <motion.button type="button" className="favorito" aria-pressed={fav} aria-label={fav ? `Tirar ${p.curto} dos favoritos` : `Guardar ${p.curto} nos favoritos`} onClick={alterna} whileTap={calmo ? undefined : { scale: 0.8 }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><motion.path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill={fav ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" animate={fav && !calmo ? { scale: [1, 1.3, 1] } : { scale: 1 }} style={{ originX: "50%", originY: "50%" }} /></svg>
      </motion.button>
      <div className="corpo">
        <h3 className="t"><Link className="estica" href={`/produtos/${p.id}`}>{p.nome}</Link></h3>
        <span className="marca">Por 3D Ecoville</span>
        {p.preco ? (
          <span className="preco">R$ {inteiro.toLocaleString("pt-BR")}{centavos ? <small>{String(centavos).padStart(2, "0")}</small> : null}</span>
        ) : (
          <span className="consulta"><small>Preço</small>Sob consulta</span>
        )}
        {linhaParcela ? <span className={`parcela${PARCELAS.semJuros ? " sem-juros" : ""}`}>{linhaParcela}</span> : null}
        {FRETE_GRATIS ? <span className="selo"><Caminhao />Frete grátis</span> : null}
        <span className="acao">Ver detalhes e comprar →</span>
      </div>
    </motion.article>
    </div>
  );
}
