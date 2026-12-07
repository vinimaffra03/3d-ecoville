// ===== Configuração: preencha aqui =====
const CONTATO = {
  whatsapp: "",   // só números, com DDI e DDD. Ex.: "5541999999999". Vazio = os botões levam à seção "Chama no WhatsApp".
  instagram: "",  // sem @. Ex.: "3decoville"
};
// ========================================

// Ícones próprios (traço de 1,8). Uso: <i data-ico="lata"></i>
const ICO = {
  lata: '<path d="M7 4h10v16H7z"/><path d="M7 7h10M7 17h10"/>',
  camadas: '<path d="M12 4l8 4-8 4-8-4z"/><path d="M4 12l8 4 8-4"/><path d="M4 16l8 4 8-4"/>',
  cores: '<circle cx="9" cy="12" r="5"/><circle cx="15" cy="12" r="5"/>',
  regua: '<path d="M3 15l12-12 6 6-12 12z"/><path d="M7 11l2 2M10 8l2 2M13 5l2 2"/>',
  logo: '<path d="M4 6h16v12H4z"/><path d="M8 14l3-4 2 3 1-1 2 2"/>',
  alca: '<path d="M6 5h9v14H6z"/><path d="M15 8h2a2 2 0 012 2v4a2 2 0 01-2 2h-2"/>',
};
document.querySelectorAll("i[data-ico]").forEach((i) => (i.outerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICO[i.dataset.ico]}</svg>`));

// Links do WhatsApp com mensagem pronta
const linkZap = (msg) => (CONTATO.whatsapp ? `https://wa.me/${CONTATO.whatsapp}?text=${encodeURIComponent(msg)}` : "#pedir");
const atualizaZap = (a) => { a.href = linkZap(a.dataset.msg); if (CONTATO.whatsapp) { a.target = "_blank"; a.rel = "noopener"; } };
document.querySelectorAll("a.zap").forEach(atualizaZap);
if (CONTATO.instagram) document.getElementById("contato").innerHTML = `<a href="https://instagram.com/${CONTATO.instagram}" target="_blank" rel="noopener">@${CONTATO.instagram}</a>`;

// Aro pontilhado girando em volta de cada carretel
document.querySelectorAll(".disco").forEach((d) => { const a = document.createElement("div"); a.className = "aro"; d.prepend(a); });

// Texto em círculo em volta das fotos da seção "Manda a ideia"
document.querySelectorAll("[data-circulo]").forEach((el, i) => {
  const r = +el.dataset.r, s = r * 2 + 60, R = r + 14, id = "circ" + i;
  el.innerHTML = `<svg class="circulo-txt" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" style="left:-30px;top:-30px;transform:rotate(${el.dataset.rot || 0}deg)" aria-hidden="true">
    <defs><path id="${id}" d="M ${s / 2} ${s / 2} m -${R} 0 a ${R} ${R} 0 1 1 ${2 * R} 0 a ${R} ${R} 0 1 1 -${2 * R} 0"/></defs>
    <text><textPath href="#${id}">${el.dataset.circulo}</textPath></text></svg>`;
});

// Vitrine: a peça do meio cresce; setas, clique na peça do lado e setas do teclado giram a fila
const vitrine = (() => {
  const sec = document.getElementById("vitrine"), t = sec.querySelector(".trilho"), info = sec.querySelector(".info");
  const pedir = document.getElementById("pedir-peca");
  const calma = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const meio = () => Math.floor(t.children.length / 2);
  const marca = () => {
    [...t.children].forEach((el, i) => el.classList.toggle("meio", i === meio()));
    const c = t.children[meio()];
    info.querySelector("b").textContent = c.dataset.nome;
    info.querySelector("p").textContent = c.dataset.desc;
    pedir.dataset.msg = `Oi! Quero um orçamento: ${c.dataset.nome}.`; atualizaZap(pedir);
  };
  const passo = (dir) => { if (dir > 0) t.appendChild(t.firstElementChild); else t.prepend(t.lastElementChild); };
  let ocupado = false;
  const gira = (dir) => {
    if (ocupado) return;
    if (calma) { passo(dir); marca(); return; }
    ocupado = true;
    t.animate([{ transform: "none", opacity: 1 }, { transform: `translateX(${-dir * 50}px)`, opacity: .2 }], { duration: 150, easing: "ease-in" }).onfinish = () => {
      passo(dir); marca();
      t.animate([{ transform: `translateX(${dir * 50}px)`, opacity: .2 }, { transform: "none", opacity: 1 }], { duration: 240, easing: "cubic-bezier(.2,.8,.2,1)" }).onfinish = () => (ocupado = false);
    };
  };
  const vaiPara = (id) => {
    const i = [...t.children].findIndex((el) => el.dataset.id === id);
    if (i < 0) return;
    const d = i - meio();
    for (let k = 0; k < Math.abs(d); k++) passo(Math.sign(d));
    marca();
  };
  sec.querySelector('[aria-label="Peça anterior"]').addEventListener("click", () => gira(-1));
  sec.querySelector('[aria-label="Próxima peça"]').addEventListener("click", () => gira(1));
  t.addEventListener("click", (e) => { const el = e.target.closest(".item"); if (!el) return; const i = [...t.children].indexOf(el); if (i !== meio()) gira(i > meio() ? 1 : -1); });
  sec.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") gira(1); if (e.key === "ArrowLeft") gira(-1); });
  sec.tabIndex = -1;
  marca();
  return { vaiPara };
})();

// Links que levam a uma peça da vitrine (cartões e o botão "Ver" do seletor)
document.addEventListener("click", (e) => { const a = e.target.closest("a[data-ir]"); if (a) vitrine.vaiPara(a.dataset.ir); });

// Seletor "Preciso de uma peça pra…"
{
  const r = document.getElementById("resposta"), ver = document.getElementById("ver-peca");
  const bs = document.querySelectorAll(".ops button");
  bs.forEach((b) => b.addEventListener("click", () => {
    bs.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    ver.dataset.ir = b.dataset.ir;
    r.style.opacity = 0; setTimeout(() => { r.textContent = b.dataset.r; r.style.opacity = 1; }, 150);
  }));
}
