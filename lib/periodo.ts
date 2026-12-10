// Períodos dos relatórios e do financeiro (puro). Datas "AAAA-MM-DD" no fuso de Brasília, fim inclusivo.

export type Periodo = { chave: string; de: string; ate: string; inicio: Date; fim: Date; nome: string; dias: number };

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const dia = (s: string) => new Date(`${s}T00:00:00Z`);
const txt = (d: Date) => d.toISOString().slice(0, 10);
const soma = (s: string, n: number) => { const d = dia(s); d.setUTCDate(d.getUTCDate() + n); return txt(d); };
const ultimoDia = (a: number, m: number) => txt(new Date(Date.UTC(a, m, 0))); // m = 1..12
const valida = (s: string | undefined) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(dia(s).getTime()) && txt(dia(s)) === s ? s : null);
const br = (s: string) => s.split("-").reverse().join("/");

function montar(chave: string, de: string, ate: string, nome: string): Periodo {
  const dias = Math.round((dia(ate).getTime() - dia(de).getTime()) / 86_400_000) + 1;
  return { chave, de, ate, nome, dias, inicio: new Date(`${de}T00:00:00-03:00`), fim: new Date(`${soma(ate, 1)}T00:00:00-03:00`) };
}

/** Mês inteiro ("2026-12"); inválido → o mês de hoje. */
export function periodoDoMes(mes: string | undefined, hoje: string): Periodo {
  const m = /^(\d{4})-(\d{2})$/.exec(mes ?? "");
  const [a, n] = m && Number(m[2]) >= 1 && Number(m[2]) <= 12 ? [Number(m[1]), Number(m[2])] : hoje.split("-").slice(0, 2).map(Number);
  const de = `${a}-${String(n).padStart(2, "0")}-01`;
  return montar(`m:${de.slice(0, 7)}`, de, ultimoDia(a, n), `${MESES[n - 1]} de ${a}`);
}

/** Mês vizinho de "AAAA-MM" (−1 = anterior). */
export function mesVizinho(mes: string, deslocar: number) {
  const [a, n] = mes.split("-").map(Number);
  const d = new Date(Date.UTC(a, n - 1 + deslocar, 1));
  return d.toISOString().slice(0, 7);
}

/** Período pelos parâmetros: 7d, 30d, mes, mes-anterior, ano ou datas (de/ate). Padrão: 30 dias. */
export function periodo(q: { p?: string; de?: string; ate?: string }, hoje: string): Periodo {
  const [a, n] = hoje.split("-").map(Number);
  switch (q.p) {
    case "7d": return montar("7d", soma(hoje, -6), hoje, "últimos 7 dias");
    case "mes": return montar("mes", `${hoje.slice(0, 7)}-01`, hoje, `${MESES[n - 1]} até hoje`);
    case "mes-anterior": { const p = periodoDoMes(mesVizinho(hoje.slice(0, 7), -1), hoje); return { ...p, chave: "mes-anterior" }; }
    case "ano": return montar("ano", `${a}-01-01`, hoje, `${a} até hoje`);
    case "datas": {
      let de = valida(q.de), ate = valida(q.ate);
      if (de && ate) {
        if (de > ate) [de, ate] = [ate, de];
        if (dia(ate).getTime() - dia(de).getTime() > 3 * 366 * 86_400_000) de = soma(ate, -3 * 366);
        return montar("datas", de, ate, `${br(de)} a ${br(ate)}`);
      }
      return montar("30d", soma(hoje, -29), hoje, "últimos 30 dias");
    }
    default: return montar("30d", soma(hoje, -29), hoje, "últimos 30 dias");
  }
}

/** Dias do período (para o gráfico por dia) ou semanas, quando passa de 62 dias. */
export function fatias(p: Periodo): { chave: string; rotulo: string; de: string; ate: string }[] {
  const out: { chave: string; rotulo: string; de: string; ate: string }[] = [];
  const passo = p.dias > 62 ? 7 : 1;
  for (let d = p.de; d <= p.ate; d = soma(d, passo)) {
    const fim = passo === 1 ? d : (soma(d, 6) > p.ate ? p.ate : soma(d, 6));
    out.push({ chave: d, rotulo: br(d).slice(0, 5), de: d, ate: fim });
  }
  return out;
}
