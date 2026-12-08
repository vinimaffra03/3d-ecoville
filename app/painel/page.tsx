import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LinhaPedido } from "@/components/conta/LinhaPedido";
import { endereco, logo, pedido, user } from "@/db/schema";
import { ehDono, sessao } from "@/lib/auth";
import { db } from "@/lib/db";

// Painel do dono: todos os pedidos, com troca de status e valor. Só para os e-mails da variável DONOS.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Painel de pedidos", robots: { index: false, follow: false } };

export default async function Painel() {
  const s = await sessao();
  if (!s || !db || !ehDono(s.user.email)) notFound();
  const [linhas, logos] = await Promise.all([
    db.select({ p: pedido, nome: user.name, email: user.email, telefone: endereco.telefone, cidade: endereco.cidade })
      .from(pedido).innerJoin(user, eq(user.id, pedido.userId)).leftJoin(endereco, eq(endereco.userId, pedido.userId))
      .orderBy(desc(pedido.criadoEm)).limit(200),
    db.select({ id: logo.id, userId: logo.userId, nome: logo.nome }).from(logo),
  ]);
  return (
    <main className="minha-conta painel">
      <header className="conta-topo">
        <div>
          <p className="mono">Painel do dono</p>
          <h1 className="tit">Pedidos</h1>
          <p className="conta-email">{linhas.length} {linhas.length === 1 ? "pedido" : "pedidos"} · mais novos primeiro</p>
        </div>
      </header>
      {linhas.length ? (
        <ul className="pedidos">
          {linhas.map(({ p, ...c }) => (
            <LinhaPedido
              key={p.codigo}
              pedido={{ codigo: p.codigo, itens: p.itens, status: p.status, valorCentavos: p.valorCentavos, criadoEm: p.criadoEm.toISOString() }}
              cliente={{ nome: c.nome, email: c.email, telefone: c.telefone, cidade: c.cidade }}
              logos={logos.filter((l) => l.userId === p.userId).map((l) => ({ id: l.id, nome: l.nome }))}
            />
          ))}
        </ul>
      ) : (
        <div className="conta-vazio"><b>Nenhum pedido ainda</b><p>Os pedidos aparecem aqui quando um cliente com conta toca em “Comprar agora”.</p></div>
      )}
    </main>
  );
}
