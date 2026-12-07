import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

export const alt = "3D Ecoville: impressão 3D em Curitiba";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Imagem que aparece quando o link é compartilhado (WhatsApp, Instagram, Google).
export default async function Imagem() {
  const logo = await readFile(path.join(process.cwd(), "public/img/logo.png"));
  const src = `data:image/png;base64,${logo.toString("base64")}`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#1E3F26", color: "#fff", padding: 72, alignItems: "center", gap: 56 }}>
        <img src={src} width={300} height={300} style={{ borderRadius: 150 }} alt="" />
        <div style={{ display: "flex", flexDirection: "column", gap: 18, width: 700 }}>
          <div style={{ fontSize: 30, color: "#B9EA8F", letterSpacing: 2 }}>3D ECOVILLE · CURITIBA - PR</div>
          <div style={{ fontSize: 72, fontWeight: 800, lineHeight: 1.04 }}>Impressão 3D em Curitiba</div>
          <div style={{ fontSize: 32, color: "#CFE0D2" }}>Peças sob medida e brindes com o seu logo</div>
          <div style={{ display: "flex", marginTop: 10, height: 12, width: 460, background: "repeating-linear-gradient(90deg, #EFBF3A 0 14px, transparent 14px 22px)" }} />
        </div>
      </div>
    ),
    size,
  );
}
