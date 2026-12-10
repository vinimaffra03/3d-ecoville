import Link from "next/link";

/** Faixa de aviso no topo do site (ligada no painel, em Ofertas). */
export function FaixaAviso({ texto, link }: { texto: string; link: string }) {
  const interno = link.startsWith("/");
  return (
    <div className="faixa-aviso" role="note">
      <span>{texto}</span>
      {link ? (interno ? <Link href={link}>Ver</Link> : <a href={link} target="_blank" rel="noopener">Ver</a>) : null}
    </div>
  );
}
