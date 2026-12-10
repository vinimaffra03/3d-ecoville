"use client";
import { useState } from "react";

export type Coluna = { chave: string; rotulo: string; valor: number; detalhe: string; dica: string };

const L = 640, A = 220, M = { t: 14, r: 8, b: 26, l: 56 };

/** Passo "redondo" para o eixo (1, 2 ou 5 × 10^n). */
function passo(max: number, linhas = 4) {
  if (max <= 0) return 1;
  const bruto = max / linhas;
  const p = 10 ** Math.floor(Math.log10(bruto));
  return [1, 2, 5, 10].map((k) => k * p).find((s) => s >= bruto) ?? 10 * p;
}

/** Colunas de uma série só (ex.: recebido por dia). Valor em centavos; eixo em reais. Dica no mouse e no foco. */
export function GraficoColunas({ colunas, titulo, formatoEixo = (v: number) => `R$ ${Math.round(v / 100).toLocaleString("pt-BR")}` }: {
  colunas: Coluna[]; titulo: string; formatoEixo?: (v: number) => string;
}) {
  const [ativa, setAtiva] = useState<number | null>(null);
  const max = Math.max(0, ...colunas.map((c) => c.valor));
  const s = passo(max);
  const topo = Math.max(s, Math.ceil(max / s) * s);
  const w = L - M.l - M.r, h = A - M.t - M.b;
  const faixa = w / Math.max(1, colunas.length);
  const larg = Math.max(2, Math.min(24, faixa - 2));
  const y = (v: number) => M.t + h - (v / topo) * h;
  const ticks = Array.from({ length: Math.round(topo / s) + 1 }, (_, i) => i * s);
  const cada = Math.ceil(colunas.length / 8); // no máximo ~8 rótulos no eixo de baixo
  const c = ativa != null ? colunas[ativa] : null;
  const xDica = ativa != null ? ((M.l + faixa * ativa + faixa / 2) / L) * 100 : 0;

  return (
    <div className="pn-grafico">
      <svg className="pn-barras" viewBox={`0 0 ${L} ${A}`} role="img" aria-label={titulo} onMouseLeave={() => setAtiva(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line className="eixo" x1={M.l} x2={L - M.r} y1={y(t)} y2={y(t)} />
            <text x={M.l - 8} y={y(t)} textAnchor="end" dominantBaseline="middle">{formatoEixo(t)}</text>
          </g>
        ))}
        {colunas.map((col, i) => {
          const x = M.l + faixa * i + (faixa - larg) / 2;
          const alto = col.valor > 0 ? Math.max(2, M.t + h - y(col.valor)) : 0;
          const r = Math.min(4, larg / 2, alto);
          const topoY = M.t + h - alto;
          const d = alto ? `M${x},${M.t + h} V${topoY + r} Q${x},${topoY} ${x + r},${topoY} H${x + larg - r} Q${x + larg},${topoY} ${x + larg},${topoY + r} V${M.t + h} Z` : "";
          return (
            <g key={col.chave}>
              {d ? <path className={ativa === i ? "barra ativa" : "barra"} d={d} /> : null}
              {i % cada === 0 ? <text x={M.l + faixa * i + faixa / 2} y={A - 8} textAnchor="middle">{col.rotulo}</text> : null}
              <rect
                className="alvo" x={M.l + faixa * i} y={M.t} width={faixa} height={h} tabIndex={0}
                aria-label={`${col.dica}: ${col.detalhe}`}
                onMouseEnter={() => setAtiva(i)} onFocus={() => setAtiva(i)} onBlur={() => setAtiva(null)}
              />
            </g>
          );
        })}
      </svg>
      {c ? (
        <div className="pn-dica-grafico" style={{ left: `clamp(70px, ${xDica}%, calc(100% - 70px))` }} role="status">
          <b>{c.detalhe}</b>
          <span>{c.dica}</span>
        </div>
      ) : null}
    </div>
  );
}
