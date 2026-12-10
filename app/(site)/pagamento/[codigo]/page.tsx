import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { reais } from "@/lib/dinheiro";
import { lerAviso, lerNsu } from "@/lib/infinitepay";
import { linkZapDe, loja } from "@/lib/loja";
import { receberPagamento } from "@/lib/pagamento-ip";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pagamento", robots: { index: false, follow: false } };

type P = { params: Promise<{ codigo: string }>; searchParams: Promise<Record<string, string | undefined>> };

/**
 * Volta do checkout da InfinitePay (serve também para quem pediu pelo WhatsApp e não tem conta):
 * confere o pagamento com os dados da volta e mostra só o código e a situação, sem dados pessoais.
 */
export default async function Pagamento({ params, searchParams }: P) {
  const { codigo } = await params;
  const q = await searchParams;
  const a = lerAviso(q);
  const ref = lerNsu(q.order_nsu);
  const l = await loja();
  const r = db && a && ref?.codigo === codigo ? await receberPagamento(db, a) : null;
  const zap = linkZapDe(l.contato.whatsapp, `Oi! Paguei o pedido ${codigo} pelo link da InfinitePay.`);
  const ok = r?.estado === "pago" || r?.estado === "ja_registrado";
  return (
    <main className="minha-conta meu-pedido pagamento-volta">
      <p className="mono">Pedido {codigo}</p>
      <h1 className="tit">{ok ? "Pagamento recebido" : r?.estado === "nao_pago" ? "Pagamento não concluído" : r?.estado === "valor_abaixo" ? "Valor diferente do pedido" : "Conferindo o pagamento"}</h1>
      <p className="mp-nota" style={{ fontSize: 16 }}>
        {ok
          ? `Obrigado! ${r?.valorCentavos ? `${reais(r.valorCentavos)} entraram no pedido. ` : ""}A gente já avisa a oficina e segue pelo WhatsApp.`
          : r?.estado === "nao_pago"
            ? "A InfinitePay ainda não confirmou este pagamento. Se o valor saiu da sua conta, chama a gente no WhatsApp com o comprovante."
            : r?.estado === "valor_abaixo"
              ? "O valor pago não bate com o link deste pedido, então ele não entrou sozinho. Chama a gente no WhatsApp com o comprovante que a gente confere."
            : "Se o pagamento foi feito, ele aparece no pedido em instantes. Qualquer dúvida, chama no WhatsApp."}
      </p>
      {q.receipt_url && /^https:\/\//.test(q.receipt_url) ? <p><a href={q.receipt_url} target="_blank" rel="noopener">Comprovante da InfinitePay</a></p> : null}
      <div className="mp-acoes" style={{ marginTop: 12 }}>
        <Link className="botao" href={`/conta/pedido/${codigo}`}>Ver o pedido</Link>
        <a href={zap} target="_blank" rel="noopener">Falar no WhatsApp</a>
      </div>
    </main>
  );
}
