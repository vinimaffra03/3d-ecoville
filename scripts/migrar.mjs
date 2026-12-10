// Aplica arquivos SQL no banco da DATABASE_URL, numa transação só (tudo ou nada).
// Uso: set -a; . ./arquivo-com-a-variavel; set +a; node scripts/migrar.mjs db/0002_painel.sql db/0003_dados.sql
import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL;
if (!url) { console.error("Falta DATABASE_URL no ambiente."); process.exit(1); }
const sql = neon(url);
const comandos = process.argv.slice(2).flatMap((f) =>
  readFileSync(f, "utf8").split(/;\s*\n/).map((s) => s.replace(/^\s*--.*$/gm, "").trim()).filter(Boolean),
);
await sql.transaction(comandos.map((c) => sql.query(c)));
console.log(`ok: ${comandos.length} comandos aplicados`);
