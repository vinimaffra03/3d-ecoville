import type { ReactNode } from "react";
import { Navegacao } from "@/components/painel/Navegacao";
import { exigirSocio } from "@/lib/admin";

// Moldura do painel: só para sócios (papel admin) e já com a senha definitiva.
export default async function MolduraPainel({ children }: { children: ReactNode }) {
  const eu = await exigirSocio();
  return (
    <div className="pn-app">
      <Navegacao nome={eu.primeiroNome} />
      <div className="pn-conteudo">{children}</div>
    </div>
  );
}
