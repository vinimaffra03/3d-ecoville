"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";

// Ícones de traço, desenhados para o painel (24×24).
const I: Record<string, string> = {
  inicio: "M4 11.5 12 5l8 6.5V20h-5.5v-5h-5v5H4z",
  pedidos: "M6 4h12v16H6zM9 8h6M9 12h6M9 16h4",
  clientes: "M9 11a3.2 3.2 0 1 0 0-6.4A3.2 3.2 0 0 0 9 11zm-5.5 9a5.5 5.5 0 0 1 11 0M16.5 10.5a2.6 2.6 0 1 0 0-5.2M17.5 14.5a4.6 4.6 0 0 1 3 4.5",
  produtos: "M12 3.5 20 8v8l-8 4.5L4 16V8zM4 8l8 4.5L20 8M12 12.5V20",
  ofertas: "M4 12.5V5h7.5L20 13.5 13.5 20zM8.2 8.2h.01",
  cupons: "M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4zM14 7v10",
  estoque: "M4 9h16v11H4zM6 9V5h12v4M10 13h4",
  financeiro: "M4 18h16M6 15V10M10 15V7M14 15v-4M18 15V5",
  relatorios: "M5 19V5M5 19h14M9 15l3-4 3 2 4-6",
  infos: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 7.5h.01",
  equipe: "M8 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2.5 20a5.5 5.5 0 0 1 11 0M10.5 20a5.5 5.5 0 0 1 11 0",
  mais: "M5 12h.01M12 12h.01M19 12h.01",
};

export function Icone({ nome }: { nome: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={I[nome] ?? I.infos} />
    </svg>
  );
}

const ITENS = [
  { href: "/painel", nome: "Início", ico: "inicio", celular: true },
  { href: "/painel/pedidos", nome: "Pedidos", ico: "pedidos", celular: true },
  { href: "/painel/clientes", nome: "Clientes", ico: "clientes", celular: true },
  { href: "/painel/produtos", nome: "Produtos", ico: "produtos", celular: false },
  { href: "/painel/ofertas", nome: "Ofertas", ico: "ofertas", celular: false },
  { href: "/painel/cupons", nome: "Cupons", ico: "cupons", celular: false },
  { href: "/painel/estoque", nome: "Estoque", ico: "estoque", celular: true },
  { href: "/painel/financeiro", nome: "Financeiro", ico: "financeiro", celular: false },
  { href: "/painel/relatorios", nome: "Relatórios", ico: "relatorios", celular: false },
  { href: "/painel/infos", nome: "Infos do site", ico: "infos", celular: false },
  { href: "/painel/equipe", nome: "Equipe", ico: "equipe", celular: false },
];

const ativo = (aqui: string, href: string) => (href === "/painel" ? aqui === href : aqui === href || aqui.startsWith(href + "/"));

export function Navegacao({ nome }: { nome: string }) {
  const aqui = usePathname() ?? "/painel";
  const [mais, setMais] = useState(false);
  useEffect(() => setMais(false), [aqui]);
  const sair = async () => {
    await authClient.signOut().catch(() => null);
    window.location.href = "/entrar?volta=/painel";
  };
  return (
    <>
      <aside className="pn-lado" aria-label="Painel">
        <Link className="pn-marca" href="/painel"><img src="/img/logo.png" alt="" width={36} height={36} /><span>Painel<b>3D Ecoville</b></span></Link>
        <nav>
          {ITENS.map((i) => (
            <Link key={i.href} href={i.href} aria-current={ativo(aqui, i.href) ? "page" : undefined}><Icone nome={i.ico} />{i.nome}</Link>
          ))}
        </nav>
        <div className="pn-quem">
          <span className="mono">Entrou como</span>
          <b>{nome}</b>
          <div><Link href="/painel/senha">Trocar senha</Link><button type="button" onClick={sair}>Sair</button></div>
          <Link className="pn-ver-site" href="/" target="_blank">Ver o site ↗</Link>
        </div>
      </aside>

      <nav className="pn-baixo" aria-label="Painel (celular)">
        {ITENS.filter((i) => i.celular).map((i) => (
          <Link key={i.href} href={i.href} aria-current={ativo(aqui, i.href) ? "page" : undefined}><Icone nome={i.ico} /><span>{i.nome}</span></Link>
        ))}
        <button type="button" aria-expanded={mais} aria-controls="pn-mais" onClick={() => setMais((m) => !m)}><Icone nome="mais" /><span>Mais</span></button>
      </nav>
      {mais ? (
        <div className="pn-mais" id="pn-mais" role="dialog" aria-label="Mais áreas do painel">
          {ITENS.filter((i) => !i.celular).map((i) => (
            <Link key={i.href} href={i.href} aria-current={ativo(aqui, i.href) ? "page" : undefined}><Icone nome={i.ico} />{i.nome}</Link>
          ))}
          <Link href="/painel/senha"><Icone nome="equipe" />Trocar senha</Link>
          <button type="button" onClick={sair}>Sair ({nome})</button>
        </div>
      ) : null}
    </>
  );
}
