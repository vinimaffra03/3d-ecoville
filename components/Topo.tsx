"use client";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { linkZap } from "@/data/contato";
import { authClient } from "@/lib/auth-client";
import { Magnet } from "./Magnet";
import { BotaoTema } from "./Tema";

const ABAS = [
  { href: "/", nome: "Início" },
  { href: "/produtos", nome: "Produtos" },
  { href: "/#ideia", nome: "Sob medida" },
];

export function Topo() {
  const aqui = usePathname();
  const { data: sessao } = authClient.useSession();
  const contaHref = sessao ? "/conta" : "/entrar";
  return (
    <header className="topo">
      <Link className="m" href="/"><img src="/img/logo.png" alt="" width={44} height={44} /><span>3D Ecoville</span></Link>
      <nav aria-label="Páginas">
        {ABAS.map((a) => {
          const on = a.href === aqui;
          return (
            <Link key={a.href} href={a.href} aria-current={on ? "page" : undefined}>
              {on ? <motion.span layoutId="aba" className="marca-aba" transition={{ type: "spring", stiffness: 380, damping: 32 }} /> : null}
              <span>{a.nome}</span>
            </Link>
          );
        })}
      </nav>
      <div className="topo-acoes">
        <BotaoTema />
        <Link className="entrar" href={contaHref} aria-current={aqui === contaHref ? "page" : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="3.6" /><path d="M4.8 20a7.2 7.2 0 0 1 14.4 0" /></svg>
          {sessao ? <><span className="so-largo">Minha conta</span><span className="so-estreito">Conta</span></> : "Entrar"}
        </Link>
        <Magnet><a className="botao topo-zap" href={linkZap("Oi! Vim pelo site da 3D Ecoville e quero um orçamento.")} target="_blank" rel="noopener">WhatsApp</a></Magnet>
      </div>
    </header>
  );
}
