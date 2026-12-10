import { asc } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { CamposProduto } from "@/components/painel/CamposProduto";
import { Form } from "@/components/painel/Form";
import { categoria } from "@/db/schema";
import { exigirSocio } from "@/lib/admin";
import { salvarProduto } from "../../../acoes/catalogo";

export const metadata: Metadata = { title: "Novo produto" };

export default async function NovoProduto() {
  const eu = await exigirSocio("/painel/produtos/novo");
  const cats = await eu.db.select({ id: categoria.id, nome: categoria.nome }).from(categoria).orderBy(asc(categoria.ordem));
  return (
    <main>
      <Link className="pn-voltar" href="/painel/produtos">← Produtos</Link>
      <header className="pn-cab"><div><p className="mono">Catálogo</p><h1 className="pn-tit">Novo produto</h1><p className="pn-sub">O produto nasce pausado. Depois de salvar, envie as fotos e clique em Publicar.</p></div></header>
      <section className="pn-cartao">
        <Form acao={salvarProduto} botao="Criar produto"><CamposProduto categorias={cats} /></Form>
      </section>
    </main>
  );
}
