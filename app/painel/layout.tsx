import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./painel.css";

// Painel dos sócios: fora do Google, sempre na hora (nada de cache de página).
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { default: "Painel", template: "%s · Painel 3D Ecoville" },
  robots: { index: false, follow: false },
};

export default function LayoutPainel({ children }: { children: ReactNode }) {
  return <div className="pn">{children}</div>;
}
