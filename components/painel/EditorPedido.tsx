"use client";
import { useMemo, useState } from "react";
import { campoReais, centavosDeTexto, reais } from "@/lib/dinheiro";
import type { ItemPedido } from "@/db/schema";

export type ProdutoCatalogo = {
  id: string;
  nome: string;
  precoCentavos: number | null;
  loteCentavos: number | null;
  loteMin: number | null;
  pesoGramas?: number | null;
  cores: string[];
  /** saldo das peças prontas por cor ("" = sem cor) */
  saldo: Record<string, number>;
};

type Linha = { chave: number; peca: string; titulo: string; cor: string; qtd: string; preco: string; estoque: boolean };

let seq = 0;
const linhaDe = (i?: ItemPedido): Linha => ({
  chave: ++seq,
  peca: i?.peca ?? "",
  titulo: i?.titulo ?? "",
  cor: i?.cor ?? "",
  qtd: String(i?.qtd ?? 1),
  preco: campoReais(i?.precoCentavos ?? null),
  estoque: Boolean(i?.estoque),
});

/**
 * Itens e valores do pedido: escolhe do catálogo (preenche nome e preço, com preço de lote)
 * ou escreve um item sob medida. Manda tudo num campo "itens" (JSON) junto com desconto, frete e cupom.
 */
export function EditorPedido({ catalogo, itens, descontoCentavos = 0, freteCentavos = 0, cupom = "", descontoCupom = 0 }: {
  catalogo: ProdutoCatalogo[];
  itens?: ItemPedido[];
  descontoCentavos?: number;
  freteCentavos?: number;
  cupom?: string | null;
  /** parte do desconto que veio do cupom (para mostrar o desconto manual separado) */
  descontoCupom?: number;
}) {
  const [linhas, setLinhas] = useState<Linha[]>(() => (itens?.length ? itens.map(linhaDe) : [linhaDe()]));
  const [desconto, setDesconto] = useState(campoReais(Math.max(0, descontoCentavos - descontoCupom) || null));
  const [frete, setFrete] = useState(campoReais(freteCentavos || null));
  const porId = useMemo(() => new Map(catalogo.map((p) => [p.id, p])), [catalogo]);

  const muda = (chave: number, campo: Partial<Linha>) => setLinhas((ls) => ls.map((l) => (l.chave === chave ? ajusta({ ...l, ...campo }, campo) : l)));

  /** Ao trocar produto, cor ou quantidade, sugere preço (com lote) e "sai do estoque". */
  function ajusta(l: Linha, campo: Partial<Linha>): Linha {
    const p = porId.get(l.peca);
    if (!p) return l;
    if ("peca" in campo) {
      l.titulo = p.nome;
      l.cor = p.cores.length === 1 ? p.cores[0] : "";
    }
    if ("peca" in campo || "qtd" in campo) {
      const q = Number(l.qtd) || 1;
      const unit = p.precoCentavos == null ? null : p.loteCentavos != null && p.loteMin && q >= p.loteMin ? Math.min(p.loteCentavos, p.precoCentavos) : p.precoCentavos;
      if (unit != null) l.preco = campoReais(unit);
    }
    if ("peca" in campo || "cor" in campo || "qtd" in campo) {
      const saldo = p.saldo[l.cor.trim().toLowerCase()] ?? 0;
      l.estoque = saldo >= (Number(l.qtd) || 1);
    }
    return l;
  }

  const lidos = linhas.map((l) => {
    const c = centavosDeTexto(l.preco);
    return {
      peca: l.peca || "sob-medida",
      titulo: l.titulo.trim(),
      cor: l.cor.trim() || undefined,
      qtd: Math.max(1, Math.round(Number(l.qtd) || 1)),
      precoCentavos: c == null || Number.isNaN(c) ? null : c,
      estoque: l.estoque,
    };
  });
  const semPreco = lidos.some((i) => i.precoCentavos == null);
  const sub = lidos.reduce((s, i) => s + (i.precoCentavos ?? 0) * i.qtd, 0);
  const d = centavosDeTexto(desconto);
  const fr = centavosDeTexto(frete);
  const dManual = d == null || Number.isNaN(d) ? 0 : d;
  const tot = Math.max(0, sub - Math.min(dManual + descontoCupom, sub) + (fr == null || Number.isNaN(fr) ? 0 : fr));

  return (
    <div className="pn-form" style={{ gap: 12 }}>
      <input type="hidden" name="itens" value={JSON.stringify(lidos)} />
      <datalist id="cores-todas">{[...new Set(catalogo.flatMap((p) => p.cores))].map((c) => <option key={c} value={c} />)}</datalist>
      <div className="pn-itens">
        {linhas.map((l, n) => {
          const p = porId.get(l.peca);
          const saldo = p ? p.saldo[l.cor.trim().toLowerCase()] : undefined;
          return (
            <fieldset key={l.chave} className="pn-item-caixa">
              <legend>Item {n + 1}</legend>
              <div className="pn-item">
                <label>Produto
                  <select value={l.peca} onChange={(e) => muda(l.chave, { peca: e.target.value })}>
                    <option value="">Sob medida (escrever)</option>
                    {catalogo.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                  </select>
                </label>
                <label>Cor
                  <input value={l.cor} list={p?.cores.length ? `cores-${l.chave}` : "cores-todas"} onChange={(e) => muda(l.chave, { cor: e.target.value })} placeholder="ex.: Verde" />
                  {p?.cores.length ? <datalist id={`cores-${l.chave}`}>{p.cores.map((c) => <option key={c} value={c} />)}</datalist> : null}
                </label>
                <label>Qtd.<input inputMode="numeric" value={l.qtd} onChange={(e) => muda(l.chave, { qtd: e.target.value.replace(/\D/g, "").slice(0, 5) })} /></label>
                <label>Preço un. (R$)<input inputMode="decimal" value={l.preco} onChange={(e) => muda(l.chave, { preco: e.target.value })} placeholder="a definir" /></label>
                <button type="button" className="pn-tirar" onClick={() => setLinhas((ls) => (ls.length > 1 ? ls.filter((x) => x.chave !== l.chave) : ls))} disabled={linhas.length === 1} aria-label={`Tirar o item ${n + 1}`}>Tirar</button>
              </div>
              <div className="pn-item-pe">
                <label className="largo">Descrição no pedido<input value={l.titulo} onChange={(e) => muda(l.chave, { titulo: e.target.value })} placeholder="ex.: Chaveiro com logo, 4 cm" maxLength={120} required /></label>
                <label className="marcar">
                  <input type="checkbox" checked={l.estoque} onChange={(e) => muda(l.chave, { estoque: e.target.checked })} disabled={!p} />
                  Sai do estoque ao entregar{p ? <small> ({saldo ?? 0} pronta{(saldo ?? 0) === 1 ? "" : "s"}{l.cor ? ` em ${l.cor}` : ""})</small> : <small> (só produto do catálogo)</small>}
                </label>
              </div>
            </fieldset>
          );
        })}
      </div>
      <div>
        <button type="button" className="pn-link-botao contorno" onClick={() => setLinhas((ls) => [...ls, linhaDe()])}>+ Item</button>
      </div>
      <div className="pn-campos tres">
        <label>Desconto (R$)<small>à parte do cupom</small><input name="desconto" inputMode="decimal" value={desconto} onChange={(e) => setDesconto(e.target.value)} placeholder="0,00" /></label>
        <label>Frete (R$)<input name="frete" inputMode="decimal" value={frete} onChange={(e) => setFrete(e.target.value)} placeholder="0,00" /></label>
        <label>Cupom<small>conferido ao salvar</small><input name="cupom" defaultValue={cupom ?? ""} placeholder="ex.: BEMVINDO10" style={{ textTransform: "uppercase" }} maxLength={40} /></label>
      </div>
      <div className="pn-total" aria-live="polite">
        <span className="cinza">Itens {semPreco ? "(com item sem preço)" : reais(sub)}</span>
        <b>{semPreco ? "Orçamento: falta preço" : reais(tot)}</b>
        {descontoCupom ? <span className="cinza">Cupom aplicado: −{reais(descontoCupom)} (recalculado ao salvar)</span> : null}
      </div>
    </div>
  );
}
