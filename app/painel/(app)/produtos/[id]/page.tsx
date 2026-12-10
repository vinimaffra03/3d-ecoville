import { asc, desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CamposProduto } from "@/components/painel/CamposProduto";
import { EnviarFoto } from "@/components/painel/EnviarFoto";
import { BotaoAcao, Form } from "@/components/painel/Form";
import { categoria, oferta, produto, produtoFoto } from "@/db/schema";
import { exigirSocio } from "@/lib/admin";
import { reais } from "@/lib/dinheiro";
import { srcFoto } from "@/lib/loja";
import { dataHoraBr } from "@/lib/painel";
import { apagarProduto, duplicarProduto, mexerFoto, publicarProduto, salvarProduto } from "../../../acoes/catalogo";

type P = { params: Promise<{ id: string }>; searchParams: Promise<{ novo?: string }> };

export const metadata: Metadata = { title: "Produto" };

export default async function EditarProduto({ params, searchParams }: P) {
  const { id } = await params;
  const { novo } = await searchParams;
  const eu = await exigirSocio(`/painel/produtos/${id}`);
  const [p] = await eu.db.select().from(produto).where(eq(produto.id, id)).limit(1);
  if (!p) notFound();
  const [fotos, cats, ofs] = await Promise.all([
    eu.db.select({ id: produtoFoto.id, url: produtoFoto.url, w: produtoFoto.w, h: produtoFoto.h, legenda: produtoFoto.legenda }).from(produtoFoto).where(eq(produtoFoto.produtoId, id)).orderBy(asc(produtoFoto.ordem), asc(produtoFoto.id)),
    eu.db.select({ id: categoria.id, nome: categoria.nome }).from(categoria).orderBy(asc(categoria.ordem)),
    eu.db.select().from(oferta).where(eq(oferta.produtoId, id)).orderBy(desc(oferta.criadoEm)).limit(5),
  ]);
  const noSite = p.ativo && fotos.length > 0;
  return (
    <main>
      <Link className="pn-voltar" href="/painel/produtos">← Produtos</Link>
      {novo ? <p className="pn-aviso" role="status">Produto criado e pausado. Envie pelo menos uma foto e clique em Publicar.</p> : null}
      <header className="pn-cab">
        <div>
          <p className="mono">Produto · {p.id}{p.atualizadoPor ? ` · última edição: ${p.atualizadoPor}, ${dataHoraBr(p.atualizadoEm)}` : ""}</p>
          <h1 className="pn-tit">{p.nome}</h1>
          <p style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
            <span className={noSite ? "pn-chip sit-pago" : "pn-chip neutro"}>{noSite ? "no site" : p.ativo ? "sem foto: fora do site" : "pausado"}</span>
            <span className="pn-chip neutro">{p.precoCentavos == null ? "sob consulta" : reais(p.precoCentavos)}</span>
          </p>
        </div>
        <div className="pn-acoes">
          {noSite ? <a className="pn-link-botao contorno" href={`/produtos/${p.id}`} target="_blank" rel="noopener">Ver no site</a> : null}
          <BotaoAcao acao={publicarProduto} texto={p.ativo ? "Pausar" : "Publicar"} perigo={p.ativo} dados={{ id: p.id, fazer: p.ativo ? "pausar" : "publicar" }} />
          <BotaoAcao acao={duplicarProduto} texto="Duplicar" dados={{ id: p.id }} />
        </div>
      </header>

      <div className="pn-grade-2">
        <section className="pn-cartao">
          <h2>Dados</h2>
          <Form acao={salvarProduto} botao="Salvar produto">
            <input type="hidden" name="id" value={p.id} />
            <input type="hidden" name="versao" value={p.atualizadoEm.toISOString()} />
            <CamposProduto p={p} categorias={cats} />
          </Form>
        </section>
        <div style={{ display: "grid", gap: 16 }}>
          <section className="pn-cartao">
            <h2>Fotos</h2>
            <p className="pn-dica" style={{ marginBottom: 10 }}>A primeira é a capa da vitrine. Com uma foto só, a página completa a galeria com as cores da peça e um detalhe com zoom.</p>
            {fotos.length ? (
              <div className="pn-fotos" style={{ marginBottom: 14 }}>
                {fotos.map((f, i) => (
                  <div className="pn-foto" key={f.id}>
                    <img src={srcFoto(f)} alt={f.legenda} loading="lazy" />
                    <div>
                      <span className="cinza">{i === 0 ? "Capa · " : ""}{f.w}×{f.h}</span>
                      <Form acao={mexerFoto} botao="Salvar legenda" className="pn-form-mini">
                        <input type="hidden" name="foto" value={f.id} /><input type="hidden" name="fazer" value="legenda" />
                        <input name="legenda" defaultValue={f.legenda} aria-label="Legenda da foto" maxLength={160} />
                      </Form>
                      <span style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                        {i > 0 ? <BotaoAcao acao={mexerFoto} texto="Capa" dados={{ foto: f.id, fazer: "capa" }} /> : null}
                        {i > 0 ? <BotaoAcao acao={mexerFoto} texto="←" dados={{ foto: f.id, fazer: "subir" }} /> : null}
                        {i < fotos.length - 1 ? <BotaoAcao acao={mexerFoto} texto="→" dados={{ foto: f.id, fazer: "descer" }} /> : null}
                        <BotaoAcao acao={mexerFoto} texto="Apagar" perigo confirmar="Apagar esta foto?" dados={{ foto: f.id, fazer: "apagar" }} />
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : <p className="pn-erro" style={{ marginBottom: 12 }}>Sem foto: o produto não aparece no site.</p>}
            <EnviarFoto produtoId={p.id} nome={p.nome} />
          </section>
          <section className="pn-cartao">
            <div className="pn-cartao-topo"><h2>Ofertas</h2><Link className="cinza" href={`/painel/ofertas?produto=${p.id}`}>Criar oferta →</Link></div>
            {ofs.length ? (
              <ul className="pn-lista">
                {ofs.map((o) => <li key={o.id}><span>{reais(o.precoCentavos)}{o.titulo ? ` · ${o.titulo}` : ""}</span><span className="cinza">{o.ativo ? (o.fim ? `até ${dataHoraBr(o.fim)}` : "sem fim") : "encerrada"}</span></li>)}
              </ul>
            ) : <p className="pn-vazio">Nenhuma oferta.</p>}
          </section>
          <section className="pn-cartao">
            <h2>Apagar</h2>
            <p className="pn-dica" style={{ marginBottom: 10 }}>Só para produto que nunca entrou em pedido. Se já vendeu, pause.</p>
            <BotaoAcao acao={apagarProduto} texto="Apagar produto" perigo confirmar={`Apagar ${p.nome} e as fotos dele?`} dados={{ id: p.id }} />
          </section>
        </div>
      </div>
    </main>
  );
}
