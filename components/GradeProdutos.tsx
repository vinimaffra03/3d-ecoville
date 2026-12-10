"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import type { Ocasiao, Peca } from "@/data/pecas";
import { useSite } from "@/components/ProvedorSite";
import { CardProduto } from "./CardProduto";

/** Grade de produtos com filtro por ocasião; os cartões se reorganizam com animação (layout). */
export function GradeProdutos({ pecas, filtros = true }: { pecas: Peca[]; filtros?: boolean }) {
  const calmo = useReducedMotion();
  const { categorias: OCASIOES } = useSite();
  const [oc, setOc] = useState<Ocasiao | "todas">("todas");
  // /produtos?f=carro já abre filtrado (os links do fio de palavras da home).
  useEffect(() => {
    if (!filtros) return;
    const f = new URLSearchParams(location.search).get("f");
    if (f && OCASIOES.some((o) => o.id === f)) setOc(f as Ocasiao);
  }, [filtros]);
  const lista = oc === "todas" ? pecas : pecas.filter((p) => p.ocasioes.includes(oc));
  const ops = [{ id: "todas" as const, nome: "Todas" }, ...OCASIOES.filter((o) => pecas.some((p) => p.ocasioes.includes(o.id)))];
  return (
    <>
      {filtros ? (
        <div className="ops filtros" role="group" aria-label="Filtrar por ocasião">
          {ops.map((o) => (
            <button key={o.id} type="button" className="chip" aria-pressed={oc === o.id} onClick={() => setOc(o.id)}>
              {oc === o.id ? <motion.span layoutId="chip-filtro" className="chip-fundo" transition={{ type: "spring", stiffness: 400, damping: 32 }} /> : null}
              <span>{o.nome}</span>
            </button>
          ))}
          <span className="conta mono" aria-live="polite">{lista.length} {lista.length === 1 ? "peça" : "peças"}</span>
        </div>
      ) : null}
      <motion.div className="grade-prod" layout={!calmo}>
        <AnimatePresence mode="popLayout" initial={false}>
          {lista.map((p, i) => (
            <motion.div
              key={p.id}
              layout={!calmo}
              initial={calmo ? false : { opacity: 0, y: 30, scale: 0.96 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true, margin: "-5% 0px" }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 200, damping: 24, delay: calmo ? 0 : (i % 4) * 0.07 }}
            >
              <CardProduto p={p} />
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>
    </>
  );
}
