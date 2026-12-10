import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { BotaoAcao, Form } from "@/components/painel/Form";
import { config } from "@/db/schema";
import { CONTATO } from "@/data/contato";
import { DUVIDAS, type Duvida } from "@/data/duvidas";
import { GOOGLE_VERIFICACAO } from "@/data/site";
import { exigirSocio } from "@/lib/admin";
import { VENDAS_PADRAO, type Contato, type Vendas } from "@/lib/loja";
import { dataHoraBr } from "@/lib/painel";
import { mexerDuvida, salvarContato, salvarDuvida, salvarSeo, salvarVendas } from "../../acoes/infos";

export const metadata: Metadata = { title: "Infos do site" };

function CamposDuvida({ d }: { d?: Duvida }) {
  return (
    <>
      {d ? <input type="hidden" name="id" value={d.id} /> : null}
      <label>Pergunta<small>o botão que o cliente toca no chat</small><input name="pergunta" defaultValue={d?.pergunta ?? ""} maxLength={120} required /></label>
      <label>Resposta<small>uma frase por linha (cada linha vira um balão ou um passo)</small><textarea name="resposta" defaultValue={(d?.resposta ?? []).join("\n")} rows={4} required /></label>
      <label className="marcar"><input type="checkbox" name="passos" defaultChecked={d?.passos} /> Mostrar como passo a passo numerado</label>
    </>
  );
}

export default async function Infos() {
  const eu = await exigirSocio("/painel/infos");
  const cfgs = await eu.db.select().from(config);
  const cfg = Object.fromEntries(cfgs.map((c) => [c.chave, c]));
  const contato: Contato = { ...CONTATO, horario: "", ...((cfg.contato?.valor as Partial<Contato>) ?? {}) };
  const vendas: Vendas = { ...VENDAS_PADRAO, ...((cfg.vendas?.valor as Partial<Vendas>) ?? {}) };
  const seo = (cfg.seo?.valor as { googleVerificacao?: string } | undefined)?.googleVerificacao ?? GOOGLE_VERIFICACAO;
  const duvidas = Array.isArray(cfg.duvidas?.valor) && (cfg.duvidas.valor as Duvida[]).length ? (cfg.duvidas.valor as Duvida[]) : DUVIDAS;
  const quem = (k: string) => (cfg[k]?.atualizadoPor ? `Última mudança: ${cfg[k].atualizadoPor}, ${dataHoraBr(cfg[k].atualizadoEm)}.` : "Ainda com os dados de origem do site.");
  const versao = (k: string) => (cfg[k] ? <input type="hidden" name="versao" value={cfg[k].atualizadoEm.toISOString()} /> : null);

  return (
    <main>
      <header className="pn-cab"><div><p className="mono">Site</p><h1 className="pn-tit">Infos do site</h1><p className="pn-sub">O que muda aqui muda no site inteiro: rodapé, botões de WhatsApp, página de compra, Google e chat de dúvidas.</p></div></header>
      <div className="pn-grade">
        <section className="pn-cartao">
          <h2>Contato</h2>
          <p className="pn-dica" style={{ marginBottom: 10 }}>{quem("contato")}</p>
          <Form acao={salvarContato} botao="Salvar contato">
            {versao("contato")}
            <div className="pn-campos">
              <label>WhatsApp<small>com DDD; os botões do site abrem este número</small><input name="whatsapp" defaultValue={contato.telefone} inputMode="tel" required /></label>
              <label>E-mail<input name="email" type="email" defaultValue={contato.email.includes("example") ? "" : contato.email} placeholder="contato@…" /></label>
              <label>Instagram (link)<input name="instagram" defaultValue={contato.instagram} /></label>
              <label>Instagram (@)<input name="arroba" defaultValue={contato.arroba} /></label>
              <label>Bairro<input name="bairro" defaultValue={contato.bairro} /></label>
              <label>CEP<input name="cep" defaultValue={contato.cep} /></label>
              <label className="largo">Endereço<small>aparece no rodapé e no Google</small><input name="endereco" defaultValue={contato.endereco} /></label>
              <label className="largo">Link do mapa<input name="mapa" defaultValue={contato.mapa} /></label>
              <label className="largo">Horário de atendimento<small>opcional</small><input name="horario" defaultValue={contato.horario} placeholder="ex.: seg a sex, 9h às 18h" /></label>
            </div>
          </Form>
        </section>

        <section className="pn-cartao">
          <h2>Vendas e pagamento</h2>
          <p className="pn-dica" style={{ marginBottom: 10 }}>{quem("vendas")}</p>
          <Form acao={salvarVendas} botao="Salvar regras">
            {versao("vendas")}
            <div className="pn-campos">
              <label>Parcelas no cartão (até)<input name="parcelasMax" inputMode="numeric" defaultValue={vendas.parcelasMax} /></label>
              <label className="marcar"><input type="checkbox" name="semJuros" defaultChecked={vendas.semJuros} /> Parcelas sem juros</label>
              <label className="marcar"><input type="checkbox" name="freteGratis" defaultChecked={vendas.freteGratis} /> Selo "Frete grátis"</label>
              <label>Onde vale o frete grátis<input name="freteRegra" defaultValue={vendas.freteRegra} /></label>
              <label>Prazo padrão<input name="prazo" defaultValue={vendas.prazo} /></label>
              <label>Pedido de lote a partir de<small>peças</small><input name="loteMin" inputMode="numeric" defaultValue={vendas.loteMin} /></label>
              <label>Chave Pix<small>aparece no recibo e nas mensagens</small><input name="pix" defaultValue={vendas.pix} /></label>
              <label>InfiniteTag<small>sem o $; liga o "Gerar link" nos pedidos</small><input name="infinitepay" defaultValue={vendas.infinitepay} placeholder="ex.: 3decoville" /></label>
            </div>
          </Form>
        </section>

        <section className="pn-cartao">
          <h2>Google (Search Console)</h2>
          <p className="pn-dica" style={{ marginBottom: 10 }}>{quem("seo")} Cole o código da tag "google-site-verification" (ou a tag inteira).</p>
          <Form acao={salvarSeo} botao="Salvar código">
            <label>Código de verificação<input name="googleVerificacao" defaultValue={seo} /></label>
          </Form>
        </section>

        <section className="pn-cartao">
          <h2>Dúvidas do chat</h2>
          <p className="pn-dica" style={{ marginBottom: 10 }}>{quem("duvidas")} A ordem daqui é a ordem dos botões no chat.</p>
          <ul className="pn-lista">
            {duvidas.map((d, i) => (
              <li key={d.id} style={{ gridTemplateColumns: "minmax(0,1fr)" }}>
                <details className="pn-abrir">
                  <summary style={{ color: "var(--tinta)" }}>{d.pergunta}</summary>
                  <Form acao={salvarDuvida} botao="Salvar dúvida"><CamposDuvida d={d} /></Form>
                  <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                    {i > 0 ? <BotaoAcao acao={mexerDuvida} texto="Subir" dados={{ id: d.id, fazer: "subir" }} /> : null}
                    {i < duvidas.length - 1 ? <BotaoAcao acao={mexerDuvida} texto="Descer" dados={{ id: d.id, fazer: "descer" }} /> : null}
                    <BotaoAcao acao={mexerDuvida} texto="Apagar" perigo confirmar={`Apagar "${d.pergunta}"?`} dados={{ id: d.id, fazer: "apagar" }} />
                  </div>
                </details>
              </li>
            ))}
          </ul>
          <details className="pn-abrir" style={{ marginTop: 10 }}>
            <summary>Nova dúvida</summary>
            <Form acao={salvarDuvida} botao="Criar dúvida" limpar><CamposDuvida /></Form>
          </details>
        </section>
      </div>
    </main>
  );
}
