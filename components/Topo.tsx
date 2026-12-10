"use client";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSite } from "@/components/ProvedorSite";
import { authClient } from "@/lib/auth-client";
import { Magnet } from "./Magnet";
import { Protege } from "./Protege";
import { BotaoTema } from "./Tema";

const ABAS = [
  { href: "/", nome: "Início" },
  { href: "/produtos", nome: "Produtos" },
  { href: "/#ideia", nome: "Sob medida" },
];

export function Topo() {
  const aqui = usePathname();
  const { zap } = useSite();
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
        <Protege planoB={<LinkConta aqui={aqui} logado={false} />}>
          <BotaoConta aqui={aqui} />
        </Protege>
        <Magnet><a className="botao topo-zap" href={zap("Oi! Vim pelo site da 3D Ecoville e quero um orçamento.")} target="_blank" rel="noopener">WhatsApp</a></Magnet>
      </div>
    </header>
  );
}

function BotaoConta({ aqui }: { aqui: string }) {
  const { data: sessao } = authClient.useSession();
  return <LinkConta aqui={aqui} logado={!!sessao} />;
}

function LinkConta({ aqui, logado }: { aqui: string; logado: boolean }) {
  const href = logado ? "/conta" : "/entrar";
  return (
    <Link className="entrar" href={href} aria-current={aqui === href ? "page" : undefined}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="3.6" /><path d="M4.8 20a7.2 7.2 0 0 1 14.4 0" /></svg>
      {logado ? <><span className="so-largo">Minha conta</span><span className="so-estreito">Conta</span></> : "Entrar"}
    </Link>
  );
}
