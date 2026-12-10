import { desc, eq, or, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AreaConta } from "@/components/conta/AreaConta";
import { Sair } from "@/components/conta/Sair";
import { linkZap } from "@/data/contato";
import { endereco, favorito, logo, pedido } from "@/db/schema";
import { authLigado, ehAdmin, sessao } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Minha conta", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ aba?: string }> };

export default async function Conta({ searchParams }: Props) {
  if (!authLigado || !db) {
    return (
      <main className="minha-conta">
        <section className="conta-vazia">
          <p className="mono">Minha conta</p>
          <h1 className="tit">Área de clientes em construção</h1>
          <p>Por enquanto, os pedidos são pelo WhatsApp.</p>
          <a className="botao" href={linkZap("Oi! Quero fazer um pedido.")} target="_blank" rel="noopener">Pedir pelo WhatsApp</a>
        </section>
      </main>
    );
  }
  const s = await sessao();
  if (!s) redirect("/entrar?volta=/conta");
  const uid = s.user.id;
  const [pedidos, favs, logos, [end]] = await Promise.all([
    // pedidos da conta e os lançados pelo painel na ficha ligada a ela (cliente do WhatsApp que criou conta depois)
    db.select().from(pedido).where(or(eq(pedido.userId, uid), sql`${pedido.clienteId} in (select id from cliente where user_id = ${uid})`)).orderBy(desc(pedido.criadoEm)).limit(50),
    db.select({ p: favorito.pecaId }).from(favorito).where(eq(favorito.userId, uid)),
    db.select({ id: logo.id, nome: logo.nome, tipo: logo.tipo, tamanho: logo.tamanho, criadoEm: logo.criadoEm }).from(logo).where(eq(logo.userId, uid)).orderBy(desc(logo.criadoEm)),
    db.select().from(endereco).where(eq(endereco.userId, uid)).limit(1),
  ]);
  const { aba } = await searchParams;
  const primeiro = s.user.name.split(" ")[0] || "você";

  return (
    <main className="minha-conta">
      <header className="conta-topo">
        <div>
          <p className="mono">Minha conta</p>
          <h1 className="tit">Oi, {primeiro}</h1>
          <p className="conta-email">{s.user.email}</p>
        </div>
        <div className="conta-topo-acoes">
          {ehAdmin(s.user) ? <Link className="entrar" href="/painel">Painel</Link> : null}
          <Sair />
        </div>
      </header>
      <AreaConta
        abaInicial={aba}
        pedidos={pedidos.map((p) => ({ codigo: p.codigo, itens: p.itens, status: p.status, valorCentavos: p.valorCentavos, criadoEm: p.criadoEm.toISOString() }))}
        favoritos={favs.map((f) => f.p)}
        logos={logos.map((l) => ({ ...l, criadoEm: l.criadoEm.toISOString() }))}
        endereco={end ? { nome: end.nome, telefone: end.telefone, cep: end.cep, rua: end.rua, numero: end.numero, complemento: end.complemento ?? "", bairro: end.bairro, cidade: end.cidade, uf: end.uf } : null}
        nome={s.user.name}
        trocarSenha={Boolean((s.user as { trocarSenha?: boolean | null }).trocarSenha)}
      />
    </main>
  );
}
