import { falta as faltaPagar, reais, subtotal, total as totalItens } from "@/lib/dinheiro";
import { NOMES_ENTREGA, NOMES_FORMA } from "@/lib/nomes";
import { dataBr, diaBr } from "@/lib/painel";
import { NOME_STATUS } from "@/lib/pedidos";
import type { DadosRecibo } from "@/lib/recibo";
import { BotaoImprimir } from "./BotaoImprimir";
import "./recibo.css";

/** Recibo do pedido para imprimir ou salvar em PDF. Não é nota fiscal (está escrito nele). */
export function Recibo({ d, voltar }: { d: DadosRecibo; voltar: { href: string; texto: string } }) {
  const { pedido: p, cliente: c, pagamentos, contato } = d;
  const sub = subtotal(p.itens);
  const total = totalItens(p.itens, p.descontoCentavos, p.freteCentavos) ?? p.valorCentavos;
  const pago = pagamentos.reduce((s, x) => s + x.valorCentavos, 0);
  const falta = faltaPagar(total, pago);
  return (
    <div className="recibo-pagina">
      <nav className="recibo-barra">
        <a href={voltar.href}>← {voltar.texto}</a>
        <BotaoImprimir />
      </nav>
      <article className="recibo">
        <header>
          <div>
            <img src="/img/logo.png" alt="" width={44} height={44} />
            <div><b>{contato.marca}</b><span>Impressão 3D · Curitiba</span></div>
          </div>
          <div className="recibo-num"><span>Recibo do pedido</span><b>{p.codigo}</b><span>emitido em {dataBr(new Date())}</span></div>
        </header>

        <section className="recibo-duas">
          <div>
            <h2>Cliente</h2>
            <p><b>{c?.nome ?? "—"}</b></p>
            {c?.documento ? <p>CPF/CNPJ {c.documento}</p> : null}
            {c?.telefone ? <p>{c.telefone}</p> : null}
            {c?.email ? <p>{c.email}</p> : null}
          </div>
          <div>
            <h2>Pedido</h2>
            <p>Feito em {dataBr(p.criadoEm)} · {NOME_STATUS[p.status]}</p>
            <p>{NOMES_ENTREGA[p.entrega]}{p.prazo ? ` · prazo ${diaBr(p.prazo)}` : ""}</p>
            {p.nf ? <p>NF {p.nf}</p> : null}
          </div>
        </section>

        <table>
          <thead><tr><th>Item</th><th className="num">Qtd.</th><th className="num">Unitário</th><th className="num">Total</th></tr></thead>
          <tbody>
            {p.itens.map((i, n) => (
              <tr key={n}>
                <td>{i.titulo}{i.cor ? ` · ${i.cor}` : ""}</td>
                <td className="num">{i.qtd}</td>
                <td className="num">{i.precoCentavos != null ? reais(i.precoCentavos) : "a definir"}</td>
                <td className="num">{i.precoCentavos != null ? reais(i.precoCentavos * i.qtd) : "—"}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            {sub != null ? <tr><td colSpan={3}>Itens</td><td className="num">{reais(sub)}</td></tr> : null}
            {p.descontoCentavos ? <tr><td colSpan={3}>Desconto{p.cupom ? ` (cupom ${p.cupom})` : ""}</td><td className="num">−{reais(p.descontoCentavos)}</td></tr> : null}
            {p.freteCentavos ? <tr><td colSpan={3}>Frete</td><td className="num">{reais(p.freteCentavos)}</td></tr> : null}
            <tr className="forte"><td colSpan={3}>Total</td><td className="num">{total != null ? reais(total) : "a definir"}</td></tr>
          </tfoot>
        </table>

        <section>
          <h2>Pagamentos</h2>
          {pagamentos.length ? (
            <ul>
              {pagamentos.map((pg) => (
                <li key={pg.id}><span>{dataBr(pg.pagoEm)} · {NOMES_FORMA[pg.forma]}{pg.parcelas > 1 ? ` em ${pg.parcelas}×` : ""}</span><b>{reais(pg.valorCentavos)}</b></li>
              ))}
            </ul>
          ) : <p>Nenhum pagamento registrado.</p>}
          <p className="recibo-saldo">{falta ? <>Falta pagar: <b>{reais(falta)}</b></> : total != null && pago ? <b>Pago integralmente.</b> : null}</p>
        </section>

        <footer>
          <p>Este recibo não é nota fiscal. Comprova os valores combinados e recebidos pela {contato.marca}.</p>
          <p>{contato.telefone} · {contato.arroba} · {contato.endereco}</p>
        </footer>
      </article>
    </div>
  );
}
