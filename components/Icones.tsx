// Ícones próprios (traço de 1,8).
const P: Record<string, string> = {
  lata: "M7 4h10v16H7z M7 7h10M7 17h10",
  camadas: "M12 4l8 4-8 4-8-4z M4 12l8 4 8-4 M4 16l8 4 8-4",
  cores: "M4 12a5 5 0 1 0 10 0a5 5 0 1 0 -10 0 M10 12a5 5 0 1 0 10 0a5 5 0 1 0 -10 0",
  regua: "M3 15l12-12 6 6-12 12z M7 11l2 2M10 8l2 2M13 5l2 2",
  logo: "M4 6h16v12H4z M8 14l3-4 2 3 1-1 2 2",
  alca: "M6 5h9v14H6z M15 8h2a2 2 0 012 2v4a2 2 0 01-2 2h-2",
};
export function Icone({ nome }: { nome: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={P[nome] ?? P.camadas} />
    </svg>
  );
}
export const ICONE_FATO = ["camadas", "cores", "regua", "logo", "lata", "alca"];

export function IconeWhats({ className = "sp-icone" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.5a9.5 9.5 0 0 0-8.2 14.3L2.5 21.5l4.8-1.3A9.5 9.5 0 1 0 12 2.5z" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
      <path d="M8.7 7.3c.2-.4.4-.4.7-.4h.6c.2 0 .4 0 .6.5l.8 1.9c.1.2.1.4 0 .6l-.5.6c-.1.2-.2.3 0 .6.5.9 1.2 1.6 2.1 2.1.3.2.5.1.6 0l.6-.7c.2-.2.4-.2.6-.1l1.8.9c.3.1.4.3.4.5 0 .5-.2 1.4-1.1 1.8-.7.3-1.7.4-3.2-.3a9 9 0 0 1-4.2-4c-.7-1.4-.6-2.6-.3-3.3z" fill="currentColor" />
    </svg>
  );
}
export function Envelope() {
  return (
    <svg className="sp-icone" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="5.5" width="18" height="13" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.9" />
      <path d="M4 7l8 6 8-6" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
    </svg>
  );
}
export function Caminhao() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
      <path d="M2.5 6.5h11v9h-11z M13.5 9.5h4l3 3v3h-7z" />
      <circle cx="6.5" cy="17" r="1.8" fill="var(--cartao)" />
      <circle cx="17" cy="17" r="1.8" fill="var(--cartao)" />
    </svg>
  );
}
