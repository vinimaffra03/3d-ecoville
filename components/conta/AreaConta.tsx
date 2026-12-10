"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { apagarLogo, salvarEndereco, trocarMinhaSenha, type Resposta } from "@/app/acoes";
import { GradeProdutos } from "@/components/GradeProdutos";
import { useListaFavoritos } from "@/components/useFavorito";
import { useSite } from "@/components/ProvedorSite";
import type { ItemPedido, Status } from "@/db/schema";
import { NOME_STATUS, dataCurta, reaisDeCentavos } from "@/lib/pedidos";

type Pedido = { codigo: string; itens: ItemPedido[]; status: Status; valorCentavos: number | null; criadoEm: string };
type Logo = { id: number; nome: string; tipo: string; tamanho: number; criadoEm: string };
type Endereco = { nome: string; telefone: string; cep: string; rua: string; numero: string; complemento: string; bairro: string; cidade: string; uf: string };

const ABAS = [
  { id: "pedidos", nome: "Pedidos" },
  { id: "favoritos", nome: "Favoritos" },
  { id: "logo", nome: "Meu logo" },
  { id: "entrega", nome: "Entrega" },
  { id: "senha", nome: "Senha" },
] as const;
type Aba = (typeof ABAS)[number]["id"];

export function AreaConta(p: { abaInicial?: string; pedidos: Pedido[]; favoritos: string[]; logos: Logo[]; endereco: Endereco | null; nome: string; trocarSenha?: boolean }) {
  const calmo = useReducedMotion();
  const [aba, setAba] = useState<Aba>(p.trocarSenha ? "senha" : ABAS.some((a) => a.id === p.abaInicial) ? (p.abaInicial as Aba) : "pedidos");
  const favs = useListaFavoritos(p.favoritos);
  const conta: Record<Aba, number | null> = { pedidos: p.pedidos.length, favoritos: favs.length, logo: p.logos.length, entrega: null, senha: null };
  const muda = (a: Aba) => {
    setAba(a);
    try { history.replaceState(null, "", a === "pedidos" ? "/conta" : `/conta?aba=${a}`); } catch { /* sem história */ }
  };
  const teclas = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    const prox = ABAS[(i + d + ABAS.length) % ABAS.length].id;
    muda(prox);
    document.getElementById(`aba-${prox}`)?.focus();
  };

  return (
    <>
      <div className="conta-abas" role="tablist" aria-label="Minha conta">
        {ABAS.map((a, i) => (
          <button key={a.id} id={`aba-${a.id}`} type="button" role="tab" aria-selected={aba === a.id} aria-controls={`painel-${a.id}`} tabIndex={aba === a.id ? 0 : -1} onClick={() => muda(a.id)} onKeyDown={(e) => teclas(e, i)}>
            {aba === a.id ? <motion.span layoutId="aba-conta" className="aba-fundo" transition={{ type: "spring", stiffness: 400, damping: 34 }} /> : null}
            <span>{a.nome}{conta[a.id] ? <i className="conta-n">{conta[a.id]}</i> : null}</span>
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait">
        <motion.section key={aba} id={`painel-${aba}`} role="tabpanel" aria-labelledby={`aba-${aba}`} className="conta-painel" initial={calmo ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          {aba === "pedidos" ? <Pedidos lista={p.pedidos} /> : null}
          {aba === "favoritos" ? <Favoritos ids={favs} /> : null}
          {aba === "logo" ? <Logos lista={p.logos} /> : null}
          {aba === "entrega" ? <Entrega atual={p.endereco} nome={p.nome} /> : null}
          {aba === "senha" ? <Senha provisoria={Boolean(p.trocarSenha)} /> : null}
        </motion.section>
      </AnimatePresence>
    </>
  );
}

function Vazio({ titulo, texto, children }: { titulo: string; texto: string; children?: React.ReactNode }) {
  return (
    <div className="conta-vazio">
      <b>{titulo}</b>
      <p>{texto}</p>
      {children}
    </div>
  );
}

function Pedidos({ lista }: { lista: Pedido[] }) {
  const { zap: linkZap } = useSite();
  if (!lista.length) {
    return (
      <Vazio titulo="Nenhum pedido ainda" texto="Com a conta aberta, o “Comprar agora” de cada produto guarda o pedido aqui, com o código e o andamento.">
        <Link className="botao" href="/produtos">Ver os produtos</Link>
      </Vazio>
    );
  }
  return (
    <ul className="pedidos">
      {lista.map((x) => (
        <li key={x.codigo} className="pedido">
          <div className="pedido-topo">
            <span className="mono pedido-cod">{x.codigo}</span>
            <span className={`status st-${x.status}`}>{NOME_STATUS[x.status]}</span>
          </div>
          {x.itens.map((i) => (
            <p key={i.peca + (i.cor ?? "")} className="pedido-item">
              <Link href={`/produtos/${i.peca}`}>{i.titulo}</Link>
              <span>{[i.cor ? `Cor: ${i.cor}` : null, `${i.qtd} ${i.qtd > 1 ? "unidades" : "unidade"}`].filter(Boolean).join(" · ")}</span>
            </p>
          ))}
          <div className="pedido-rodape">
            <span>Feito em {dataCurta(x.criadoEm)}{x.valorCentavos != null ? ` · ${reaisDeCentavos(x.valorCentavos)}` : ""}</span>
            <span className="pedido-links">
              <Link href={`/conta/pedido/${x.codigo}`}>Ver pedido</Link>
              <a href={linkZap(`Oi! Quero falar sobre o pedido ${x.codigo}.`)} target="_blank" rel="noopener">Falar sobre este pedido</a>
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Favoritos({ ids }: { ids: string[] }) {
  const { pecas: PECAS } = useSite();
  const pecas = PECAS.filter((x) => ids.includes(x.id));
  if (!pecas.length) {
    return (
      <Vazio titulo="Nenhum favorito ainda" texto="Toque no coração de um produto para guardar aqui. Fica salvo na sua conta, em qualquer aparelho.">
        <Link className="botao" href="/produtos">Ver os produtos</Link>
      </Vazio>
    );
  }
  return <GradeProdutos pecas={pecas} filtros={false} />;
}

const kb = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

function Logos({ lista }: { lista: Logo[] }) {
  const router = useRouter();
  const campo = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<Resposta | null>(null);
  const [enviando, setEnviando] = useState(false);
  const envia = async (e: ChangeEvent<HTMLInputElement>) => {
    const arq = e.target.files?.[0];
    e.target.value = "";
    if (!arq) return;
    if (arq.size > 2 * 1024 * 1024) { setMsg({ ok: false, msg: "O arquivo passa de 2 MB. Mande uma versão menor ou pelo WhatsApp." }); return; }
    setEnviando(true);
    setMsg(null);
    const f = new FormData();
    f.append("arquivo", arq);
    try {
      const r = await fetch("/api/logo", { method: "POST", body: f });
      const j = await r.json().catch(() => ({ msg: "Não deu certo. Tente de novo." }));
      setMsg({ ok: r.ok, msg: j.msg });
      if (r.ok) router.refresh();
    } catch {
      setMsg({ ok: false, msg: "Sem conexão agora. Tente de novo." });
    }
    setEnviando(false);
  };
  const apaga = async (id: number) => {
    if (!confirm("Apagar este arquivo?")) return;
    await apagarLogo(id);
    router.refresh();
  };
  return (
    <div className="logos">
      <div className="logo-envio">
        <div>
          <b>Guarde o seu logo para os pedidos personalizados</b>
          <p>PNG, JPG, SVG ou PDF, até 2 MB. A gente usa o arquivo daqui quando você pedir uma peça com o logo.</p>
        </div>
        <label className={`botao${enviando ? " ocupado" : ""}`}>
          {enviando ? "Enviando…" : "Enviar arquivo"}
          <input ref={campo} className="sr" type="file" accept=".png,.jpg,.jpeg,.svg,.pdf,image/png,image/jpeg,image/svg+xml,application/pdf" onChange={envia} disabled={enviando} />
        </label>
      </div>
      {msg ? <p className={msg.ok ? "ok-conta" : "erro-login"} role={msg.ok ? "status" : "alert"}>{msg.msg}</p> : null}
      {lista.length ? (
        <ul className="logo-lista">
          {lista.map((l) => (
            <li key={l.id}>
              <a className="logo-vista" href={`/api/logo/${l.id}`} target="_blank" rel="noopener" aria-label={`Abrir ${l.nome}`}>
                {l.tipo === "application/pdf" ? <span className="mono">PDF</span> : <img src={`/api/logo/${l.id}`} alt="" loading="lazy" />}
              </a>
              <div className="logo-info">
                <b>{l.nome}</b>
                <span>{kb(l.tamanho)} · {dataCurta(l.criadoEm)}</span>
              </div>
              <button type="button" className="link-fraco" onClick={() => apaga(l.id)}>Apagar</button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function Entrega({ atual, nome }: { atual: Endereco | null; nome: string }) {
  // onSubmit em vez de action: o React limpa o formulário depois de uma action, e num erro a pessoa perderia o que digitou.
  const router = useRouter();
  const [estado, setEstado] = useState<Resposta | null>(null);
  const [salvando, setSalvando] = useState(false);
  const salva = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSalvando(true);
    const r = await salvarEndereco(null, new FormData(e.currentTarget)).catch(() => ({ ok: false, msg: "Sem conexão agora. Tente de novo." }));
    setEstado(r);
    setSalvando(false);
    if (r.ok) router.refresh();
  };
  const form = useRef<HTMLFormElement>(null);
  const [cepMsg, setCepMsg] = useState<string | null>(null);
  const v = atual ?? { nome, telefone: "", cep: "", rua: "", numero: "", complemento: "", bairro: "", cidade: "", uf: "" };
  const buscaCep = async (cep: string) => {
    const n = cep.replace(/\D/g, "");
    if (n.length !== 8) return;
    setCepMsg("Buscando o endereço…");
    try {
      const r = await fetch(`https://viacep.com.br/ws/${n}/json/`);
      const j = await r.json();
      if (j.erro) { setCepMsg("CEP não encontrado. Preencha à mão."); return; }
      const f = form.current!;
      const poe = (k: string, val: string) => { const el = f.elements.namedItem(k) as HTMLInputElement | null; if (el && val) el.value = val; };
      poe("rua", j.logradouro); poe("bairro", j.bairro); poe("cidade", j.localidade); poe("uf", j.uf);
      setCepMsg(null);
      (f.elements.namedItem("numero") as HTMLInputElement | null)?.focus();
    } catch {
      setCepMsg("Não deu para buscar o CEP agora. Preencha à mão.");
    }
  };
  const mascaraCep = (e: FormEvent<HTMLInputElement>) => {
    const el = e.currentTarget;
    const n = el.value.replace(/\D/g, "").slice(0, 8);
    el.value = n.length > 5 ? `${n.slice(0, 5)}-${n.slice(5)}` : n;
    if (n.length === 8) buscaCep(n);
  };
  useEffect(() => { if (estado?.ok) form.current?.querySelector<HTMLElement>(".ok-conta")?.focus(); }, [estado]);
  return (
    <form ref={form} onSubmit={salva} className="entrega">
      <p className="entrega-nota">Entregamos em Curitiba e região com frete grátis, ou você retira no Ecoville. Fora disso, a gente combina pelo WhatsApp.</p>
      <div className="entrega-grade">
        <label className="campo larga"><span>Nome de quem recebe</span><input name="nome" defaultValue={v.nome} autoComplete="name" required maxLength={120} /></label>
        <label className="campo"><span>Telefone com DDD</span><input name="telefone" defaultValue={v.telefone} type="tel" inputMode="tel" autoComplete="tel" required maxLength={30} /></label>
        <label className="campo"><span>CEP</span><input name="cep" defaultValue={v.cep ? `${v.cep.slice(0, 5)}-${v.cep.slice(5)}` : ""} inputMode="numeric" autoComplete="postal-code" required maxLength={9} onInput={mascaraCep} aria-describedby="cep-msg" /></label>
        <p id="cep-msg" className="cep-msg" aria-live="polite">{cepMsg}</p>
        <label className="campo larga"><span>Rua</span><input name="rua" defaultValue={v.rua} autoComplete="address-line1" required maxLength={120} /></label>
        <label className="campo"><span>Número</span><input name="numero" defaultValue={v.numero} inputMode="text" required maxLength={20} /></label>
        <label className="campo"><span>Complemento (opcional)</span><input name="complemento" defaultValue={v.complemento} autoComplete="address-line2" maxLength={120} /></label>
        <label className="campo"><span>Bairro</span><input name="bairro" defaultValue={v.bairro} required maxLength={120} /></label>
        <label className="campo"><span>Cidade</span><input name="cidade" defaultValue={v.cidade} autoComplete="address-level2" required maxLength={120} /></label>
        <label className="campo"><span>UF</span><input name="uf" defaultValue={v.uf} autoComplete="address-level1" required maxLength={2} minLength={2} /></label>
      </div>
      {estado ? <p className={estado.ok ? "ok-conta" : "erro-login"} role={estado.ok ? "status" : "alert"} tabIndex={-1}>{estado.msg}</p> : null}
      <button className="botao" type="submit" disabled={salvando}>{salvando ? "Salvando…" : atual ? "Atualizar endereço" : "Salvar endereço"}</button>
    </form>
  );
}

function Senha({ provisoria }: { provisoria: boolean }) {
  const [estado, setEstado] = useState<Resposta | null>(null);
  const [salvando, setSalvando] = useState(false);
  const router = useRouter();
  const salva = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = e.currentTarget;
    setSalvando(true);
    const r = await trocarMinhaSenha(null, new FormData(f)).catch(() => ({ ok: false, msg: "Sem conexão agora. Tente de novo." }));
    setEstado(r);
    setSalvando(false);
    if (r.ok) { f.reset(); router.refresh(); }
  };
  return (
    <form onSubmit={salva} className="entrega">
      <p className="entrega-nota">{provisoria ? "Você entrou com uma senha provisória, enviada pela 3D Ecoville. Troque agora por uma só sua." : "Troque a senha de acesso ao site. As outras sessões abertas são encerradas."}</p>
      <div className="entrega-grade">
        <label className="campo larga"><span>Senha atual{provisoria ? " (a provisória)" : ""}</span><input name="atual" type="password" autoComplete="current-password" required /></label>
        <label className="campo"><span>Senha nova (8 ou mais caracteres)</span><input name="nova" type="password" autoComplete="new-password" minLength={8} required /></label>
        <label className="campo"><span>Repita a senha nova</span><input name="confirma" type="password" autoComplete="new-password" minLength={8} required /></label>
      </div>
      {estado ? <p className={estado.ok ? "ok-conta" : "erro-login"} role={estado.ok ? "status" : "alert"}>{estado.msg}</p> : null}
      <button className="botao" type="submit" disabled={salvando}>{salvando ? "Salvando…" : "Trocar senha"}</button>
    </form>
  );
}
