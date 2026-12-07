"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState, type FormEvent } from "react";
import { linkZap } from "@/data/contato";

/**
 * Tela de entrar e criar conta, pronta no visual. O login ainda NÃO funciona: nada é enviado nem guardado.
 * Ao enviar, a pessoa vê o aviso e o caminho do WhatsApp. Quando a autenticação existir, ligar no onSubmit.
 */
type Modo = "entrar" | "criar";
type Via = "email" | "whatsapp";

export function FormEntrar() {
  const calmo = useReducedMotion();
  const [modo, setModo] = useState<Modo>("entrar");
  const [via, setVia] = useState<Via>("email");
  const [aviso, setAviso] = useState(false);
  const enviar = (e: FormEvent) => { e.preventDefault(); setAviso(true); };
  const troca = { initial: calmo ? false : { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -10 }, transition: { duration: 0.2 } } as const;

  return (
    <div className="login-caixa">
      <div className="abas-login" role="tablist" aria-label="Entrar ou criar conta">
        {(["entrar", "criar"] as Modo[]).map((m) => (
          <button key={m} type="button" role="tab" aria-selected={modo === m} onClick={() => { setModo(m); setAviso(false); }}>
            {modo === m ? <motion.span layoutId="aba-login" className="aba-fundo" transition={{ type: "spring", stiffness: 400, damping: 34 }} /> : null}
            <span>{m === "entrar" ? "Entrar" : "Criar conta"}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.form key={modo + via} onSubmit={enviar} className="campos" {...troca}>
          <h1 className="tit">{modo === "entrar" ? "Que bom te ver de novo" : "Crie a sua conta"}</h1>
          <p className="login-sub">{modo === "entrar" ? "Acompanhe seus pedidos e guarde as peças favoritas." : "Leva 1 minuto. Depois é só pedir."}</p>

          <div className="via" role="radiogroup" aria-label="Entrar com">
            <button type="button" role="radio" aria-checked={via === "email"} onClick={() => setVia("email")}>E-mail e senha</button>
            <button type="button" role="radio" aria-checked={via === "whatsapp"} onClick={() => setVia("whatsapp")}>Código no WhatsApp</button>
          </div>

          {modo === "criar" ? (
            <label className="campo"><span>Seu nome</span><input name="nome" autoComplete="name" required /></label>
          ) : null}
          {via === "email" ? (
            <>
              <label className="campo"><span>E-mail</span><input name="email" type="email" autoComplete="email" inputMode="email" required /></label>
              <label className="campo"><span>Senha</span><input name="senha" type="password" autoComplete={modo === "entrar" ? "current-password" : "new-password"} minLength={8} required /></label>
            </>
          ) : (
            <label className="campo"><span>WhatsApp com DDD</span><input name="whatsapp" type="tel" autoComplete="tel" inputMode="tel" placeholder="(11) 90000-0000" required /></label>
          )}

          <motion.button className="botao largo" type="submit" whileTap={calmo ? undefined : { scale: 0.97 }}>
            {via === "whatsapp" ? "Receber o código" : modo === "entrar" ? "Entrar" : "Criar conta"}
          </motion.button>
          {modo === "entrar" && via === "email" ? <button type="button" className="link-fraco" onClick={() => setAviso(true)}>Esqueci a senha</button> : null}

          <AnimatePresence>
            {aviso ? (
              <motion.div className="aviso-login" role="status" initial={calmo ? false : { opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}>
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
