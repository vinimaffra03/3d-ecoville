// Checkout integrado da InfinitePay (https://www.infinitepay.io/checkout-documentacao), sem dependência:
// cria o link de pagamento de um pedido e confere um pagamento. O aviso (webhook) não é assinado,
// então o pagamento só entra depois da conferência em /payment_check.

const API = process.env.INFINITEPAY_API || "https://api.checkout.infinitepay.io";

/** order_nsu de cada link: "3e:<código do pedido>:<n>" (n = 1, 2, 3… para sinal, restante etc.). */
export const nsuDoLink = (codigo: string, n: number) => `3e:${codigo}:${n}`;

export function lerNsu(nsu: string | null | undefined): { codigo: string; n: number } | null {
  const m = /^3e:(3E-[A-Z0-9]{4,10}):(\d{1,4})$/.exec(nsu ?? "");
  return m ? { codigo: m[1], n: Number(m[2]) } : null;
}

/** InfiniteTag sem o "$" e sem espaços; vazio quando não parece uma tag. */
export function handleValido(h: string | null | undefined) {
  const t = (h ?? "").trim().replace(/^\$/, "");
  return /^[a-z0-9._-]{2,40}$/i.test(t) ? t : "";
}

export type Aviso = { invoice_slug: string; transaction_nsu: string; order_nsu: string; amount?: number; paid_amount?: number; installments?: number; capture_method?: string; receipt_url?: string };
export type Conferencia = { paid: boolean; amount?: number; paid_amount?: number; installments?: number; capture_method?: string };

const texto = (v: unknown, max = 200) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
const numero = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

/** Lê o corpo do aviso (ou os parâmetros da volta do checkout); qualquer coisa fora do formato → null. */
export function lerAviso(b: unknown): Aviso | null {
  if (!b || typeof b !== "object") return null;
  const o = b as Record<string, unknown>;
  const invoice_slug = texto(o.invoice_slug ?? o.slug, 120);
  const transaction_nsu = texto(o.transaction_nsu, 120);
  const order_nsu = texto(o.order_nsu, 120);
  if (!invoice_slug || !transaction_nsu || !order_nsu || !lerNsu(order_nsu)) return null;
  const recibo = texto(o.receipt_url, 400);
  return {
    invoice_slug, transaction_nsu, order_nsu,
    amount: numero(o.amount), paid_amount: numero(o.paid_amount), installments: numero(o.installments),
    capture_method: texto(o.capture_method, 30),
    receipt_url: recibo && /^https:\/\//.test(recibo) ? recibo : undefined,
  };
}

async function chamar(caminho: string, corpo: unknown, f: typeof fetch = fetch): Promise<Record<string, unknown>> {
  const r = await f(`${API}${caminho}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(15000) });
  const t = await r.text();
  if (!r.ok) throw new Error(`InfinitePay ${caminho}: HTTP ${r.status} ${t.slice(0, 160)}`);
  return JSON.parse(t) as Record<string, unknown>;
}

/** Link de pagamento (Pix ou cartão) com um item só: "Pedido 3E-XXXX · sinal". */
export async function criarLink(o: { handle: string; nsu: string; valorCentavos: number; descricao: string; site: string; volta: string }, f?: typeof fetch) {
  const site = o.site.replace(/\/$/, "");
  const r = await chamar("/links", {
    handle: o.handle,
    items: [{ description: o.descricao.slice(0, 120), price: o.valorCentavos, quantity: 1 }],
    order_nsu: o.nsu,
    redirect_url: `${site}${o.volta}`,
    webhook_url: `${site}/api/infinitepay`,
  }, f);
  const url = texto(r.url, 500);
  if (!url || !/^https:\/\//.test(url)) throw new Error("InfinitePay /links: resposta sem url");
  return url;
}

/** Confere na InfinitePay se o pagamento existe e foi pago (a fonte da verdade). */
export async function conferir(handle: string, a: Pick<Aviso, "order_nsu" | "transaction_nsu" | "invoice_slug">, f?: typeof fetch): Promise<Conferencia> {
  const r = await chamar("/payment_check", { handle, order_nsu: a.order_nsu, transaction_nsu: a.transaction_nsu, slug: a.invoice_slug }, f);
  return { paid: r.paid === true && r.success !== false, amount: numero(r.amount), paid_amount: numero(r.paid_amount), installments: numero(r.installments), capture_method: texto(r.capture_method, 30) };
}

/** Forma do pagamento a partir do capture_method ("pix", "credit_card"…). */
export const formaDoMetodo = (m: string | undefined) => (m && /pix/i.test(m) ? "pix" : m && /card|credit|debit/i.test(m) ? "cartao" : "link");
