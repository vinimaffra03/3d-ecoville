import { and, asc, desc, eq, gte, lt, lte, sql } from "drizzle-orm";
import { cliente, despesa, estoqueItem, estoqueMov, pagamento, pedido } from "@/db/schema";
import { registrar, socio } from "@/lib/admin";
import { csv, dinheiroCsv, type Celula } from "@/lib/csv";
import { custoFilamento, total as totalItens } from "@/lib/dinheiro";
import { MOTIVOS } from "@/lib/estoque";
import { NOMES_TIPO } from "@/lib/estoque-formato";
import { NOMES_ENTREGA, NOMES_FORMA, NOMES_ORIGEM } from "@/lib/nomes";
import { NOMES_DESPESA } from "@/lib/nomes-financeiro";
import { hojeBr, pagoDoPedido, pedidoReal } from "@/lib/painel";
import { NOME_STATUS } from "@/lib/pedidos";
import { periodo } from "@/lib/periodo";

export const dynamic = "force-dynamic";

const TIPOS = ["pedidos", "recebimentos", "despesas", "clientes", "estoque", "movimentos"] as const;
type Tipo = (typeof TIPOS)[number];

/** Planilhas para o contador e para conferência: ";" e vírgula decimal, UTF-8 com BOM. Só sócio. */
export async function GET(req: Request, { params }: { params: Promise<{ tipo: string }> }) {
  const { tipo } = await params;
  const eu = await socio();
  if (!eu || eu.trocarSenha) return new Response("Entre no painel.", { status: 401 });
  if (!(TIPOS as readonly string[]).includes(tipo)) return new Response("Planilha não encontrada.", { status: 404 });
  const q = new URL(req.url).searchParams;
  const per = periodo({ p: q.get("de") || q.get("ate") ? "datas" : "ano", de: q.get("de") ?? undefined, ate: q.get("ate") ?? undefined }, hojeBr());
  const db = eu.db;
  let cab: string[] = [];
  let linhas: Celula[][] = [];

  switch (tipo as Tipo) {
    case "pedidos": {
      const r = await db
        .select({ p: pedido, pago: pagoDoPedido, cli: cliente })
        .from(pedido).leftJoin(cliente, eq(cliente.id, pedido.clienteId))
        .where(and(gte(pedido.criadoEm, per.inicio), lt(pedido.criadoEm, per.fim)))
        .orderBy(asc(pedido.criadoEm));
      cab = ["Código", "Criado em", "Status", "Cliente", "Telefone", "E-mail", "Origem", "Itens", "Desconto", "Cupom", "Frete", "Total", "Pago", "Falta", "Entrega", "Prazo", "Entregue em", "NF", "Cliente de teste"];
      linhas = r.map(({ p, pago, cli }) => {
        const t = totalItens(p.itens, p.descontoCentavos, p.freteCentavos) ?? p.valorCentavos;
        return [
          p.codigo, p.criadoEm, NOME_STATUS[p.status], cli?.nome, cli?.telefone, cli?.email, NOMES_ORIGEM[p.origem],
          p.itens.map((i) => `${i.qtd}x ${i.titulo}${i.cor ? ` (${i.cor})` : ""}`).join(" | "),
          dinheiroCsv(p.descontoCentavos), p.cupom, dinheiroCsv(p.freteCentavos), dinheiroCsv(t), dinheiroCsv(pago),
          t != null ? dinheiroCsv(Math.max(0, t - pago)) : "", NOMES_ENTREGA[p.entrega], p.prazo, p.entregueEm, p.nf, Boolean(cli?.teste),
        ];
      });
      break;
    }
    case "recebimentos": {
      const r = await db
        .select({ pg: pagamento, codigo: pedido.codigo, nome: cliente.nome, doc: cliente.documento })
        .from(pagamento).innerJoin(pedido, eq(pedido.id, pagamento.pedidoId)).leftJoin(cliente, eq(cliente.id, pedido.clienteId))
        .where(and(gte(pagamento.pagoEm, per.inicio), lt(pagamento.pagoEm, per.fim), pedidoReal))
        .orderBy(asc(pagamento.pagoEm));
      cab = ["Data", "Pedido", "Cliente", "CPF/CNPJ", "Forma", "Parcelas", "Valor", "Taxa", "Líquido", "NSU", "Obs.", "Registrado por"];
      linhas = r.map(({ pg, codigo, nome, doc }) => [
        pg.pagoEm, codigo, nome, doc, NOMES_FORMA[pg.forma], pg.parcelas, dinheiroCsv(pg.valorCentavos), dinheiroCsv(pg.taxaCentavos),
        dinheiroCsv(pg.valorCentavos - pg.taxaCentavos), pg.nsu, pg.obs, pg.autorNome,
      ]);
      break;
    }
    case "despesas": {
      const r = await db.select().from(despesa).where(and(gte(despesa.data, per.de), lte(despesa.data, per.ate))).orderBy(asc(despesa.data), asc(despesa.id));
      cab = ["Data", "Categoria", "Descrição", "Valor", "Pago com", "Lançado por"];
      linhas = r.map((d) => [d.data.split("-").reverse().join("/"), NOMES_DESPESA[d.categoria] ?? d.categoria, d.descricao, dinheiroCsv(d.valorCentavos), d.forma, d.autorNome]);
      break;
    }
    case "clientes": {
      const r = await db
        .select({
          c: cliente,
          pedidos: sql<number>`(select count(*) from pedido pd where pd.cliente_id = "cliente"."id" and pd.status <> 'cancelado')::int`,
          pago: sql<number>`coalesce((select sum(pg.valor_centavos) from pagamento pg join pedido pd on pd.id = pg.pedido_id where pd.cliente_id = "cliente"."id"), 0)::int`,
        })
        .from(cliente).orderBy(asc(cliente.nome));
      cab = ["Id", "Nome", "Telefone", "E-mail", "CPF/CNPJ", "Empresa", "Origem", "Etiquetas", "Pedidos", "Total pago", "Conta no site", "Cadastrado em", "Teste"];
      linhas = r.map(({ c, pedidos, pago }) => [c.id, c.nome, c.telefone, c.email, c.documento, c.empresa, NOMES_ORIGEM[c.origem], c.tags.join(", "), pedidos, dinheiroCsv(pago), Boolean(c.userId), c.criadoEm, c.teste]);
      break;
    }
    case "estoque": {
      const r = await db.select().from(estoqueItem).orderBy(asc(estoqueItem.tipo), asc(estoqueItem.nome));
      cab = ["Tipo", "Item", "Cor/variação", "Material", "Saldo", "Unidade", "Mínimo", "Custo", "Custo é por", "Valor em estoque", "Local", "Ativo"];
      linhas = r.map((i) => {
        const v = i.custoCentavos != null && i.saldo > 0 ? (i.unidade === "g" ? custoFilamento(i.saldo, i.custoCentavos) : i.saldo * i.custoCentavos) : null;
        return [NOMES_TIPO[i.tipo], i.nome, i.variante, i.material, i.saldo, i.unidade, i.minimo, dinheiroCsv(i.custoCentavos), i.unidade === "g" ? "kg" : "unidade", dinheiroCsv(v), i.local, i.ativo];
      });
      break;
    }
    case "movimentos": {
      const r = await db
        .select({ m: estoqueMov, nome: estoqueItem.nome, variante: estoqueItem.variante, unidade: estoqueItem.unidade, codigo: pedido.codigo })
        .from(estoqueMov).innerJoin(estoqueItem, eq(estoqueItem.id, estoqueMov.itemId)).leftJoin(pedido, eq(pedido.id, estoqueMov.pedidoId))
        .where(and(gte(estoqueMov.criadoEm, per.inicio), lt(estoqueMov.criadoEm, per.fim)))
        .orderBy(desc(estoqueMov.criadoEm));
      cab = ["Data", "Item", "Cor/variação", "Movimento", "Quantidade", "Unidade", "Pedido", "Obs.", "Por"];
      linhas = r.map(({ m, nome, variante, unidade, codigo }) => [m.criadoEm, nome, variante, MOTIVOS[m.motivo as keyof typeof MOTIVOS] ?? m.motivo, m.delta, unidade, codigo, m.obs, m.autorNome]);
      break;
    }
  }
  await registrar(eu, `baixou a planilha de ${tipo}`, null, ["clientes", "estoque"].includes(tipo) ? null : `${per.de} a ${per.ate}`);
  const nome = ["clientes", "estoque"].includes(tipo) ? `3d-ecoville-${tipo}-${hojeBr()}.csv` : `3d-ecoville-${tipo}-${per.de}-a-${per.ate}.csv`;
  return new Response(csv(cab, linhas), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${nome}"`, "cache-control": "no-store" },
  });
}
