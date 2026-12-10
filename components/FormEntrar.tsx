"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useSite } from "@/components/ProvedorSite";
import { authClient } from "@/lib/auth-client";
import { sincronizar } from "./useFavorito";

/**
 * Entrar e criar conta (Better Auth): e-mail e senha, e Google quando as chaves existirem na Vercel.
 * Sem banco ou segredo configurado (ligado = false), a tela mostra o aviso "em construção" e o WhatsApp.
 * "Esqueci a senha" vai para o WhatsApp até existir domínio próprio com envio de e-mail.
 */
type Modo = "entrar" | "criar";

const ERROS: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "E-mail ou senha não conferem.",
  USER_ALREADY_EXISTS: "Esse e-mail já tem conta. Use a aba Entrar.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Esse e-mail já tem conta. Use a aba Entrar.",
  PASSWORD_TOO_SHORT: "A senha precisa de pelo menos 8 caracteres.",
  PASSWORD_TOO_LONG: "A senha é longa demais.",
  INVALID_EMAIL: "Esse e-mail não parece certo.",
};

function traduz(e: { code?: string; status?: number; message?: string } | null | undefined) {
  if (!e) return "Não deu certo. Tente de novo.";
  if (e.status === 429) return "Muitas tentativas. Espere um minuto e tente de novo.";
  if (e.status === 503) return "A área de clientes está em manutenção. Peça pelo WhatsApp.";
  return (e.code && ERROS[e.code]) || "Não deu certo. Confira os dados e tente de novo.";
}

const G = (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="g-ico">
    <path fill="#4285F4" d="M22.5 12.3c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.5c2.1-1.9 3.3-4.7 3.3-8z" />
    <path fill="#34A853" d="M12 23c3 0 5.5-1 7.2-2.7l-3.5-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.2v2.8A11 11 0 0 0 12 23z" />
    <path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7.1H2.2a11 11 0 0 0 0 9.9l3.6-2.8z" />
    <path fill="#EA4335" d="M12 5.4c1.6 0 3 .6 4.2 1.6l3.1-3.1A11 11 0 0 0 2.2 7.1l3.6 2.8C6.7 7.3 9.1 5.4 12 5.4z" />
  </svg>
);

export function FormEntrar({ ligado, google, volta = "/conta", erroInicial, painel = false }: { ligado: boolean; google: boolean; volta?: string; erroInicial?: string; painel?: boolean }) {
  const calmo = useReducedMotion();
  const { zap: linkZap } = useSite();
  const router = useRouter();
  const [modo, setModo] = useState<Modo>("entrar");
  const [erro, setErro] = useState<string | null>(erroInicial ?? null);
  const [esqueci, setEsqueci] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState(false);
  const troca = { initial: calmo ? false : { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -10 }, transition: { duration: 0.2 } } as const;
  const abre = { initial: calmo ? false : { opacity: 0, height: 0 }, animate: { opacity: 1, height: "auto" }, exit: { opacity: 0, height: 0 } } as const;

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!ligado) { setAviso(true); return; }
    const d = new FormData(e.currentTarget);
    const email = String(d.get("email") ?? "").trim();
    const password = String(d.get("senha") ?? "");
    setErro(null);
    setEnviando(true);
    try {
      const r = modo === "entrar"
        ? await authClient.signIn.email({ email, password })
        : await authClient.signUp.email({ email, password, name: String(d.get("nome") ?? "").trim() || email.split("@")[0] });
      if (r.error || !r.data) {
        setEnviando(false);
        setErro(traduz(r.error));
        return;
      }
      await sincronizar(r.data.user.id).catch(() => undefined);
      router.replace(volta);
      router.refresh();
    } catch {
      setEnviando(false);
      setErro("Sem conexão agora. Tente de novo em instantes.");
    }
  };

  const comGoogle = async () => {
    setErro(null);
    setEnviando(true);
    const r = await authClient.signIn.social({ provider: "google", callbackURL: volta, errorCallbackURL: "/entrar?erro=google" }).catch(() => null);
    if (!r || r.error) { setEnviando(false); setErro("Não deu para entrar com o Google agora. Use e-mail e senha."); }
  };

  return (
    <div className="login-caixa">
      {painel ? null : <div className="abas-login" role="tablist" aria-label="Entrar ou criar conta">
        {(["entrar", "criar"] as Modo[]).map((m) => (
          <button key={m} type="button" role="tab" aria-selected={modo === m} onClick={() => { setModo(m); setErro(null); setEsqueci(false); setAviso(false); }}>
            {modo === m ? <motion.span layoutId="aba-login" className="aba-fundo" transition={{ type: "spring", stiffness: 400, damping: 34 }} /> : null}
            <span>{m === "entrar" ? "Entrar" : "Criar conta"}</span>
          </button>
        ))}
      </div>}

      <AnimatePresence mode="wait">
        <motion.form key={modo} onSubmit={enviar} className="campos" {...troca}>
          <h1 className="tit">{painel ? "Painel da 3D Ecoville" : modo === "entrar" ? "Que bom te ver de novo" : "Crie a sua conta"}</h1>
          <p className="login-sub">{painel ? "Entrada dos sócios: use o e-mail e a senha do seu login." : modo === "entrar" ? "Acompanhe seus pedidos e guarde as peças favoritas." : "Leva 1 minuto. Depois é só pedir."}</p>

          {ligado && google && !painel ? (
            <>
              <button type="button" className="botao-google" onClick={comGoogle} disabled={enviando}>{G}Entrar com o Google</button>
              <p className="ou"><span>ou com e-mail</span></p>
            </>
          ) : null}

          {modo === "criar" ? (
            <label className="campo"><span>Seu nome</span><input name="nome" autoComplete="name" required maxLength={80} /></label>
          ) : null}
          <label className="campo"><span>E-mail</span><input name="email" type="email" autoComplete="email" inputMode="email" required maxLength={120} /></label>
          <label className="campo">
            <span>Senha{modo === "criar" ? " (mínimo 8 caracteres)" : ""}</span>
            <input name="senha" type="password" autoComplete={modo === "entrar" ? "current-password" : "new-password"} minLength={8} maxLength={128} required />
          </label>

          {erro ? <p className="erro-login" role="alert">{erro}</p> : null}

          <motion.button className="botao largo" type="submit" disabled={enviando} aria-busy={enviando} whileTap={calmo ? undefined : { scale: 0.97 }}>
            {enviando ? "Um instante…" : modo === "entrar" ? "Entrar" : "Criar conta"}
          </motion.button>
          {modo === "entrar"
            ? <button type="button" className="link-fraco" onClick={() => setEsqueci((v) => !v)} aria-expanded={esqueci}>Esqueci a senha</button>
            : <p className="login-mini">A conta serve para acompanhar pedidos, guardar favoritos, o seu logo e o endereço de entrega.</p>}

          <AnimatePresence>
            {esqueci && painel ? (
              <motion.div key="esqueci-painel" className="aviso-login" role="status" {...abre}>
                <div>
                  <b>Peça uma senha provisória ao outro sócio.</b>
                  <p>No painel, em Equipe, ele gera a senha. No primeiro acesso, o painel pede uma senha nova.</p>
                </div>
              </motion.div>
            ) : null}
            {esqueci && !painel ? (
              <motion.div key="esqueci" className="aviso-login" role="status" {...abre}>
                <div>
                  <b>A gente troca a senha pelo WhatsApp.</b>
                  <p>Mande o e-mail da conta e a gente te ajuda a entrar de novo.</p>
                  <a className="botao" href={linkZap("Oi! Esqueci a senha da minha conta no site da 3D Ecoville. Meu e-mail é: ")} target="_blank" rel="noopener">Chamar no WhatsApp</a>
                </div>
              </motion.div>
            ) : null}
            {aviso ? (
              <motion.div key="aviso" className="aviso-login" role="status" {...abre}>
                <div>
                  <b>A área de clientes ainda está em construção.</b>
                  <p>Nada foi enviado nem guardado. Por enquanto, os pedidos são pelo WhatsApp.</p>
                  <a className="botao" href={linkZap("Oi! Quero fazer um pedido.")} target="_blank" rel="noopener">Pedir pelo WhatsApp</a>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </motion.form>
      </AnimatePresence>
    </div>
  );
}
