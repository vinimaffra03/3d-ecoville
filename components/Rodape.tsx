import Link from "next/link";
import type { Contato } from "@/lib/loja";
import { Envelope, IconeWhats } from "./Icones";

function IconeInsta() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9">
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.2" cy="6.8" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function IconeMapa() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round">
      <path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" />
      <circle cx="12" cy="10" r="2.4" />
    </svg>
  );
}

export function Rodape({ contato: CONTATO }: { contato: Contato }) {
  const linkZap = (msg: string) => `https://wa.me/${CONTATO.whatsapp}?text=${encodeURIComponent(msg)}`;
  return (
    <footer className="rodape-site">
      <div className="rod-marca">
        <img src="/img/logo.png" alt="3D Ecoville" width={56} height={56} />
        <div>
          <b>3D Ecoville</b>
          <span>Impressão 3D em Curitiba, sob medida.</span>
          <Link className="rod-local" href="/impressao-3d-curitiba">Impressão 3D em Curitiba</Link>
          <span className="mono rod-gcode">; feito camada por camada</span>
        </div>
      </div>
      <div className="rod-bloco">
        <span className="rod-rot mono">Fábrica no Ecoville · retirada combinada</span>
        <address>{CONTATO.endereco.split(" · ").map((l) => <span key={l}>{l}</span>)}</address>
        <a className="rod-link" href={CONTATO.mapa} target="_blank" rel="noopener"><IconeMapa />Ver no mapa</a>
      </div>
      <div className="rod-bloco">
        <span className="rod-rot mono">Fale com a gente</span>
        <a className="rod-link" href={linkZap("Oi! Vim pelo site da 3D Ecoville.")} target="_blank" rel="noopener"><IconeWhats className="rod-ico" />{CONTATO.telefone}</a>
        <a className="rod-link" href={`mailto:${CONTATO.email}`}><Envelope />{CONTATO.email}</a>
      </div>
      <div className="rod-bloco">
        <span className="rod-rot mono">Siga</span>
        <a className="insta" href={CONTATO.instagram} target="_blank" rel="noopener" aria-label="Instagram da 3D Ecoville"><IconeInsta /></a>
        <span className="rod-arroba">{CONTATO.arroba}</span>
      </div>
    </footer>
  );
}
