"use client";
import { useMemo, useState } from "react";
import { NOMES_ORIGEM } from "@/lib/nomes";

export type ClienteOpcao = { id: number; nome: string; telefone: string | null; email: string | null };

/** Cliente do pedido: busca na lista (nome, telefone ou e-mail) ou cadastra um novo ali mesmo. */
export function EscolherCliente({ clientes, inicial }: { clientes: ClienteOpcao[]; inicial?: number | null }) {
  const [id, setId] = useState(inicial ? String(inicial) : "");
  const [busca, setBusca] = useState("");
  const novo = id === "novo";
  const lista = useMemo(() => {
    const t = busca.trim().toLowerCase();
    const d = t.replace(/\D/g, "");
    if (!t) return clientes.slice(0, 200);
    return clientes.filter((c) => c.nome.toLowerCase().includes(t) || (c.email ?? "").toLowerCase().includes(t) || (d.length >= 3 && (c.telefone ?? "").replace(/\D/g, "").includes(d))).slice(0, 200);
  }, [busca, clientes]);
  return (
    <div className="pn-form" style={{ gap: 12 }}>
      <input type="hidden" name="clienteId" value={novo ? "" : id} />
      {!novo ? (
        <div className="pn-campos">
          <label>Buscar cliente<input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome, telefone ou e-mail" /></label>
          <label>Cliente
            <select value={id} onChange={(e) => setId(e.target.value)} required>
              <option value="">Escolha…</option>
              <option value="novo">+ Cliente novo</option>
              {lista.map((c) => <option key={c.id} value={c.id}>{c.nome}{c.telefone ? ` · ${c.telefone}` : c.email ? ` · ${c.email}` : ""}</option>)}
            </select>
          </label>
        </div>
      ) : (
        <div className="pn-campos tres">
          <label>Nome do cliente<input name="novoNome" required maxLength={120} autoFocus /></label>
          <label>WhatsApp<input name="novoTelefone" inputMode="tel" placeholder="(41) 99999-0000" maxLength={30} /></label>
          <label>E-mail<small>opcional</small><input name="novoEmail" type="email" maxLength={160} /></label>
          <p className="pn-dica largo">Se o cliente criar conta no site com este e-mail, a conta liga sozinha a esta ficha. <button type="button" className="pn-texto-botao" onClick={() => setId("")}>Escolher da lista</button></p>
        </div>
      )}
    </div>
  );
}

export function OpcoesOrigem({ valor = "whatsapp" }: { valor?: string }) {
  return (
    <select name="origem" defaultValue={valor}>
      {Object.entries(NOMES_ORIGEM).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
    </select>
  );
}
