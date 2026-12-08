"use client";
import { useState } from "react";
import { atualizarPedido } from "@/app/acoes";
import { STATUS, type ItemPedido, type Status } from "@/db/schema";
import { NOME_STATUS, dataCurta } from "@/lib/pedidos";

type Props = {
  pedido: { codigo: string; itens: ItemPedido[]; status: Status; valorCentavos: number | null; criadoEm: string };
  cliente: { nome: string; email: string; telefone: string | null; cidade: string | null };
  logos: { id: number; nome: string }[];
};

const zapDe = (tel: string) => {
  const n = tel.replace(/\D/g, "");
  return n.length >= 10 ? `https://wa.me/${n.startsWith("55") ? n : "55" + n}` : null;
};

export function LinhaPedido({ pedido: p, cliente: c, logos }: Props) {
  const [status, setStatus] = useState<Status>(p.status);
  const [valor, setValor] = useState(p.valorCentavos != null ? (p.valorCentavos / 100).toFixed(2).replace(".", ",") : "");
  const [msg, setMsg] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const zap = c.telefone ? zapDe(c.telefone) : null;
  const salva = async () => {
    setSalvando(true);
    const r = await atualizarPedido(p.codigo, status, valor).catch(() => ({ ok: false, msg: "Sem conexão." }));
    setMsg(r.msg);
    setSalvando(false);
  };
  return (
    <li className="pedido">
      <div className="pedido-topo">
        <span className="mono pedido-cod">{p.codigo}</span>
        <span className={`status st-${status}`}>{NOME_STATUS[status]}</span>
      </div>
      {p.itens.map((i) => (
        <p key={i.peca + (i.cor ?? "")} className="pedido-item"><b>{i.titulo}</b><span>{[i.cor ? `Cor: ${i.cor}` : null, `${i.qtd} un.`].filter(Boolean).join(" · ")}</span></p>
      ))}
      <p className="pedido-cliente">
        {c.nome} · <a href={`mailto:${c.email}`}>{c.email}</a>
        {c.telefone ? <> · {zap ? <a href={zap} target="_blank" rel="noopener">{c.telefone}</a> : c.telefone}</> : null}
        {c.cidade ? <> · {c.cidade}</> : null}
      </p>
      {logos.length ? <p className="pedido-cliente">Logos: {logos.map((l, k) => <span key={l.id}>{k ? ", " : ""}<a href={`/api/logo/${l.id}`} target="_blank" rel="noopener">{l.nome}</a></span>)}</p> : null}
      <div className="painel-campos">
        <label className="campo"><span>Status</span>
          <select value={status} onChange={(e) => setStatus(e.target.value as Status)}>{STATUS.map((s) => <option key={s} value={s}>{NOME_STATUS[s]}</option>)}</select>
        </label>
        <label className="campo"><span>Valor (R$)</span><input value={valor} onChange={(e) => setValor(e.target.value)} inputMode="decimal" placeholder="0,00" /></label>
        <button type="button" className="botao" onClick={salva} disabled={salvando}>{salvando ? "Salvando…" : "Salvar"}</button>
      </div>
      <div className="pedido-rodape">
        <span>Feito em {dataCurta(p.criadoEm)}</span>
        {msg ? <span role="status">{msg}</span> : null}
        {zap ? <a href={`${zap}?text=${encodeURIComponent(`Oi, ${c.nome.split(" ")[0]}! Sobre o seu pedido ${p.codigo} na 3D Ecoville: `)}`} target="_blank" rel="noopener">Chamar o cliente</a> : null}
      </div>
    </li>
  );
}
