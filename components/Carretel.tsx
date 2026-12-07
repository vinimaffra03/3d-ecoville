import Image from "next/image";
import type { Peca } from "@/data/pecas";
import { ImprimeCamadas } from "./ImprimeCamadas";

/** A peça recortada saindo do carretel de filamento. */
export function Carretel({ peca, claro = false, imprimir = true, prioridade = false, tam = "(max-width: 860px) 60vw, 400px", sempre = false }: { peca: Peca; claro?: boolean; imprimir?: boolean; prioridade?: boolean; tam?: string; sempre?: boolean }) {
  const forma = peca.w / peca.h > 1.6 ? "larga" : peca.w / peca.h > 0.5 ? "media" : "";
  const img = <Image src={peca.foto} alt={peca.nome} width={peca.w} height={peca.h} sizes={tam} priority={prioridade} draggable={false} />;
  return (
    <div className={`disco${claro ? " claro" : ""}`}>
      <div className="aro" aria-hidden="true" />
      <div className={`sai ${forma}`}>{imprimir ? <ImprimeCamadas sempre={sempre}>{img}</ImprimeCamadas> : img}</div>
    </div>
  );
}
