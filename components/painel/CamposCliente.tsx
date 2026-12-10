import { ORIGENS } from "@/db/schema";
import { NOMES_ORIGEM } from "@/lib/nomes";

type C = {
  nome?: string; telefone?: string | null; email?: string | null; documento?: string | null; empresa?: string | null;
  origem?: string; tags?: string[]; observacoes?: string | null; teste?: boolean;
};

/** Campos da ficha do cliente (novo e editar). */
export function CamposCliente({ c = {} }: { c?: C }) {
  return (
    <div className="pn-campos">
      <label>Nome<input name="nome" defaultValue={c.nome ?? ""} required maxLength={120} /></label>
      <label>WhatsApp<input name="telefone" inputMode="tel" defaultValue={c.telefone ?? ""} placeholder="(41) 99999-0000" maxLength={30} /></label>
      <label>E-mail<small>liga a conta do site, se o cliente criar uma</small><input name="email" type="email" defaultValue={c.email ?? ""} maxLength={160} /></label>
      <label>CPF ou CNPJ<small>opcional, sai no recibo</small><input name="documento" defaultValue={c.documento ?? ""} maxLength={30} /></label>
      <label>Empresa<small>opcional</small><input name="empresa" defaultValue={c.empresa ?? ""} maxLength={120} /></label>
      <label>Veio de
        <select name="origem" defaultValue={c.origem ?? "whatsapp"}>{ORIGENS.map((o) => <option key={o} value={o}>{NOMES_ORIGEM[o]}</option>)}</select>
      </label>
      <label className="largo">Etiquetas<small>separadas por vírgula (ex.: empresa, brinde, recorrente)</small><input name="tags" defaultValue={(c.tags ?? []).join(", ")} maxLength={300} /></label>
      <label className="largo">Observações<textarea name="observacoes" defaultValue={c.observacoes ?? ""} maxLength={3000} placeholder="Preferências, cores que gosta, como prefere receber…" /></label>
      <label className="marcar largo"><input type="checkbox" name="teste" defaultChecked={c.teste} /> Cliente de teste (pedidos dele ficam fora dos números)</label>
    </div>
  );
}
