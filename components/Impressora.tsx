"use client";
import { useState } from "react";
import type { Peca } from "@/data/pecas";
import { Carretel } from "./Carretel";
import { CAMADAS } from "./ImprimeCamadas";

/** A peça da abertura imprimindo de verdade: pórtico subindo, cabeçote indo e voltando e o contador de camadas. */
export function Impressora({ peca }: { peca: Peca }) {
  const [n, setN] = useState(0);
  const pronto = n >= CAMADAS;
  return (
    <div className="impressora">
      <Carretel peca={peca} prioridade cabecote onCamada={setN} tam="(max-width: 860px) 70vw, 430px" />
      <p className={`camada mono${pronto ? " pronto" : ""}`} aria-hidden="true">
        {pronto ? <>pronto · {CAMADAS} camadas</> : <>camada {String(n).padStart(2, "0")}/{CAMADAS}</>}
      </p>
    </div>
  );
}
