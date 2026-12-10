import type { Metadata } from "next";
import Link from "next/link";
import { Form } from "@/components/painel/Form";
import { exigirSocio } from "@/lib/admin";
import { trocarSenha } from "../acoes/conta";

export const metadata: Metadata = { title: "Trocar senha" };

export default async function Senha() {
  const eu = await exigirSocio("/painel/senha", { permitirTroca: true });
  return (
    <main className="pn-solo">
      <section className="pn-cartao">
        <p className="mono pn-dica" style={{ textTransform: "uppercase", letterSpacing: ".08em" }}>Painel 3D Ecoville</p>
        <h1 className="pn-tit" style={{ margin: "6px 0 8px" }}>{eu.trocarSenha ? `Bem-vindo, ${eu.primeiroNome}` : "Trocar senha"}</h1>
        <p className="pn-sub" style={{ marginBottom: 18 }}>
          {eu.trocarSenha
            ? "Antes de começar, troque a senha provisória por uma só sua. Use pelo menos 10 caracteres."
            : "Use pelo menos 10 caracteres. Os outros aparelhos saem da conta."}
        </p>
        <Form acao={trocarSenha} botao="Trocar senha">
          <label>Senha atual{eu.trocarSenha ? <small>a provisória que você recebeu</small> : null}<input type="password" name="atual" required autoComplete="current-password" /></label>
          <label>Senha nova<input type="password" name="nova" required minLength={10} autoComplete="new-password" /></label>
          <label>Repita a senha nova<input type="password" name="confirma" required minLength={10} autoComplete="new-password" /></label>
        </Form>
        {!eu.trocarSenha ? <p style={{ marginTop: 16 }}><Link className="cinza" href="/painel">← Voltar ao painel</Link></p> : null}
      </section>
    </main>
  );
}
