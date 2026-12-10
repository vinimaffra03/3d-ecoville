import type { estoqueItem } from "@/db/schema";
import { campoReais } from "@/lib/dinheiro";
import { NOMES_TIPO } from "@/lib/estoque-formato";

type Item = typeof estoqueItem.$inferSelect;

/** Campos do item de estoque (novo e editar). Filamento conta em gramas e custa pelo quilo. */
export function CamposEstoque({ it, produtos }: { it?: Item; produtos: { id: string; nome: string }[] }) {
  return (
    <div className="pn-campos">
      <label>Tipo
        <select name="tipo" defaultValue={it?.tipo ?? "peca"} required>
          {Object.entries(NOMES_TIPO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <label>Produto<small>só para peça pronta</small>
        <select name="produtoId" defaultValue={it?.produtoId ?? ""}>
          <option value="">—</option>
          {produtos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>
      </label>
      <label className="largo">Nome<small>peça: vazio usa o nome do produto · filamento: ex. PLA preto 1,75 mm · insumo: ex. argola de chaveiro</small><input name="nome" defaultValue={it?.nome ?? ""} maxLength={120} /></label>
      <label>Cor ou variação<small>peça: a mesma cor do pedido (ex.: Preto)</small><input name="variante" defaultValue={it?.variante ?? ""} maxLength={60} /></label>
      <label>Material<small>só filamento: PLA, PETG, TPU…</small><input name="material" defaultValue={it?.material ?? ""} maxLength={40} /></label>
      {it ? null : <label>Saldo inicial<small>filamento em gramas (ou "1 kg")</small><input name="saldo" inputMode="decimal" placeholder="0" /></label>}
      <label>Mínimo<small>abaixo disso aparece no Início</small><input name="minimo" inputMode="decimal" defaultValue={it ? String(it.minimo) : ""} placeholder="0" /></label>
      <label>Custo (R$)<small>por unidade · filamento: preço do quilo</small><input name="custo" inputMode="decimal" defaultValue={campoReais(it?.custoCentavos)} placeholder="0,00" /></label>
      <label>Onde fica<small>opcional</small><input name="local" defaultValue={it?.local ?? ""} maxLength={80} placeholder="ex.: prateleira 2" /></label>
    </div>
  );
}

/** Formulário de movimento (entrada, produção, uso, perda, contagem). */
export function CamposMovimento({ itens, itemId }: { itens?: { id: number; nome: string }[]; itemId?: number }) {
  return (
    <div className="pn-campos">
      {itemId ? <input type="hidden" name="id" value={itemId} /> : (
        <label className="largo">Item
          <select name="id" required defaultValue="">
            <option value="" disabled>Escolha…</option>
            {itens?.map((i) => <option key={i.id} value={i.id}>{i.nome}</option>)}
          </select>
        </label>
      )}
      <label>Movimento
        <select name="motivo" defaultValue="entrada">
          <option value="entrada">Entrada (compra)</option>
          <option value="producao">Produção (peça impressa)</option>
          <option value="uso">Uso em pedido</option>
          <option value="perda">Perda ou defeito</option>
          <option value="ajuste">Contagem (o saldo vira este número)</option>
        </select>
      </label>
      <label>Quantidade<small>filamento em gramas (ou "1 kg")</small><input name="qtd" inputMode="decimal" required /></label>
      <label>Pedido<small>opcional: 3E-…</small><input name="pedido" maxLength={20} style={{ textTransform: "uppercase" }} /></label>
      <label>Obs.<small>opcional</small><input name="obs" maxLength={300} /></label>
    </div>
  );
}
