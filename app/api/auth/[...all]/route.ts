import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";

const desligado = () => Response.json({ message: "Área de clientes em construção." }, { status: 503 });
const h = auth ? toNextJsHandler(auth) : null;

export const GET = (req: Request) => (h ? h.GET(req) : desligado());
export const POST = (req: Request) => (h ? h.POST(req) : desligado());
