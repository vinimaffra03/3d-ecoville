"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import { CONTATO, linkZap } from "@/data/contato";
import { Envelope, IconeWhats } from "./Icones";

/**
 * Botão flutuante de suporte (porte do Viaja Bem, em verde): abre um chat no visual do site com 2 caminhos,
 * e-mail ou WhatsApp. Nada é enviado daqui: os botões abrem o e-mail ou o WhatsApp da pessoa, com a primeira frase escrita.
 */
type Escolha = "email" | "whatsapp";

export function Suporte() {
  const calmo = useReducedMotion();
  const [aberto, setAberto] = useState(false);
  const [escolha, setEscolha] = useState<Escolha | null>(null);
  const [hora, setHora] = useState("");
  const painel = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const conversa = useRef<HTMLDivElement>(null);
  const idTitulo = useId();
  const { marca, email, telefone } = CONTATO;

  useEffect(() => {
    setHora(new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }).format(new Date()));
    if (!aberto) return;
    painel.current?.querySelector<HTMLElement>("a, button")?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setAberto(false); botao.current?.focus(); } };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [aberto]);

  useEffect(() => { if (escolha && conversa.current) conversa.current.scrollTop = conversa.current.scrollHeight; }, [escolha]);

  const mailto = `mailto:${email}?subject=${encodeURIComponent(`Orçamento ${marca}`)}&body=${encodeURIComponent(`Olá, equipe ${marca}.\n\n`)}`;
  const balao = { initial: calmo ? false : { opacity: 0, y: 10, scale: 0.96 }, animate: { opacity: 1, y: 0, scale: 1 } } as const;

  return (
    <div className="sp">
      <AnimatePresence>
        {aberto ? (
          <motion.div
            key="painel"
            className="sp-painel"
            ref={painel}
            role="dialog"
            aria-modal="false"
            aria-labelledby={idTitulo}
            initial={calmo ? false : { opacity: 0, scale: 0.6, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={calmo ? { opacity: 0 } : { opacity: 0, scale: 0.7, y: 24 }}
            transition={{ type: "spring", stiffness: 340, damping: 28 }}
          >
            <header className="sp-topo">
              <img src="/img/logo.png" width={40} height={40} alt="" />
              <span className="sp-quem"><b id={idTitulo}>{marca}</b><small>Atendimento</small></span>
              <button type="button" className="sp-fechar" aria-label="Fechar o atendimento" onClick={() => { setAberto(false); botao.current?.focus(); }}>
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
              </button>
            </header>
            <div className="sp-conversa" ref={conversa} aria-live="polite">
              <motion.p className="sp-balao sp-deles" {...balao} transition={{ delay: 0.15 }}>
                Oi, aqui é a {marca}. Quer orçamento de uma peça, uma peça com o seu logo ou tirar uma dúvida? Escolha como prefere falar com a gente.
                <time>{hora}</time>
              </motion.p>
              <motion.div className="sp-opcoes" role="group" aria-label="Como falar com a gente" {...balao} transition={{ delay: 0.35 }}>
                <a href={mailto} onClick={() => setEscolha("email")}><Envelope />Enviar e-mail</a>
                <a href={linkZap("Oi! Vim pelo site da 3D Ecoville.")} target="_blank" rel="noopener" onClick={() => setEscolha("whatsapp")}><IconeWhats />Atendimento pelo WhatsApp</a>
              </motion.div>
              {escolha ? (
                <>
                  <motion.p className="sp-balao sp-meu" {...balao}>{escolha === "email" ? "Enviar e-mail" : "Atendimento pelo WhatsApp"}<time>{hora}</time></motion.p>
                  <motion.p className="sp-balao sp-deles" {...balao} transition={{ delay: 0.25 }}>
                    {escolha === "email" ? <>Abrimos o seu e-mail. Se não abriu, escreva para <b className="sp-quebra">{email}</b></> : <>Abrimos o WhatsApp. Se não abriu, salve o número <b>{telefone}</b> e mande um oi.</>}
                    <time>{hora}</time>
                  </motion.p>
                </>
              ) : null}
            </div>
            <p className="sp-rodape">WhatsApp {telefone} · {email}</p>
          </motion.div>
        ) : null}
      </AnimatePresence>
      <motion.button
        ref={botao}
        type="button"
        className="sp-botao"
        aria-expanded={aberto}
        aria-label={aberto ? "Fechar o atendimento" : "Abrir o atendimento: e-mail ou WhatsApp"}
        onClick={() => setAberto((a) => !a)}
        whileHover={calmo ? undefined : { scale: 1.08, rotate: -6 }}
        whileTap={calmo ? undefined : { scale: 0.92 }}
      >
        <IconeWhats />
      </motion.button>
    </div>
  );
}
