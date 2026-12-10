// Cria as contas do painel e o cliente de teste, com senha provisória forte e troca obrigatória no 1º acesso.
// A senha vira hash aqui (mesmo hasher do Better Auth); só o hash vai ao banco.
// Uso: set -a; . <arquivo com DATABASE_URL>; set +a; node scripts/contas.mjs <saida.json> [--redefinir]
// As senhas ficam só no arquivo de saída (fora do git). Conta que já existe não muda, a não ser com --redefinir.
import { randomBytes, randomInt } from "node:crypto";
import { writeFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import { hashPassword } from "better-auth/crypto";

const [saida, ...flags] = process.argv.slice(2);
if (!saida || !process.env.DATABASE_URL) {
  console.error("uso: node scripts/contas.mjs <saida.json> [--redefinir]  (com DATABASE_URL no ambiente)");
  process.exit(1);
}
const redefinir = flags.includes("--redefinir");
const sql = neon(process.env.DATABASE_URL);

const CONTAS = [
  { nome: "Vinicius", email: "vinicius@3decoville.com.br", role: "admin" },
  { nome: "Claudinei", email: "claudinei@3decoville.com.br", role: "admin" },
  { nome: "Cliente Teste", email: "teste@3decoville.com.br", role: "user", teste: true },
];

// sem letras que confundem (l, I, O, 0, 1)
const LETRAS = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const senha = () => {
  const bloco = () => Array.from({ length: 4 }, () => LETRAS[randomInt(LETRAS.length)]).join("");
  return `${bloco()}-${bloco()}-${bloco()}`;
};
const id = () => randomBytes(24).toString("base64url").slice(0, 32);

const resultado = [];
for (const c of CONTAS) {
  const [existe] = await sql`select id from "user" where lower(email) = ${c.email}`;
  let userId = existe?.id;
  let nova = null;
  if (!userId) {
    userId = id();
    nova = senha();
    const hash = await hashPassword(nova);
    await sql.transaction([
      sql`insert into "user" (id, name, email, email_verified, role, trocar_senha) values (${userId}, ${c.nome}, ${c.email}, true, ${c.role}, true)`,
      sql`insert into account (id, account_id, provider_id, user_id, password) values (${id()}, ${userId}, 'credential', ${userId}, ${hash})`,
    ]);
  } else if (redefinir) {
    nova = senha();
    const hash = await hashPassword(nova);
    await sql.transaction([
      sql`update "user" set role = ${c.role}, trocar_senha = true, updated_at = now() where id = ${userId}`,
      sql`update account set password = ${hash}, updated_at = now() where user_id = ${userId} and provider_id = 'credential'`,
      sql`delete from session where user_id = ${userId}`,
    ]);
  } else {
    await sql`update "user" set role = ${c.role} where id = ${userId}`;
  }
  // cliente do CRM ligado à conta (sócio também vira cliente? não: só o cliente de teste)
  if (c.role === "user") {
    const [cli] = await sql`select id from cliente where user_id = ${userId}`;
    let clienteId = cli?.id;
    if (!clienteId) {
      [{ id: clienteId }] = await sql`insert into cliente (user_id, nome, email, origem, teste, observacoes) values (${userId}, ${c.nome}, ${c.email}, 'site', true, 'Conta de teste: fica fora dos relatórios e do financeiro.') returning id`;
    } else {
      await sql`update cliente set teste = true where id = ${clienteId}`;
    }
    const [ped] = await sql`select id from pedido where codigo = '3E-TESTE'`;
    if (!ped) {
      const itens = JSON.stringify([{ peca: "cartucheira", titulo: "Cartucheira", cor: "Vermelho e amarelo", qtd: 2, precoCentavos: 4500 }]);
      const [{ id: pid }] = await sql`insert into pedido (codigo, user_id, cliente_id, itens, status, valor_centavos, origem, entrega, nota_interna, obs_cliente)
        values ('3E-TESTE', ${userId}, ${clienteId}, ${itens}::jsonb, 'aguardando_pagamento', 9000, 'site', 'retirada',
        'PEDIDO DE TESTE: pode mexer à vontade. Não conta nos relatórios.', 'Pedido de exemplo para conhecer a área do cliente.') returning id`;
      await sql`insert into pedido_evento (pedido_id, tipo, texto, publico, autor_nome) values (${pid}, 'criado', 'Pedido de exemplo criado para teste.', true, 'Sistema')`;
    }
  }
  resultado.push({ nome: c.nome, email: c.email, papel: c.role === "admin" ? "sócio (admin)" : "cliente de teste", senhaProvisoria: nova ?? "(já existia: senha não mudou)" });
}
writeFileSync(saida, JSON.stringify(resultado, null, 2) + "\n", { mode: 0o600 });
console.log(`ok: ${resultado.length} contas. Senhas em ${saida}`);
