import { asc, eq, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { BotaoAcao, Form } from "@/components/painel/Form";
import { categoria, estoqueItem, oferta, produto, produtoFoto } from "@/db/schema";
import { exigirSocio } from "@/lib/admin";
import { reais } from "@/lib/dinheiro";
import { srcFoto } from "@/lib/loja";
import { ofertaNoAr } from "@/lib/painel-dados";
import { apagarCategoria, moverProduto, salvarCategoria } from "../../acoes/catalogo";

export const metadata: Metadata = { title: "Produtos" };

export default async function Produtos() {
  const eu = await exigirSocio("/painel/produtos");
  const { db } = eu;
  const [prods, capas, ofs, prontas, cats] = await Promise.all([
    db.select().from(produto).orderBy(asc(produto.ordem), asc(produto.nome)),
    db.select({ id: produtoFoto.id, produtoId: produtoFoto.produtoId, url: produtoFoto.url, n: sql<number>`count(*) over (partition by ${produtoFoto.produtoId})::int`, ordem: produtoFoto.ordem })
      .from(produtoFoto).orderBy(asc(produtoFoto.ordem), asc(produtoFoto.id)),
    db.select({ produtoId: oferta.produtoId, preco: sql<number>`min(${oferta.precoCentavos})::int` }).from(oferta).where(ofertaNoAr()).groupBy(oferta.produtoId),
    db.select({ produtoId: estoqueItem.produtoId, saldo: sql<number>`sum(${estoqueItem.saldo})::int` }).from(estoqueItem).where(eq(estoqueItem.tipo, "peca")).groupBy(estoqueItem.produtoId),
    db.select({ id: categoria.id, nome: categoria.nome, n: sql<number>`(select count(*) from produto p where "categoria"."id" = any(p.categorias))::int` }).from(categoria).orderBy(asc(categoria.ordem), asc(categoria.nome)),
  ]);
  const capa = new Map<string, (typeof capas)[number]>();
  for (const c of capas) if (!capa.has(c.produtoId)) capa.set(c.produtoId, c);
  const promo = new Map(ofs.map((o) => [o.produtoId, o.preco]));
  const pronto = new Map(prontas.map((p) => [p.produtoId, p.saldo]));
  const noAr = prods.filter((p) => p.ativo && capa.has(p.id)).length;

  return (
    <main>
      <header className="pn-cab">
        <div><p className="mono">Catálogo</p><h1 className="pn-tit">Produtos</h1><p className="pn-sub">{noAr} no site de {prods.length}. A ordem daqui é a ordem da vitrine. Produto sem foto ou pausado não aparece.</p></div>
        <div className="pn-acoes"><Link className="pn-link-botao" href="/painel/produtos/novo">+ Produto</Link></div>
      </header>
      <div className="pn-grade-2">
        <section className="pn-cartao">
          {prods.length ? (
            <ul className="pn-lista" style={{ ["--cols" as string]: "auto minmax(0,1fr) auto" }}>
              {prods.map((p, i) => {
                const c = capa.get(p.id);
                const of = promo.get(p.id);
                return (
                  <li key={p.id}>
                    {c ? <img className="pn-mini" src={srcFoto(c)} alt="" width={48} height={48} /> : <span className="pn-mini" aria-hidden="true" />}
                    <Link className="pn-linha" href={`/painel/produtos/${p.id}`}>
                      <b>{p.nome}</b>
                      <br />
                      <span className="cinza">
                        {p.precoCentavos == null ? "sob consulta" : of != null && of < p.precoCentavos ? <>de {reais(p.precoCentavos)} por <b className="pn-ok">{reais(of)}</b></> : reais(p.precoCentavos)}
                        {" · "}{c ? `${c.n} foto${c.n > 1 ? "s" : ""}` : <span className="pn-erro">sem foto</span>}
                        {pronto.has(p.id) ? ` · ${pronto.get(p.id)} pronta${pronto.get(p.id) === 1 ? "" : "s"}` : ""}
                      </span>
                    </Link>
                    <span style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", justifyContent: "end" }}>
                      <span className={p.ativo && c ? "pn-chip sit-pago" : "pn-chip neutro"}>{p.ativo && c ? "no site" : p.ativo ? "sem foto" : "pausado"}</span>
                      <span className="so-largo" style={{ display: "flex", gap: 4 }}>
                        {i > 0 ? <BotaoAcao acao={moverProduto} texto="↑" dados={{ id: p.id, dir: "subir" }} /> : null}
                        {i < prods.length - 1 ? <BotaoAcao acao={moverProduto} texto="↓" dados={{ id: p.id, dir: "descer" }} /> : null}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : <p className="pn-vazio">Nenhum produto. <Link href="/painel/produtos/novo">Cadastrar o primeiro</Link></p>}
        </section>
        <section className="pn-cartao">
          <h2>Categorias</h2>
          <p className="pn-dica" style={{ marginBottom: 10 }}>Viram os filtros da vitrine. Categoria sem produto no site não aparece.</p>
          <ul className="pn-lista">
            {cats.map((c) => (
              <li key={c.id} style={{ gridTemplateColumns: "minmax(0,1fr) auto" }}>
                <Form acao={salvarCategoria} botao="Salvar" className="pn-form-linha">
                  <input type="hidden" name="id" value={c.id} />
                  <input name="nome" defaultValue={c.nome} aria-label={`Nome da categoria ${c.nome}`} maxLength={40} />
                </Form>
                <span style={{ display: "grid", justifyItems: "end", gap: 4 }}>
                  <span className="cinza">{c.n} produto{c.n === 1 ? "" : "s"}</span>
                  <BotaoAcao acao={apagarCategoria} texto="Apagar" perigo confirmar={`Apagar a categoria ${c.nome}? Ela sai dos produtos.`} dados={{ id: c.id }} />
                </span>
              </li>
            ))}
          </ul>
          <Form acao={salvarCategoria} botao="Criar categoria" limpar className="pn-form-linha" >
            <input name="nome" placeholder="Nova categoria" aria-label="Nova categoria" maxLength={40} required />
          </Form>
        </section>
      </div>
    </main>
  );
}
