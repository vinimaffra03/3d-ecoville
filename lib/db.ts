import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "@/db/schema";

// Banco no Neon pelo driver HTTP. Sem DATABASE_URL (ex.: a Vercel ainda sem a variável), db fica null
// e o site mostra a área de clientes como "em construção", com o WhatsApp.
const url = process.env.DATABASE_URL;
export const db = url ? drizzle(neon(url), { schema }) : null;
export type Db = NonNullable<typeof db>;
