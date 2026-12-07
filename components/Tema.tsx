"use client";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

/**
 * Botão de modo claro/escuro. Sem escolha salva, segue o sistema (o CSS já cuida disso).
 * A escolha vai para localStorage["eco-tema"] e para data-theme no <html>; o script do <head> aplica antes de pintar.
 * O ícone é o círculo meio cheio (contraste), que dá meia volta ao trocar.
 */
type Tema = "light" | "dark";

function atual(): Tema {
  const t = document.documentElement.dataset.theme;
  if (t === "dark" || t === "light") return t;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function BotaoTema() {
  const calmo = useReducedMotion();
  const [tema, setTema] = useState<Tema | null>(null);
  useEffect(() => {
    setTema(atual());
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const muda = () => { if (!document.documentElement.dataset.theme) setTema(mq.matches ? "dark" : "light"); };
    mq.addEventListener("change", muda);
    return () => mq.removeEventListener("change", muda);
  }, []);
  const escuro = tema === "dark";
  const trocar = () => {
    const novo: Tema = escuro ? "light" : "dark";
    document.documentElement.dataset.theme = novo;
    try { localStorage.setItem("eco-tema", novo); } catch { /* sem armazenamento: vale só nesta visita */ }
    setTema(novo);
  };
  return (
    <button type="button" className="tema" onClick={trocar} aria-pressed={escuro} aria-label={escuro ? "Mudar para o modo claro" : "Mudar para o modo escuro"} title={escuro ? "Modo claro" : "Modo escuro"}>
      <motion.svg viewBox="0 0 24 24" aria-hidden="true" animate={{ rotate: escuro ? 180 : 0 }} transition={calmo ? { duration: 0 } : { type: "spring", stiffness: 200, damping: 16 }}>
        <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <motion.path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" initial={false} animate={{ opacity: tema ? 1 : 0 }} />
      </motion.svg>
    </button>
  );
}
