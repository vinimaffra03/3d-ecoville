import { desc, eq, sql } from "drizzle-orm";
import type { Metadata } from "next";
import { BotaoAcao, Form } from "@/components/painel/Form";
import { session, user } from "@/db/schema";
import { exigirSocio } from "@/lib/admin";
import { dataHoraBr } from "@/lib/painel";
import { encerrarSessao, salvarPerfil, senhaDoSocio } from "../../acoes/conta";

export const metadata: Metadata = { title: "Equipe" };

function aparelho(ua: string | null) {
  if (!ua) return "Aparelho desconhecido";
  const so = /iPhone|iPad/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS/.test(ua) ? "Mac" : "Computador";
  const nav = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : /Firefox\//.test(ua) ? "Firefox" : "navegador";
  return `${so} · ${nav}`;
}

export default async function Equipe() {
  const eu = await exigirSocio();
  const [socios, sessoes] = await Promise.all([
    eu.db.select({ id: user.id, nome: user.name, email: user.email, criado: user.createdAt }).from(user).where(sql`${user.role} like '%admin%'`).orderBy(user.name),
    eu.db.select().from(session).where(eq(session.userId, eu.id)).orderBy(desc(session.updatedAt)),
  ]);
  return (
    <main>
      <header className="pn-cab"><div><p className="mono">Equipe</p><h1 className="pn-tit">Sócios e acesso</h1><p className="pn-sub">Cada sócio tem o próprio login. O que cada um faz no painel fica registrado na atividade do Início.</p></div></header>
      <div className="pn-grade">
        <section className="pn-cartao">
          <h2>Meu perfil</h2>
          <Form acao={salvarPerfil} botao="Salvar perfil">
            <label>Nome<input name="nome" defaultValue={eu.nome} required maxLength={80} /></label>
            <label>E-mail de acesso<small>troque o provisório pelo seu e-mail pessoal</small><input type="email" name="email" defaultValue={eu.email} required /></label>
          </Form>
          <p className="pn-dica" style={{ marginTop: 12 }}>Para trocar a senha, use <a href="/painel/senha">Trocar senha</a>.</p>
        </section>
        <section className="pn-cartao">
          <h2>Sócios com acesso</h2>
          <ul className="pn-lista">
            {socios.map((s) => <li key={s.id}><span><b>{s.nome}</b><br /><span className="cinza">{s.email}</span></span>{s.id === eu.id ? <span className="pn-chip neutro">você</span> : <BotaoAcao acao={senhaDoSocio} texto="Senha provisória" dados={{ id: s.id }} confirmar={`Gerar uma senha provisória para ${s.nome}? A senha atual dele para de valer e as sessões abertas são encerradas.`} />}</li>)}
          </ul>
          <p className="pn-dica" style={{ marginTop: 12 }}>Esqueceu a senha? O outro sócio gera uma provisória aqui, e o painel pede uma nova no primeiro acesso.</p>
        </section>
        <section className="pn-cartao">
          <h2>Onde você está conectado</h2>
          <ul className="pn-lista">
            {sessoes.map((s) => (
              <li key={s.id}>
                <span>{aparelho(s.userAgent)}<br /><span className="cinza">desde {dataHoraBr(s.createdAt)}{s.ipAddress ? ` · IP ${s.ipAddress}` : ""}</span></span>
                <BotaoAcao acao={encerrarSessao} texto="Encerrar" dados={{ id: s.id }} confirmar="Encerrar esta sessão? Se for este aparelho, você sai do painel." />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
