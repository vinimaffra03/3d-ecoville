"use client";
import { motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import { useState, type MouseEvent } from "react";
import { criarPedido, verCupom } from "@/app/acoes";
import { authClient } from "@/lib/auth-client";
import { useSite } from "@/components/ProvedorSite";
import type { Ficha } from "@/data/produtos";
import { Caminhao } from "./Icones";
import { useFavorito } from "./useFavorito";

// Bloco de compra no formato do Mercado Livre: tags verdes, preço, parcelas, cor, quantidade e os dois botões.
// Só fatos: sem nota, "vendidos", "mais vendido", desconto ou prazo inventados.
const reais = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const Ico = {
  cartao: <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M3 10h18M7 15h4" /></svg>,
  camadas: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4 3 8.5 12 13l9-4.5L12 4zM3 12.5 12 17l9-4.5M3 16.5 12 21l9-4.5" /></svg>,
  logo: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9L12 3z" /></svg>,
  conversa: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4V5z" /></svg>,
  local: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.4" /></svg>,
};

type Oferta = { de: number; titulo: string; fim: string | null } | null | undefined;

const diaMes = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });

export function Compra({ f, foto, oferta, lote, prazo }: {
  f: Ficha; foto: { src: string; w: number; h: number }; oferta?: Oferta; lote?: { preco: number; min: number } | null; prazo?: string | null;
}) {
  const calmo = useReducedMotion();
  const { zap: linkZap, contato: CONTATO, vendas } = useSite();
  const PARCELAS = { max: vendas.parcelasMax, semJuros: vendas.semJuros };
  const FRETE_GRATIS = vendas.freteGratis;
  const [cor, setCor] = useState(0);
  const [qtd, setQtd] = useState(1);
  const [fav, alternaFav] = useFavorito(f.id);
  const [copiado, setCopiado] = useState(false);
  const { data: sessao } = authClient.useSession();
  const [cupom, setCupom] = useState("");
  const [cupomRes, setCupomRes] = useState<{ ok: boolean; msg: string } | null>(null);
  const [conferindo, setConferindo] = useState(false);
  const aplicar = async () => {
    setConferindo(true);
    try { setCupomRes(await verCupom(cupom, { peca: f.id, cor: f.cores[cor]?.nome, qtd })); }
    catch { setCupomRes({ ok: false, msg: "Confirmamos o cupom no WhatsApp." }); }
    setConferindo(false);
  };

  const corNome = f.cores[cor]?.nome;
  const cupomOk = cupomRes?.ok ? cupom.trim().toUpperCase() : "";
  const resumo = `${f.titulo}${corNome ? ` · Cor: ${corNome}` : ""} · Quantidade: ${qtd}${cupom.trim() ? ` · Cupom: ${cupom.trim().toUpperCase()}` : ""}`;
  const comprar = linkZap(`Oi! Quero comprar pelo site da 3D Ecoville: ${resumo}. Pode me passar o valor e o link de pagamento?`);
  const pedir = linkZap(f.personalizavel ? `Oi! Quero o ${f.titulo} com o meu logo (${qtd} un.). Vou mandar a arte por aqui.` : `Oi! Tenho uma dúvida sobre o ${f.titulo}.`);
  const parcela = f.preco && PARCELAS.max > 1 ? f.preco / PARCELAS.max : null;

  // Com login, "Comprar agora" grava o pedido (orçamento) e manda o código junto no WhatsApp.
  // A aba abre na hora do toque (sem bloqueio de pop-up) e recebe o endereço quando o código chega.
  const compraLogado = async (e: MouseEvent<HTMLAnchorElement>) => {
    if (!sessao) return;
    e.preventDefault();
    const aba = window.open("", "_blank");
    let link = comprar;
    try {
      const codigo = await criarPedido({ peca: f.id, cor: corNome, qtd }, cupomOk || undefined);
      if (codigo) link = linkZap(`Oi! Pedido ${codigo} pelo site da 3D Ecoville: ${resumo}. Pode me passar o valor e o link de pagamento?`);
    } catch { /* sem banco: segue a mensagem sem código */ }
    if (aba) { aba.opener = null; aba.location.href = link; } else location.href = link;
  };
  const compartilha = async () => {
    try { await navigator.clipboard.writeText(location.href); setCopiado(true); setTimeout(() => setCopiado(false), 2200); } catch { /* sem área de transferência */ }
  };

  const preco = f.preco ? (
    <div className="cp-preco">
      {oferta && oferta.de > f.preco ? (
        <span className="cp-de"><s>R$ {reais(oferta.de)}</s> <b>{Math.round((1 - f.preco / oferta.de) * 100)}% OFF</b>{oferta.titulo ? ` · ${oferta.titulo}` : ""}</span>
      ) : null}
      <span className="cp-valor">R$ {reais(f.preco)}</span>
      {oferta?.fim ? <span className="cp-sub">Oferta até {diaMes(oferta.fim)}</span> : null}
      {lote ? <span className="cp-lote">R$ {reais(lote.preco)} cada a partir de {lote.min} peças</span> : null}
    </div>
  ) : (
    <div className="cp-preco"><span className="cp-valor consulta">Sob consulta</span><span className="cp-sub">Orçamento na hora pelo WhatsApp</span></div>
  );
  const linhaParcela = PARCELAS.max > 1 ? <p className="cp-parcela">em até {PARCELAS.max}x{parcela ? ` de R$ ${reais(parcela)}` : ""} {PARCELAS.semJuros ? "sem juros" : "no cartão de crédito"}</p> : null;

  return (
    <>
      <div className="cp-info">
        <div className="cp-linha-topo">
          <span className="cp-estado">Novo <i>|</i> Feito sob encomenda</span>
          <div className="cp-acoes">
            <button type="button" className="cp-ico-bot" onClick={compartilha} aria-label="Copiar o link deste produto">{copiado ? "Link copiado" : "Compartilhar"}</button>
            <motion.button type="button" className="cp-fav" aria-pressed={fav} aria-label={fav ? "Tirar dos favoritos" : "Guardar nos favoritos"} onClick={alternaFav} whileTap={calmo ? undefined : { scale: 0.8 }}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill={fav ? "currentColor" : "none"} /></svg>
            </motion.button>
          </div>
        </div>
        <div className="cp-tags">
          <span className="tag-verde">FEITO EM CURITIBA</span>
          {f.personalizavel ? <span className="tag-latao">COM O SEU LOGO</span> : null}
          <span className="cp-cat">Impressão 3D sob medida</span>
        </div>
        <h1 className="cp-titulo">{f.titulo}</h1>
        <p className="cp-chamada">{f.chamada}</p>
        {preco}
        {linhaParcela}
        <a className="cp-link" href="#pagamento">Ver os meios de pagamento</a>

        {f.cores.length ? (
          <div className="cp-cores">
            <p>Cor: <b>{corNome}</b></p>
            <div className="cp-cores-ops" role="radiogroup" aria-label="Cor">
              {f.cores.map((c, k) => (
                <button key={c.nome} type="button" role="radio" aria-checked={k === cor} aria-label={c.nome} className="cp-cor" onClick={() => setCor(k)} style={{ background: c.hex }}>
                  <Image src={foto.src} alt="" width={foto.w} height={foto.h} sizes="44px" draggable={false} />
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <h2 className="cp-h">O que você precisa saber sobre este produto</h2>
        <ul className="cp-destaques">{f.destaques.map((d) => <li key={d}>{d}</li>)}</ul>
        <a className="cp-link" href="#caracteristicas">Ver características</a>
      </div>

      <aside className="cp-caixa" aria-label="Comprar">
        {FRETE_GRATIS ? <span className="tag-verde grande"><Caminhao />FRETE GRÁTIS</span> : null}
        <p className="cp-verde">Entrega combinada pelo WhatsApp</p>
        <p className="cp-cinza">ou retirada combinada no Ecoville, Curitiba</p>
        <div className="cp-sep" />
        <p className="cp-forte">Feito sob encomenda</p>
        <p className="cp-cinza">A gente imprime depois do pedido, na cor que você escolher.{prazo ? ` Prazo: ${prazo}.` : ""}</p>
        <label className="cp-qtd">
          Quantidade:
          <select value={qtd} onChange={(e) => setQtd(Number(e.target.value))}>
            {Array.from({ length: 10 }, (_, k) => <option key={k + 1} value={k + 1}>{k + 1} {k ? "unidades" : "unidade"}</option>)}
          </select>
        </label>
        <p className="cp-cinza peq">Mais de 10? Preço de lote no WhatsApp.</p>
        {f.preco ? (
          <details className="cp-cupom">
            <summary>Tem cupom?</summary>
            <div>
              <input value={cupom} onChange={(e) => { setCupom(e.target.value); setCupomRes(null); }} aria-label="Cupom de desconto" placeholder="Código" maxLength={40} />
              <button type="button" onClick={aplicar} disabled={!cupom.trim() || conferindo}>{conferindo ? "…" : "Aplicar"}</button>
            </div>
            {cupomRes ? <p className={cupomRes.ok ? "ok" : "erro"} role="status">{cupomRes.msg}{cupomRes.ok && !sessao ? " Entre na sua conta para o desconto já sair no pedido, ou mande o código no WhatsApp." : ""}</p> : null}
          </details>
        ) : null}
        <a className="cp-comprar" href={comprar} target="_blank" rel="noopener" onClick={compraLogado}>Comprar agora</a>
        <a className="cp-pedir" href={pedir} target="_blank" rel="noopener">{f.personalizavel ? "Mandar meu logo no WhatsApp" : "Tirar dúvida no WhatsApp"}</a>
        <p className="cp-cinza peq centro">Você confirma cor, valor e entrega no WhatsApp e recebe o link de pagamento.</p>
        <div className="cp-sep" />
        <p className="cp-vendedor">Vendido por <a href={CONTATO.instagram} target="_blank" rel="noopener">3D Ecoville</a></p>
        <p className="cp-cinza peq">Fábrica em Curitiba - PR · {CONTATO.arroba}</p>
        <ul className="cp-confianca">
          {PARCELAS.max > 1 ? <li>{Ico.cartao}<span><b>Em até {PARCELAS.max}x</b> no cartão de crédito.</span></li> : null}
          <li>{Ico.camadas}<span><b>Impresso aqui</b>, camada por camada, na hora do seu pedido.</span></li>
          {f.personalizavel ? <li>{Ico.logo}<span><b>Personalize</b> com o seu logo, nome ou time.</span></li> : null}
          <li>{Ico.conversa}<span><b>Fala direto</b> com quem imprime, sem robô.</span></li>
        </ul>
        {f.mock ? <p className="cp-mock">Medidas e material de exemplo: confirmamos tudo no pedido.</p> : null}
      </aside>

      <div className="cp-barra" aria-hidden="false">
        <div><b>{f.preco ? `R$ ${reais(f.preco)}` : "Sob consulta"}</b>{PARCELAS.max > 1 ? <span>em até {PARCELAS.max}x no cartão</span> : null}</div>
        <a className="cp-comprar" href={comprar} target="_blank" rel="noopener" onClick={compraLogado}>Comprar agora</a>
      </div>
    </>
  );
}
