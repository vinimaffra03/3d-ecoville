// Tabelas do banco (Neon). O SQL que cria tudo está em db/0001_inicio.sql.
// As do Better Auth usam nomes em camelCase no código e snake_case no banco.
import { boolean, customType, integer, jsonb, pgTable, primaryKey, serial, text, timestamp } from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: string | Buffer | Uint8Array }>({
  dataType: () => "bytea",
  toDriver: (v) => "\\x" + v.toString("hex"),
  fromDriver: (v) => {
    if (typeof v === "string") return Buffer.from(v.startsWith("\\x") ? v.slice(2) : v, "hex");
    return Buffer.from(v);
  },
});

const quando = (nome: string) => timestamp(nome, { withTimezone: true });

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: quando("created_at").notNull().defaultNow(),
  updatedAt: quando("updated_at").notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: quando("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: quando("created_at").notNull().defaultNow(),
  updatedAt: quando("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: quando("access_token_expires_at"),
  refreshTokenExpiresAt: quando("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: quando("created_at").notNull().defaultNow(),
  updatedAt: quando("updated_at").notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: quando("expires_at").notNull(),
  createdAt: quando("created_at").notNull().defaultNow(),
  updatedAt: quando("updated_at").notNull().defaultNow(),
});

export const STATUS = ["orcamento", "aguardando_pagamento", "pago", "imprimindo", "pronto", "entregue", "cancelado"] as const;
export type Status = (typeof STATUS)[number];
export type ItemPedido = { peca: string; titulo: string; cor?: string; qtd: number };

export const pedido = pgTable("pedido", {
  id: serial("id").primaryKey(),
  codigo: text("codigo").notNull().unique(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  itens: jsonb("itens").$type<ItemPedido[]>().notNull(),
  status: text("status").$type<Status>().notNull().default("orcamento"),
  valorCentavos: integer("valor_centavos"),
  observacao: text("observacao"),
  criadoEm: quando("criado_em").notNull().defaultNow(),
  atualizadoEm: quando("atualizado_em").notNull().defaultNow(),
});

export const favorito = pgTable("favorito", {
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  pecaId: text("peca_id").notNull(),
  criadoEm: quando("criado_em").notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.userId, t.pecaId] })]);

export const logo = pgTable("logo", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  nome: text("nome").notNull(),
  tipo: text("tipo").notNull(),
  tamanho: integer("tamanho").notNull(),
  bytes: bytea("bytes").notNull(),
  criadoEm: quando("criado_em").notNull().defaultNow(),
});

export const endereco = pgTable("endereco", {
  userId: text("user_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
  nome: text("nome").notNull(),
  telefone: text("telefone").notNull(),
  cep: text("cep").notNull(),
  rua: text("rua").notNull(),
  numero: text("numero").notNull(),
  complemento: text("complemento"),
  bairro: text("bairro").notNull(),
  cidade: text("cidade").notNull(),
  uf: text("uf").notNull(),
  atualizadoEm: quando("atualizado_em").notNull().defaultNow(),
});
