"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function Sair() {
  const router = useRouter();
  const [saindo, setSaindo] = useState(false);
  return (
    <button type="button" className="entrar" disabled={saindo} onClick={async () => {
      setSaindo(true);
      await authClient.signOut().catch(() => undefined);
      router.replace("/");
      router.refresh();
    }}>{saindo ? "Saindo…" : "Sair"}</button>
  );
}
