const LETRAS = "abcdefghjkmnpqrstuvwxyz23456789";

/** Senha provisória fácil de ditar no WhatsApp: xxxx-xxxx-xxxx, sem letras que se confundem. */
export function senhaProvisoria() {
  const b = crypto.getRandomValues(new Uint8Array(12));
  const s = Array.from(b, (x) => LETRAS[x % LETRAS.length]).join("");
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
}
