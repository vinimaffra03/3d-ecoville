-- 3D Ecoville: painel dos sócios (CRM, pedidos, catálogo, ofertas, cupons, financeiro, estoque). 09/12/2026.
-- Só acrescenta: pode rodar de novo sem estragar nada.

-- Papéis e bloqueio (plugin admin do Better Auth) e troca obrigatória de senha.
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS role text DEFAULT 'user';
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS banned boolean DEFAULT false;
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS ban_reason text;
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS ban_expires timestamptz;
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS trocar_senha boolean NOT NULL DEFAULT false;
ALTER TABLE session ADD COLUMN IF NOT EXISTS impersonated_by text;

-- Catálogo
CREATE TABLE IF NOT EXISTS categoria (
  id text PRIMARY KEY,
  nome text NOT NULL,
  ordem integer NOT NULL DEFAULT 0,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS produto (
  id text PRIMARY KEY,
  nome text NOT NULL,
  curto text NOT NULL,
  resumo text NOT NULL DEFAULT '',
  chamada text NOT NULL DEFAULT '',
  descricao jsonb NOT NULL DEFAULT '[]',
  destaques jsonb NOT NULL DEFAULT '[]',
  fatos jsonb NOT NULL DEFAULT '[]',
  medidas jsonb NOT NULL DEFAULT '[]',
  cores jsonb NOT NULL DEFAULT '[]',
  cartao jsonb NOT NULL DEFAULT '["#5E9F2C","#1E3F26"]',
  claro boolean NOT NULL DEFAULT false,
  categorias text[] NOT NULL DEFAULT '{}',
  preco_centavos integer CHECK (preco_centavos IS NULL OR preco_centavos >= 0),
  lote_centavos integer CHECK (lote_centavos IS NULL OR lote_centavos >= 0),
  lote_min integer,
  prazo text,
  personalizavel boolean NOT NULL DEFAULT false,
  peso_gramas integer,
  exemplo boolean NOT NULL DEFAULT false,
  ativo boolean NOT NULL DEFAULT true,
  ordem integer NOT NULL DEFAULT 0,
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_por text
);

CREATE TABLE IF NOT EXISTS produto_foto (
  id serial PRIMARY KEY,
  produto_id text NOT NULL REFERENCES produto(id) ON DELETE CASCADE ON UPDATE CASCADE,
  url text,
  bytes bytea,
  tipo text,
  w integer NOT NULL,
  h integer NOT NULL,
  legenda text NOT NULL DEFAULT '',
  ordem integer NOT NULL DEFAULT 0,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CHECK (url IS NOT NULL OR bytes IS NOT NULL),
  CHECK (bytes IS NULL OR length(bytes) <= 1572864)
);
CREATE INDEX IF NOT EXISTS produto_foto_produto_idx ON produto_foto(produto_id, ordem);

CREATE TABLE IF NOT EXISTS oferta (
  id serial PRIMARY KEY,
  produto_id text NOT NULL REFERENCES produto(id) ON DELETE CASCADE ON UPDATE CASCADE,
  titulo text NOT NULL DEFAULT '',
  preco_centavos integer NOT NULL CHECK (preco_centavos >= 0),
  inicio timestamptz NOT NULL DEFAULT now(),
  fim timestamptz,
  ativo boolean NOT NULL DEFAULT true,
  criado_por text,
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS oferta_produto_idx ON oferta(produto_id);

-- Informações do site (contato, vendas, faixa do topo, dúvidas do chat)
CREATE TABLE IF NOT EXISTS config (
  chave text PRIMARY KEY,
  valor jsonb NOT NULL,
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_por text
);

-- CRM
CREATE TABLE IF NOT EXISTS cliente (
  id serial PRIMARY KEY,
  user_id text UNIQUE REFERENCES "user"(id) ON DELETE SET NULL,
  nome text NOT NULL,
  telefone text,
  email text,
  documento text,
  empresa text,
  origem text NOT NULL DEFAULT 'site',
  tags text[] NOT NULL DEFAULT '{}',
  observacoes text,
  proximo_contato date,
  proximo_motivo text,
  teste boolean NOT NULL DEFAULT false,
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  criado_por text
);
CREATE INDEX IF NOT EXISTS cliente_email_idx ON cliente(lower(email));
CREATE INDEX IF NOT EXISTS cliente_proximo_idx ON cliente(proximo_contato);

-- Todo usuário do site vira cliente (os que já existem).
INSERT INTO cliente (user_id, nome, email, origem)
SELECT u.id, u.name, u.email, 'site' FROM "user" u
WHERE NOT EXISTS (SELECT 1 FROM cliente c WHERE c.user_id = u.id);

-- Pedido: ligado ao cliente; a conta do site é opcional e o pedido sobrevive se a conta for apagada.
ALTER TABLE pedido ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE pedido DROP CONSTRAINT IF EXISTS pedido_user_id_fkey;
ALTER TABLE pedido ADD CONSTRAINT pedido_user_id_fkey FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE SET NULL;
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS cliente_id integer REFERENCES cliente(id) ON DELETE RESTRICT;
UPDATE pedido p SET cliente_id = c.id FROM cliente c WHERE p.cliente_id IS NULL AND c.user_id = p.user_id;
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS desconto_centavos integer NOT NULL DEFAULT 0;
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS frete_centavos integer NOT NULL DEFAULT 0;
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS cupom text;
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS origem text NOT NULL DEFAULT 'site';
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS entrega text NOT NULL DEFAULT 'combinar';
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS prazo date;
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS obs_cliente text;
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS nota_interna text;
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS nf text;
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS baixa_feita boolean NOT NULL DEFAULT false;
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS confirmado_em timestamptz;
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS entregue_em timestamptz;
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS atualizado_por text;
CREATE INDEX IF NOT EXISTS pedido_cliente_idx ON pedido(cliente_id, criado_em DESC);
CREATE INDEX IF NOT EXISTS pedido_status_idx ON pedido(status);

CREATE TABLE IF NOT EXISTS pedido_evento (
  id serial PRIMARY KEY,
  pedido_id integer NOT NULL REFERENCES pedido(id) ON DELETE CASCADE,
  tipo text NOT NULL,
  texto text NOT NULL,
  publico boolean NOT NULL DEFAULT false,
  autor_id text,
  autor_nome text,
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pedido_evento_idx ON pedido_evento(pedido_id, criado_em);

CREATE TABLE IF NOT EXISTS anotacao (
  id serial PRIMARY KEY,
  cliente_id integer NOT NULL REFERENCES cliente(id) ON DELETE CASCADE,
  pedido_id integer REFERENCES pedido(id) ON DELETE SET NULL,
  tipo text NOT NULL DEFAULT 'nota',
  texto text NOT NULL,
  autor_id text,
  autor_nome text,
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS anotacao_cliente_idx ON anotacao(cliente_id, criado_em DESC);

-- Cupons
CREATE TABLE IF NOT EXISTS cupom (
  id serial PRIMARY KEY,
  codigo text NOT NULL UNIQUE,
  tipo text NOT NULL CHECK (tipo IN ('percentual','valor')),
  valor integer NOT NULL CHECK (valor > 0),
  minimo_centavos integer,
  inicio timestamptz,
  fim timestamptz,
  limite_total integer,
  limite_cliente integer,
  produtos text[] NOT NULL DEFAULT '{}',
  descricao text NOT NULL DEFAULT '',
  ativo boolean NOT NULL DEFAULT true,
  criado_por text,
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

-- Dinheiro
CREATE TABLE IF NOT EXISTS pagamento (
  id serial PRIMARY KEY,
  pedido_id integer NOT NULL REFERENCES pedido(id) ON DELETE CASCADE,
  valor_centavos integer NOT NULL CHECK (valor_centavos > 0),
  taxa_centavos integer NOT NULL DEFAULT 0,
  forma text NOT NULL,
  parcelas integer NOT NULL DEFAULT 1,
  pago_em timestamptz NOT NULL DEFAULT now(),
  nsu text UNIQUE,
  recibo_url text,
  obs text,
  autor_id text,
  autor_nome text,
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pagamento_pedido_idx ON pagamento(pedido_id);
CREATE INDEX IF NOT EXISTS pagamento_data_idx ON pagamento(pago_em);

CREATE TABLE IF NOT EXISTS cobranca (
  id serial PRIMARY KEY,
  pedido_id integer NOT NULL REFERENCES pedido(id) ON DELETE CASCADE,
  nsu text NOT NULL UNIQUE,
  valor_centavos integer NOT NULL,
  url text NOT NULL,
  pago boolean NOT NULL DEFAULT false,
  autor_nome text,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS despesa (
  id serial PRIMARY KEY,
  data date NOT NULL,
  categoria text NOT NULL,
  descricao text NOT NULL,
  valor_centavos integer NOT NULL CHECK (valor_centavos > 0),
  forma text,
  autor_id text,
  autor_nome text,
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS despesa_data_idx ON despesa(data);

-- Estoque: peças prontas, filamento (em gramas) e insumos (em unidades).
CREATE TABLE IF NOT EXISTS estoque_item (
  id serial PRIMARY KEY,
  tipo text NOT NULL CHECK (tipo IN ('peca','filamento','insumo')),
  produto_id text REFERENCES produto(id) ON DELETE SET NULL ON UPDATE CASCADE,
  variante text,
  nome text NOT NULL,
  material text,
  unidade text NOT NULL DEFAULT 'un' CHECK (unidade IN ('un','g')),
  saldo integer NOT NULL DEFAULT 0,
  minimo integer NOT NULL DEFAULT 0,
  custo_centavos integer,
  local text,
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS estoque_mov (
  id serial PRIMARY KEY,
  item_id integer NOT NULL REFERENCES estoque_item(id) ON DELETE CASCADE,
  delta integer NOT NULL,
  motivo text NOT NULL,
  pedido_id integer REFERENCES pedido(id) ON DELETE SET NULL,
  obs text,
  autor_id text,
  autor_nome text,
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS estoque_mov_item_idx ON estoque_mov(item_id, criado_em DESC);

-- Quem fez o quê (atividade do painel)
CREATE TABLE IF NOT EXISTS registro (
  id serial PRIMARY KEY,
  autor_id text,
  autor_nome text NOT NULL,
  acao text NOT NULL,
  alvo text,
  detalhe text,
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS registro_data_idx ON registro(criado_em DESC);
