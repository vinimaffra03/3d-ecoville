"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const LADO_MAX = 2000;
const BYTES_MAX = 1_450_000;

type Pronta = { blob: Blob; url: string; w: number; h: number };

/** Lê a foto, reduz para no máximo 2000 px e (se pedido) apaga o fundo liso que encosta nas bordas. */
async function preparar(arq: File, tirarFundo: boolean, tolerancia: number): Promise<Pronta> {
  const bmp = await createImageBitmap(arq);
  let escala = Math.min(1, LADO_MAX / Math.max(bmp.width, bmp.height));
  for (let tentativa = 0; tentativa < 6; tentativa++) {
    const w = Math.max(1, Math.round(bmp.width * escala));
    const h = Math.max(1, Math.round(bmp.height * escala));
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const cx = cv.getContext("2d", { willReadFrequently: true })!;
    cx.drawImage(bmp, 0, 0, w, h);
    if (tirarFundo) apagarFundo(cx, w, h, tolerancia);
    for (const q of [0.88, 0.8, 0.7, 0.6]) {
      const blob = await new Promise<Blob | null>((r) => cv.toBlob(r, "image/webp", q));
      if (blob && blob.type === "image/webp" && blob.size <= BYTES_MAX) return { blob, url: URL.createObjectURL(blob), w, h };
      if (blob && blob.type !== "image/webp") {
        // navegador sem webp: PNG com fundo transparente, JPG sem
        const alt = await new Promise<Blob | null>((r) => cv.toBlob(r, tirarFundo ? "image/png" : "image/jpeg", q));
        if (alt && alt.size <= BYTES_MAX) return { blob: alt, url: URL.createObjectURL(alt), w, h };
        break;
      }
    }
    escala *= 0.8;
  }
  throw new Error("A foto ficou grande demais mesmo reduzida. Tente outra.");
}

/** Pinta de transparente o fundo parecido com a cor dos cantos, a partir das bordas (não fura a peça). */
function apagarFundo(cx: CanvasRenderingContext2D, w: number, h: number, tol: number) {
  const img = cx.getImageData(0, 0, w, h);
  const d = img.data;
  const cantos = [0, w - 1, (h - 1) * w, h * w - 1].map((i) => [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]);
  const ref = [0, 1, 2].map((k) => cantos.reduce((s, c) => s + c[k], 0) / 4);
  const perto = (i: number) => {
    const o = i * 4;
    const dr = d[o] - ref[0], dg = d[o + 1] - ref[1], db = d[o + 2] - ref[2];
    return Math.sqrt(dr * dr + dg * dg + db * db) <= tol;
  };
  const visto = new Uint8Array(w * h);
  const fila: number[] = [];
  for (let x = 0; x < w; x++) fila.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) fila.push(y * w, y * w + w - 1);
  while (fila.length) {
    const i = fila.pop()!;
    if (visto[i]) continue;
    visto[i] = 1;
    if (!perto(i)) continue;
    d[i * 4 + 3] = 0;
    const x = i % w, y = (i - x) / w;
    if (x > 0) fila.push(i - 1);
    if (x < w - 1) fila.push(i + 1);
    if (y > 0) fila.push(i - w);
    if (y < h - 1) fila.push(i + w);
  }
  cx.putImageData(img, 0, 0);
}

export function EnviarFoto({ produtoId, nome }: { produtoId: string; nome: string }) {
  const router = useRouter();
  const [arq, setArq] = useState<File | null>(null);
  const [original, setOriginal] = useState<string | null>(null);
  const [pronta, setPronta] = useState<Pronta | null>(null);
  const [tirar, setTirar] = useState(false);
  const [tol, setTol] = useState(42);
  const [legenda, setLegenda] = useState("");
  const [estado, setEstado] = useState<{ ok: boolean; msg: string } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!arq) return;
    let vivo = true;
    preparar(arq, tirar, tol)
      .then((p) => { if (vivo) setPronta((antes) => { if (antes) URL.revokeObjectURL(antes.url); return p; }); })
      .catch((e: Error) => vivo && setEstado({ ok: false, msg: e.message }));
    return () => { vivo = false; };
  }, [arq, tirar, tol]);

  const escolher = (f: File | undefined) => {
    setEstado(null);
    setPronta(null);
    if (!f) return;
    if (!f.type.startsWith("image/")) return setEstado({ ok: false, msg: "Escolha um arquivo de imagem (JPG, PNG ou WebP)." });
    if (original) URL.revokeObjectURL(original);
    setOriginal(URL.createObjectURL(f));
    setArq(f);
  };

  const enviar = async () => {
    if (!pronta) return;
    setEnviando(true);
    const fd = new FormData();
    const ext = pronta.blob.type.split("/")[1] ?? "webp";
    fd.set("foto", new File([pronta.blob], `foto.${ext}`, { type: pronta.blob.type }));
    fd.set("produtoId", produtoId);
    fd.set("w", String(pronta.w));
    fd.set("h", String(pronta.h));
    fd.set("legenda", legenda);
    const r = await fetch("/api/painel/foto", { method: "POST", body: fd }).then((x) => x.json()).catch(() => ({ ok: false, msg: "Sem conexão. Tente de novo." }));
    setEnviando(false);
    setEstado(r);
    if (r.ok) {
      setArq(null);
      setPronta(null);
      setOriginal(null);
      setLegenda("");
      if (input.current) input.current.value = "";
      router.refresh();
    }
  };

  return (
    <div className="pn-form" style={{ gap: 12 }}>
      <label>Nova foto<small>JPG, PNG ou WebP. Reduzimos para até 2000 px antes de enviar.</small>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => escolher(e.target.files?.[0])} />
      </label>
      {arq ? (
        <>
          <label className="marcar"><input type="checkbox" checked={tirar} onChange={(e) => setTirar(e.target.checked)} /> Tirar o fundo liso (foto em fundo branco ou de uma cor só)</label>
          {tirar ? <label>Força<small>aumente se sobrar fundo; diminua se comer a peça</small><input type="range" min={12} max={110} value={tol} onChange={(e) => setTol(Number(e.target.value))} /></label> : null}
          <div className="pn-previa">
            <figure>{original ? <img src={original} alt="Foto original" /> : null}<figcaption>Original</figcaption></figure>
            <figure>{pronta ? <img src={pronta.url} alt="Como vai ficar no site" /> : <div className="pn-vazio">Preparando…</div>}<figcaption>{pronta ? `Como vai ficar · ${pronta.w}×${pronta.h} · ${Math.round(pronta.blob.size / 1024)} KB` : ""}</figcaption></figure>
          </div>
          <label>Legenda<small>descreve a foto (ajuda no Google e em leitores de tela)</small><input value={legenda} onChange={(e) => setLegenda(e.target.value)} maxLength={160} placeholder={`${nome}, peça impressa em 3D`} /></label>
        </>
      ) : null}
      <div className="pn-form-pe">
        <button type="button" className="pn-botao" disabled={!pronta || enviando} aria-busy={enviando} onClick={enviar}>{enviando ? "Enviando…" : "Enviar foto"}</button>
        {estado ? <p className={estado.ok ? "pn-ok" : "pn-erro"} role={estado.ok ? "status" : "alert"}>{estado.msg}</p> : null}
      </div>
    </div>
  );
}
