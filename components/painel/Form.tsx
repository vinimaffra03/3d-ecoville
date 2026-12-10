"use client";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { Resultado } from "@/lib/admin";

type Acao = (antes: Resultado | null, f: FormData) => Promise<Resultado>;

/**
 * Formulário do painel: manda para a ação do servidor, mostra a resposta embaixo do botão
 * e atualiza a tela (ou vai para `volta`) quando salva.
 */
export function Form({ acao, children, botao = "Salvar", className, limpar = false, perigo = false, confirmar }: {
  acao: Acao; children?: ReactNode; botao?: string; className?: string; limpar?: boolean; perigo?: boolean; confirmar?: string;
}) {
  const [res, enviar] = useActionState<Resultado | null, FormData>(acao, null);
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!res?.ok) return;
    if (res.volta) router.push(res.volta);
    else router.refresh();
    if (limpar) ref.current?.reset();
  }, [res, router, limpar]);
  return (
    <form
      ref={ref}
      action={enviar}
      className={className ? `pn-form ${className}` : "pn-form"}
      onSubmit={confirmar ? (e) => { if (!window.confirm(confirmar)) e.preventDefault(); } : undefined}
    >
      {children}
      <div className="pn-form-pe">
        <Enviar texto={botao} perigo={perigo} />
        {res ? <p className={res.ok ? "pn-ok" : "pn-erro"} role={res.ok ? "status" : "alert"}>{res.msg}</p> : null}
      </div>
    </form>
  );
}

function Enviar({ texto, perigo }: { texto: string; perigo: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button className={perigo ? "pn-botao perigo" : "pn-botao"} type="submit" disabled={pending} aria-busy={pending}>
      {pending ? "Salvando…" : texto}
    </button>
  );
}

/** Botão pequeno que roda uma ação sem campos (ex.: "Desfazer baixa"). */
export function BotaoAcao({ acao, texto, perigo = false, confirmar, dados }: {
  acao: Acao; texto: string; perigo?: boolean; confirmar?: string; dados?: Record<string, string | number>;
}) {
  return (
    <Form acao={acao} botao={texto} perigo={perigo} confirmar={confirmar} className="pn-form-mini">
      {dados ? Object.entries(dados).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />) : null}
    </Form>
  );
}
