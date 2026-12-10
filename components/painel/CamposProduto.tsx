import type { produto } from "@/db/schema";
import { campoReais } from "@/lib/dinheiro";

type Produto = typeof produto.$inferSelect;

/** Campos do produto (novo e editar). Listas: uma linha por item. */
export function CamposProduto({ p, categorias }: { p?: Produto; categorias: { id: string; nome: string }[] }) {
  return (
    <>
      <fieldset>
        <legend>Vitrine</legend>
        <div className="pn-campos">
          <label>Nome<input name="nome" defaultValue={p?.nome ?? ""} required maxLength={100} placeholder="ex.: Porta-medalhas sextavado" /></label>
          <label>Nome curto<small>no cartão da vitrine</small><input name="curto" defaultValue={p?.curto ?? ""} maxLength={40} placeholder="ex.: Porta-medalhas" /></label>
          <label className="largo">Chamada<small>a frase grande da página do produto</small><input name="chamada" defaultValue={p?.chamada ?? ""} maxLength={160} /></label>
          <label className="largo">Resumo<small>texto curto do cartão e do Google</small><textarea name="resumo" defaultValue={p?.resumo ?? ""} maxLength={300} rows={2} /></label>
          <label className="largo">Fatos rápidos<small>até 3 linhas curtas, aparecem no cartão</small><textarea name="fatos" defaultValue={(p?.fatos ?? []).join("\n")} rows={3} /></label>
        </div>
        {categorias.length ? (
          <div>
            <p className="pn-dica" style={{ marginBottom: 6 }}>Categorias (filtros da vitrine)</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0 18px" }}>
              {categorias.map((c) => <label key={c.id} className="marcar"><input type="checkbox" name="categorias" value={c.id} defaultChecked={p?.categorias.includes(c.id)} /> {c.nome}</label>)}
            </div>
          </div>
        ) : null}
      </fieldset>

      <fieldset>
        <legend>Preço e prazo</legend>
        <div className="pn-campos tres">
          <label>Preço (R$)<small>vazio = "sob consulta"</small><input name="preco" inputMode="decimal" defaultValue={campoReais(p?.precoCentavos)} placeholder="sob consulta" /></label>
          <label>Preço de lote (R$)<small>por peça, opcional</small><input name="lote" inputMode="decimal" defaultValue={campoReais(p?.loteCentavos)} /></label>
          <label>Lote a partir de<small>peças</small><input name="loteMin" inputMode="numeric" defaultValue={p?.loteMin ?? ""} placeholder="ex.: 10" /></label>
          <label>Prazo<small>vazio = prazo padrão das Infos</small><input name="prazo" defaultValue={p?.prazo ?? ""} maxLength={60} placeholder="ex.: 3 a 7 dias úteis" /></label>
          <label>Peso da peça (g)<small>sugere o filamento gasto no pedido</small><input name="peso" inputMode="numeric" defaultValue={p?.pesoGramas ?? ""} /></label>
          <label className="marcar"><input type="checkbox" name="personalizavel" defaultChecked={p?.personalizavel} /> Aceita nome ou logo</label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Página do produto</legend>
        <div className="pn-campos">
          <label className="largo">Descrição<small>parágrafos separados por uma linha em branco</small><textarea name="descricao" defaultValue={(p?.descricao ?? []).join("\n\n")} rows={7} /></label>
          <label>Destaques<small>um por linha (até 8)</small><textarea name="destaques" defaultValue={(p?.destaques ?? []).join("\n")} rows={5} /></label>
          <label>Medidas<small>uma por linha: "Altura: 16 cm"</small><textarea name="medidas" defaultValue={(p?.medidas ?? []).map((m) => `${m.rotulo}: ${m.valor}`).join("\n")} rows={5} /></label>
          <label>Cores à venda<small>uma por linha: "Verde #5E9F2C" (o código é opcional)</small><textarea name="cores" defaultValue={(p?.cores ?? []).map((c) => `${c.nome} ${c.hex}`).join("\n")} rows={4} /></label>
          <div style={{ display: "grid", gap: 10 }}>
            <p className="pn-dica">Cores do cartão na vitrine (fundo em duas faixas)</p>
            <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
              <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="color" name="cartao1" defaultValue={p?.cartao[0] ?? "#5E9F2C"} style={{ width: 52, height: 44, padding: 2 }} /> Cima</label>
              <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="color" name="cartao2" defaultValue={p?.cartao[1] ?? "#1E3F26"} style={{ width: 52, height: 44, padding: 2 }} /> Baixo</label>
            </div>
            <label className="marcar"><input type="checkbox" name="claro" defaultChecked={p?.claro} /> Cartão claro (texto escuro)</label>
            <label className="marcar"><input type="checkbox" name="exemplo" defaultChecked={p?.exemplo} /> Fotos de exemplo (mostra o aviso na página)</label>
          </div>
        </div>
      </fieldset>
    </>
  );
}
