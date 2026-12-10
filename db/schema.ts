// Tabelas do banco (Neon). O SQL que cria tudo está em db/0001_inicio.sql e db/0002_painel.sql.
// As do Better Auth usam nomes em camelCase no código e snake_case no banco.
import { boolean, customType, date, index, integer, jsonb, pgTable, primaryKey, serial, text, timestamp } from "drizzle-orm/pg-core";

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
  // plugin admin
  role: text("role").default("user"),
  banned: boolean("banned").default(false),
  banReason: text("ban_reason"),
  banExpires: quando("ban_expires"),
  // primeiro acesso com senha provisória: precisa trocar antes de usar o painel
  trocarSenha: boolean("trocar_senha").notNull().default(false),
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
  impersonatedBy: text("impersonated_by"),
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

// ---------- catálogo ----------

export type Cor = { nome: string; hex: string };
export type Medida = { rotulo: string; valor: string };

export const categoria = pgTable("categoria", {
  id: text("id").primaryKey(),
  nome: text("nome").notNull(),
  ordem: integer("ordem").notNull().default(0),
  criadoEm: quando("criado_em").notNull().defaultNow(),
});

export const produto = pgTable("produto", {
  id: text("id").primaryKey(),
  nome: text("nome").notNull(),
  curto: text("curto").notNull(),
  resumo: text("resumo").notNull().default(""),
  chamada: text("chamada").notNull().default(""),
  descricao: jsonb("descricao").$type<string[]>().notNull().default([]),
  destaques: jsonb("destaques").$type<string[]>().notNull().default([]),
  fatos: jsonb("fatos").$type<string[]>().notNull().default([]),
  medidas: jsonb("medidas").$type<Medida[]>().notNull().default([]),
  cores: jsonb("cores").$type<Cor[]>().notNull().default([]),
  cartao: jsonb("cartao").$type<[string, string]>().notNull().default(["#5E9F2C", "#1E3F26"]),
  claro: boolean("claro").notNull().default(false),
  categorias: text("categorias").array().notNull().default([]),
  precoCentavos: integer("preco_centavos"),
  loteCentavos: integer("lote_centavos"),
  loteMin: integer("lote_min"),
  prazo: text("prazo"),
  personalizavel: boolean("personalizavel").notNull().default(false),
  pesoGramas: integer("peso_gramas"),
  exemplo: boolean("exemplo").notNull().default(false),
  ativo: boolean("ativo").notNull().default(true),
  ordem: integer("ordem").notNull().default(0),
  criadoEm: quando("criado_em").notNull().defaultNow(),
  atualizadoEm: quando("atualizado_em").notNull().defaultNow(),
  atualizadoPor: text("atualizado_por"),
});

export const produtoFoto = pgTable("produto_foto", {
  id: serial("id").primaryKey(),
  produtoId: text("produto_id").notNull().references(() => produto.id, { onDelete: "cascade", onUpdate: "cascade" }),
  url: text("url"),
  bytes: bytea("bytes"),
  tipo: text("tipo"),
  w: integer("w").notNull(),
  h: integer("h").notNull(),
  legenda: text("legenda").notNull().default(""),
  ordem: integer("ordem").notNull().default(0),
  criadoEm: quando("criado_em").notNull().defaultNow(),
}, (t) => [index("produto_foto_produto_idx").on(t.produtoId, t.ordem)]);

export const oferta = pgTable("oferta", {
  id: serial("id").primaryKey(),
  produtoId: text("produto_id").notNull().references(() => produto.id, { onDelete: "cascade", onUpdate: "cascade" }),
  titulo: text("titulo").notNull().default(""),
  precoCentavos: integer("preco_centavos").notNull(),
  inicio: quando("inicio").notNull().defaultNow(),
  fim: quando("fim"),
  ativo: boolean("ativo").notNull().default(true),
  criadoPor: text("criado_por"),
  criadoEm: quando("criado_em").notNull().defaultNow(),
});

export const config = pgTable("config", {
  chave: text("chave").primaryKey(),
  valor: jsonb("valor").notNull(),
  atualizadoEm: quando("atualizado_em").notNull().defaultNow(),
  atualizadoPor: text("atualizado_por"),
});

// ---------- CRM e pedidos ----------

export const ORIGENS = ["site", "whatsapp", "instagram", "indicacao", "balcao", "feira", "outro"] as const;
export type Origem = (typeof ORIGENS)[number];

export const cliente = pgTable("cliente", {
  id: serial("id").primaryKey(),
  userId: text("user_id").unique().references(() => user.id, { onDelete: "set null" }),
  nome: text("nome").notNull(),
  telefone: text("telefone"),
  email: text("email"),
  documento: text("documento"),
  empresa: text("empresa"),
  origem: text("origem").$type<Origem>().notNull().default("site"),
  tags: text("tags").array().notNull().default([]),
  observacoes: text("observacoes"),
  proximoContato: date("proximo_contato"),
  proximoMotivo: text("proximo_motivo"),
  teste: boolean("teste").notNull().default(false),
  criadoEm: quando("criado_em").notNull().defaultNow(),
  atualizadoEm: quando("atualizado_em").notNull().defaultNow(),
  criadoPor: text("criado_por"),
});

export const STATUS = ["orcamento", "aguardando_pagamento", "pago", "imprimindo", "pronto", "entregue", "cancelado"] as const;
export type Status = (typeof STATUS)[number];
export const ENTREGAS = ["combinar", "retirada", "curitiba", "envio"] as const;
export type Entrega = (typeof ENTREGAS)[number];

/**
 * Item do pedido. `peca` é o id do produto (ou "sob-medida"); o preço é por unidade, em centavos
 * (vazio enquanto for orçamento). `estoque`: sai das peças prontas quando o pedido for entregue.
 */
export type ItemPedido = { peca: string; titulo: string; cor?: string; qtd: number; precoCentavos?: number | null; estoque?: boolean };

export const pedido = pgTable("pedido", {
  id: serial("id").primaryKey(),
  codigo: text("codigo").notNull().unique(),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
  clienteId: integer("cliente_id").references(() => cliente.id, { onDelete: "restrict" }),
  itens: jsonb("itens").$type<ItemPedido[]>().notNull(),
  status: text("status").$type<Status>().notNull().default("orcamento"),
  /** total do pedido (itens − desconto + frete), em centavos; vazio enquanto não houver preço */
  valorCentavos: integer("valor_centavos"),
  descontoCentavos: integer("desconto_centavos").notNull().default(0),
  freteCentavos: integer("frete_centavos").notNull().default(0),
  cupom: text("cupom"),
  origem: text("origem").$type<Origem>().notNull().default("site"),
  entrega: text("entrega").$type<Entrega>().notNull().default("combinar"),
  prazo: date("prazo"),
  observacao: text("observacao"),
  obsCliente: text("obs_cliente"),
  notaInterna: text("nota_interna"),
  nf: text("nf"),
  baixaFeita: boolean("baixa_feita").notNull().default(false),
  confirmadoEm: quando("confirmado_em"),
  entregueEm: quando("entregue_em"),
  criadoEm: quando("criado_em").notNull().defaultNow(),
  atualizadoEm: quando("atualizado_em").notNull().defaultNow(),
  atualizadoPor: text("atualizado_por"),
});

export const pedidoEvento = pgTable("pedido_evento", {
  id: serial("id").primaryKey(),
  pedidoId: integer("pedido_id").notNull().references(() => pedido.id, { onDelete: "cascade" }),
  tipo: text("tipo").notNull(),
  texto: text("texto").notNull(),
  publico: boolean("publico").notNull().default(false),
  autorId: text("autor_id"),
  autorNome: text("autor_nome"),
  criadoEm: quando("criado_em").notNull().defaultNow(),
});

export const anotacao = pgTable("anotacao", {
  id: serial("id").primaryKey(),
  clienteId: integer("cliente_id").notNull().references(() => cliente.id, { onDelete: "cascade" }),
  pedidoId: integer("pedido_id").references(() => pedido.id, { onDelete: "set null" }),
  tipo: text("tipo").notNull().default("nota"),
  texto: text("texto").notNull(),
  autorId: text("autor_id"),
  autorNome: text("autor_nome"),
  criadoEm: quando("criado_em").notNull().defaultNow(),
});

export const cupom = pgTable("cupom", {
  id: serial("id").primaryKey(),
  codigo: text("codigo").notNull().unique(),
  tipo: text("tipo").$type<"percentual" | "valor">().notNull(),
  valor: integer("valor").notNull(),
  minimoCentavos: integer("minimo_centavos"),
  inicio: quando("inicio"),
  fim: quando("fim"),
  limiteTotal: integer("limite_total"),
  limiteCliente: integer("limite_cliente"),
  produtos: text("produtos").array().notNull().default([]),
  descricao: text("descricao").notNull().default(""),
  ativo: boolean("ativo").notNull().default(true),
  criadoPor: text("criado_por"),
  criadoEm: quando("criado_em").notNull().defaultNow(),
  atualizadoEm: quando("atualizado_em").notNull().defaultNow(),
});

// ---------- dinheiro ----------

export const FORMAS = ["pix", "cartao", "link", "dinheiro", "transferencia", "outro"] as const;
export type Forma = (typeof FORMAS)[number];

export const pagamento = pgTable("pagamento", {
  id: serial("id").primaryKey(),
  pedidoId: integer("pedido_id").notNull().references(() => pedido.id, { onDelete: "cascade" }),
  valorCentavos: integer("valor_centavos").notNull(),
  taxaCentavos: integer("taxa_centavos").notNull().default(0),
  forma: text("forma").$type<Forma>().notNull(),
  parcelas: integer("parcelas").notNull().default(1),
  pagoEm: quando("pago_em").notNull().defaultNow(),
  nsu: text("nsu").unique(),
  reciboUrl: text("recibo_url"),
  obs: text("obs"),
  autorId: text("autor_id"),
  autorNome: text("autor_nome"),
  criadoEm: quando("criado_em").notNull().defaultNow(),
});

export const cobranca = pgTable("cobranca", {
  id: serial("id").primaryKey(),
  pedidoId: integer("pedido_id").notNull().references(() => pedido.id, { onDelete: "cascade" }),
  nsu: text("nsu").notNull().unique(),
  valorCentavos: integer("valor_centavos").notNull(),
  url: text("url").notNull(),
  pago: boolean("pago").notNull().default(false),
  autorNome: text("autor_nome"),
  criadoEm: quando("criado_em").notNull().defaultNow(),
});

export const CATEGORIAS_DESPESA = ["filamento", "insumos", "embalagem", "frete", "energia", "equipamento", "manutencao", "anuncios", "taxas", "outro"] as const;

export const despesa = pgTable("despesa", {
  id: serial("id").primaryKey(),
  data: date("data").notNull(),
  categoria: text("categoria").notNull(),
  descricao: text("descricao").notNull(),
  valorCentavos: integer("valor_centavos").notNull(),
  forma: text("forma"),
  autorId: text("autor_id"),
  autorNome: text("autor_nome"),
  criadoEm: quando("criado_em").notNull().defaultNow(),
});

// ---------- estoque ----------

export type TipoEstoque = "peca" | "filamento" | "insumo";

export const estoqueItem = pgTable("estoque_item", {
  id: serial("id").primaryKey(),
  tipo: text("tipo").$type<TipoEstoque>().notNull(),
  produtoId: text("produto_id").references(() => produto.id, { onDelete: "set null", onUpdate: "cascade" }),
  variante: text("variante"),
  nome: text("nome").notNull(),
  material: text("material"),
  unidade: text("unidade").$type<"un" | "g">().notNull().default("un"),
  saldo: integer("saldo").notNull().default(0),
  minimo: integer("minimo").notNull().default(0),
  /** por unidade; no filamento (em gramas), é o preço do quilo */
  custoCentavos: integer("custo_centavos"),
  local: text("local"),
  ativo: boolean("ativo").notNull().default(true),
  criadoEm: quando("criado_em").notNull().defaultNow(),
  atualizadoEm: quando("atualizado_em").notNull().defaultNow(),
});

export const estoqueMov = pgTable("estoque_mov", {
  id: serial("id").primaryKey(),
  itemId: integer("item_id").notNull().references(() => estoqueItem.id, { onDelete: "cascade" }),
  delta: integer("delta").notNull(),
  motivo: text("motivo").notNull(),
  pedidoId: integer("pedido_id").references(() => pedido.id, { onDelete: "set null" }),
  obs: text("obs"),
  autorId: text("autor_id"),
  autorNome: text("autor_nome"),
  criadoEm: quando("criado_em").notNull().defaultNow(),
});

export const registro = pgTable("registro", {
  id: serial("id").primaryKey(),
  autorId: text("autor_id"),
  autorNome: text("autor_nome").notNull(),
  acao: text("acao").notNull(),
  alvo: text("alvo"),
  detalhe: text("detalhe"),
  criadoEm: quando("criado_em").notNull().defaultNow(),
});

// ---------- área do cliente ----------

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
