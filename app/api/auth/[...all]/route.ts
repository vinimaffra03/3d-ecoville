import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";

// Sem banco ou segredo configurado: a checagem de sessão (Topo e coração, em toda página) responde "ninguém logado",
// sem erro no console; o resto responde 503 e a tela de entrar mostra "em construção".
const desligado = (req: Request) =>
  new URL(req.url).pathname.endsWith("/get-session")
    ? Response.json(null)
    : Response.json({ message: "Área de clientes em construção." }, { status: 503 });
const h = auth ? toNextJsHandler(auth) : null;

export const GET = (req: Request) => (h ? h.GET(req) : desligado(req));
export const POST = (req: Request) => (h ? h.POST(req) : desligado(req));
