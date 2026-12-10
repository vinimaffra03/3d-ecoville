"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useSite } from "@/components/ProvedorSite";
import type { Duvida } from "@/data/duvidas";
import { Envelope, IconeWhats } from "./Icones";

/**
 * Chat flutuante de atendimento. Roteiro: abertura → tirar uma dúvida (respostas prontas de data/duvidas.ts),
 * WhatsApp ou e-mail. Depois de cada resposta: "resolveu", "outra dúvida" ou "perguntar no WhatsApp".
 * Na página de um produto, a primeira opção é "Quero o <produto>".
 * Nada é enviado daqui: os links abrem o WhatsApp ou o e-mail da pessoa, com a primeira frase escrita.
 */
type Menu = "inicio" | "duvidas" | "depois" | "fim";
type Item =
  | { k: number; tipo: "eles"; texto: string[]; passos?: boolean }
  | { k: number; tipo: "eu"; texto: string }
  | { k: number; tipo: "menu"; menu: Menu; duvida?: Duvida }
  | { k: number; tipo: "digitando" };
type Novo = Item extends infer I ? (I extends Item ? Omit<I, "k"> : never) : never;

const MAX_ITENS = 14;
let seq = 0;
const novo = (i: Novo) => ({ ...i, k: ++seq }) as Item;

function Bolha({ item, hora }: { item: Extract<Item, { tipo: "eles" | "eu" }>; hora: string }) {
  const calmo = useReducedMotion();
  const anima = { initial: calmo ? false : { opacity: 0, y: 10, scale: 0.96 }, animate: { opacity: 1, y: 0, scale: 1 } } as const;
  if (item.tipo === "eu") return <motion.p className="sp-balao sp-meu" {...anima}>{item.texto}<time>{hora}</time></motion.p>;
  return (
    <motion.div className="sp-balao sp-deles" {...anima}>
      {item.passos ? <ol>{item.texto.map((t) => <li key={t}>{t}</li>)}</ol> : item.texto.map((t) => <p key={t}>{t}</p>)}
      <time>{hora}</time>
    </motion.div>
  );
}

function Interrogacao() {
  return (
    <svg className="sp-icone" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M9.6 9.4a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.7" />
      <circle cx="12" cy="17" r=".6" fill="currentColor" />
    </svg>
  );
}

export function Suporte() {
  const calmo = useReducedMotion();
  const caminho = usePathname();
  const [aberto, setAberto] = useState(false);
  const [itens, setItens] = useState<Item[]>([]);
  const [vistas, setVistas] = useState<string[]>([]);
  const [hora, setHora] = useState("");
  const painel = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const conversa = useRef<HTMLDivElement>(null);
  const relogio = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idTitulo = useId();
  const { zap: linkZap, contato: CONTATO, duvidas: DUVIDAS, pecas: PECAS } = useSite();
  const { marca, email, telefone } = CONTATO;
  const produto = caminho?.startsWith("/produtos/") ? PECAS.find((p) => p.id === caminho.split("/")[2]) : undefined;

  const comeca = useCallback(() => {
    setItens([novo({ tipo: "eles", texto: [`Oi, aqui é a ${marca}. Como posso ajudar?`] }), novo({ tipo: "menu", menu: "inicio" })]);
  }, [marca]);

  useEffect(() => {
    setHora(new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }).format(new Date()));
    if (!aberto) return;
    if (!itens.length) comeca();
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setAberto(false); botao.current?.focus(); } };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [aberto, itens.length, comeca]);

  useEffect(() => {
    if (!aberto) return;
    const t = setTimeout(() => painel.current?.querySelector<HTMLElement>(".sp-opcoes button, .sp-opcoes a")?.focus({ preventScroll: true }), calmo ? 0 : 320);
    return () => clearTimeout(t);
  }, [aberto, calmo]);

  useEffect(() => {
    const c = conversa.current;
    if (c) c.scrollTo({ top: c.scrollHeight, behavior: calmo ? "auto" : "smooth" });
  }, [itens, calmo]);

  useEffect(() => () => { if (relogio.current) clearTimeout(relogio.current); }, []);

  /** A pessoa escolhe: o menu vira o balão dela e a resposta chega depois do "digitando…". */
  const responde = (escolha: string, resposta: Novo[]) => {
    setItens((atual) => [...atual.filter((i) => i.tipo !== "menu"), novo({ tipo: "eu", texto: escolha }), novo({ tipo: "digitando" })]);
    if (relogio.current) clearTimeout(relogio.current);
    relogio.current = setTimeout(() => {
      setItens((atual) => {
        const prox = [...atual.filter((i) => i.tipo !== "digitando"), ...resposta.map(novo)];
        return prox.length > MAX_ITENS ? [prox[0], ...prox.slice(prox.length - MAX_ITENS + 1)] : prox;
      });
      requestAnimationFrame(() => { const ops = conversa.current?.querySelectorAll(".sp-opcoes"); ops?.[ops.length - 1]?.querySelector<HTMLElement>("button, a")?.focus({ preventScroll: true }); });
    }, calmo ? 0 : 650);
  };

  const pergunta = (d: Duvida) => {
    setVistas((v) => (v.includes(d.id) ? v : [...v, d.id]));
    responde(d.pergunta, [{ tipo: "eles", texto: d.resposta, passos: d.passos }, { tipo: "menu", menu: "depois", duvida: d }]);
  };
  const fim = (texto: string): Novo[] => [{ tipo: "eles", texto: [texto] }, { tipo: "menu", menu: "fim" }];

  const mailto = `mailto:${email}?subject=${encodeURIComponent(`Orçamento ${marca}`)}&body=${encodeURIComponent(`Olá, equipe ${marca}.\n\n`)}`;
  const naoVistas = DUVIDAS.filter((d) => !vistas.includes(d.id));
  const listaDuvidas = naoVistas.length ? naoVistas : DUVIDAS;

  const menu = (m: Extract<Item, { tipo: "menu" }>) => {
    const anima = { initial: calmo ? false : { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { delay: calmo ? 0 : 0.12 } } as const;
    if (m.menu === "inicio") {
      return (
        <motion.div className="sp-opcoes" role="group" aria-label="Como posso ajudar" {...anima}>
          {produto ? (
            <a href={linkZap(`Oi! Quero o ${produto.nome}. Pode me passar o valor?`)} target="_blank" rel="noopener" onClick={() => responde(`Quero o ${produto.curto}`, fim(`Abrimos o WhatsApp com o ${produto.curto} escrito. Se não abriu, chame no ${telefone}.`))}>
              <IconeWhats />Quero o {produto.curto}
            </a>
          ) : null}
          <button type="button" onClick={() => responde("Tirar uma dúvida", [{ tipo: "eles", texto: ["Claro. Escolha a sua dúvida:"] }, { tipo: "menu", menu: "duvidas" }])}>
            <Interrogacao />Tirar uma dúvida
          </button>
          <a href={linkZap("Oi! Vim pelo site da 3D Ecoville.")} target="_blank" rel="noopener" onClick={() => responde("Atendimento pelo WhatsApp", fim(`Abrimos o WhatsApp. Se não abriu, salve o número ${telefone} e mande um oi.`))}>
            <IconeWhats />Atendimento pelo WhatsApp
          </a>
          <a href={mailto} onClick={() => responde("Enviar e-mail", fim(`Abrimos o seu e-mail. Se não abriu, escreva para ${email}.`))}>
            <Envelope />Enviar e-mail
          </a>
        </motion.div>
      );
    }
    if (m.menu === "duvidas") {
      return (
        <motion.div className="sp-opcoes sp-duvidas" role="group" aria-label="Dúvidas frequentes" {...anima}>
          {listaDuvidas.map((d) => <button key={d.id} type="button" onClick={() => pergunta(d)}>{d.pergunta}</button>)}
        </motion.div>
      );
    }
    if (m.menu === "depois" && m.duvida) {
      const d = m.duvida;
      return (
        <motion.div className="sp-opcoes" role="group" aria-label="E agora?" {...anima}>
          <button type="button" onClick={() => responde("Resolveu, obrigado", fim("Que bom! Se precisar, é só chamar."))}>Resolveu, obrigado</button>
          <button type="button" onClick={() => responde("Ver outra dúvida", [{ tipo: "menu", menu: "duvidas" }])}>Ver outra dúvida</button>
          <a href={linkZap(`Oi! Vim pelo site e tenho uma dúvida: ${d.pergunta}`)} target="_blank" rel="noopener"><IconeWhats />Perguntar no WhatsApp</a>
        </motion.div>
      );
    }
    return (
      <motion.div className="sp-opcoes" role="group" aria-label="Mais opções" {...anima}>
        <Link href="/produtos" onClick={() => setAberto(false)}>Ver os produtos</Link>
        <button type="button" onClick={() => responde("Voltar ao início", [{ tipo: "eles", texto: ["Como posso ajudar?"] }, { tipo: "menu", menu: "inicio" }])}>Voltar ao início</button>
      </motion.div>
    );
  };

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
              {itens.map((i) =>
                i.tipo === "menu" ? <div key={i.k} className="sp-menu">{menu(i)}</div>
                : i.tipo === "digitando" ? <p key={i.k} className="sp-balao sp-deles sp-digitando"><span className="sr">Digitando</span><i /><i /><i /></p>
                : <Bolha key={i.k} item={i} hora={hora} />,
              )}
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
        aria-label={aberto ? "Fechar o atendimento" : "Abrir o atendimento: dúvidas, WhatsApp ou e-mail"}
        onClick={() => setAberto((a) => !a)}
        whileHover={calmo ? undefined : { scale: 1.08, rotate: -6 }}
        whileTap={calmo ? undefined : { scale: 0.92 }}
      >
        <IconeWhats />
      </motion.button>
    </div>
  );
}
