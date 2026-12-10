import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Compra } from "@/components/Compra";
import { Galeria } from "@/components/Galeria";
import { GradeProdutos } from "@/components/GradeProdutos";
import { JsonLd } from "@/components/JsonLd";
import { fichaDaLoja, loja } from "@/lib/loja";
import { SITE_URL } from "@/data/site";

type Props = { params: Promise<{ id: string }> };

// produto novo no painel abre na hora (gerado no primeiro acesso); produto pausado ou apagado dá 404
export const dynamicParams = true;
export async function generateStaticParams() {
  return (await loja()).pecas.map((p) => ({ id: p.id }));
}

const absoluta = (src: string) => (src.startsWith("http") ? src : `${SITE_URL}${src}`);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await fichaDaLoja((await params).id);
  if (!r) return {};
  const { ficha: f, peca: p } = r;
  const PARCELAS = { max: r.loja.vendas.parcelasMax };
  const titulo = `${f.titulo}: impressão 3D em Curitiba`;
  const desc = `${f.chamada}. ${p.desc} Feito sob encomenda pela 3D Ecoville, no Ecoville, Curitiba${PARCELAS.max > 1 ? `, em até ${PARCELAS.max}x no cartão` : ""}.`;
  return {
    title: titulo,
    description: desc.slice(0, 300),
    alternates: { canonical: `/produtos/${p.id}` },
    openGraph: { title: `${titulo} | 3D Ecoville`, description: desc, url: `/produtos/${p.id}`, images: [{ url: absoluta(p.foto), width: p.w, height: p.h, alt: p.nome }] },
  };
}

export default async function PaginaProduto({ params }: Props) {
  const r = await fichaDaLoja((await params).id);
  if (!r) notFound();
  const { ficha: f, peca: p } = r;
  const { pecas: PECAS, categorias: OCASIOES, vendas } = r.loja;
  const PARCELAS = { max: vendas.parcelasMax };
  const oc = OCASIOES.find((o) => p.ocasioes.includes(o.id));
  const outros = PECAS.filter((x) => x.id !== p.id && x.ocasioes.some((o) => p.ocasioes.includes(o)))
    .concat(PECAS.filter((x) => x.id !== p.id && !x.ocasioes.some((o) => p.ocasioes.includes(o))))
    .slice(0, 4);

  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: f.titulo,
      description: [f.chamada, ...f.descricao].join(" "),
      image: absoluta(p.foto),
      url: `${SITE_URL}/produtos/${p.id}`,
      brand: { "@type": "Brand", name: "3D Ecoville" },
      manufacturer: { "@id": `${SITE_URL}/#empresa` },
      category: "Impressão 3D",
      ...(f.cores.length ? { color: f.cores.map((c) => c.nome).join(", ") } : {}),
      ...(p.preco != null
        ? { offers: { "@type": "Offer", price: p.preco.toFixed(2), priceCurrency: "BRL", availability: "https://schema.org/InStock", url: `${SITE_URL}/produtos/${p.id}`, ...(p.oferta?.fim ? { priceValidUntil: p.oferta.fim.slice(0, 10) } : {}) } }
        : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Início", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Produtos", item: `${SITE_URL}/produtos` },
        { "@type": "ListItem", position: 3, name: f.titulo, item: `${SITE_URL}/produtos/${p.id}` },
      ],
    },
  ];

  return (
    <main className="pg-produto">
      <JsonLd dados={ld} />
      <nav className="migalhas" aria-label="Você está em">
        <Link href="/">Início</Link><span aria-hidden="true">›</span>
        <Link href="/produtos">Produtos</Link><span aria-hidden="true">›</span>
        {oc ? <><Link href={`/produtos?f=${oc.id}`}>{oc.nome}</Link><span aria-hidden="true">›</span></> : null}
        <span aria-current="page">{p.curto}</span>
      </nav>

      <section className="pp-topo">
        <Galeria fotos={f.fotos} nome={f.titulo} />
        <Compra f={f} foto={{ src: p.foto, w: p.w, h: p.h }} oferta={p.oferta} lote={p.lote} prazo={p.prazo ?? vendas.prazo} />
      </section>

      <section className="pp-bloco" id="caracteristicas">
        <h2>Características do produto</h2>
        <div className="pp-tabela">
          <table>
            <tbody>
              <tr><th scope="row">Marca</th><td>3D Ecoville</td></tr>
              <tr><th scope="row">Fabricação</th><td>Impressão 3D, em Curitiba - PR</td></tr>
              {f.medidas.map((m) => <tr key={m.rotulo}><th scope="row">{m.rotulo}</th><td>{m.valor}</td></tr>)}
              {f.cores.length ? <tr><th scope="row">Cores</th><td>{f.cores.map((c) => c.nome).join(", ")}</td></tr> : null}
              <tr><th scope="row">Personalização</th><td>{f.personalizavel ? "Sim: logo, nome ou time" : "Sob consulta"}</td></tr>
            </tbody>
          </table>
        </div>
        {f.mock ? <p className="pp-nota">Medidas e material de exemplo: confirmamos tudo no pedido.</p> : null}
      </section>

      <section className="pp-bloco">
        <h2>Descrição</h2>
        <div className="pp-desc">{f.descricao.map((t) => <p key={t}>{t}</p>)}</div>
      </section>

      <section className="pp-bloco" id="pagamento">
        <h2>Meios de pagamento</h2>
        <p className="pp-pag"><b>Cartão de crédito{PARCELAS.max > 1 ? ` em até ${PARCELAS.max}x` : ""}</b> pelo link de pagamento da InfinitePay, que você recebe no WhatsApp depois de confirmar o pedido.</p>
      </section>

      <section className="pp-bloco">
        <h2>Quem viu este produto também viu</h2>
        <GradeProdutos pecas={outros} filtros={false} />
      </section>
    </main>
  );
}
