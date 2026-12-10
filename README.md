# 3D Ecoville

Site da 3D Ecoville (peças impressas em 3D, sob medida). Next.js (App Router) + TypeScript + [motion](https://motion.dev) (gratuito, MIT). CSS próprio em `app/globals.css`.

## Rodar

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # checagem antes de subir
npm run typecheck
```

Na Vercel: **Add New → Project → importar `3d-ecoville`**, framework **Next.js** (o padrão). Cada push no `main` publica sozinho.

## Onde mexer

O dia a dia fica no **painel dos sócios** (`/painel`, seção abaixo): produtos, preços, fotos, ofertas, faixa do topo, cupons, contato, regras de venda e dúvidas do chat. Os arquivos `data/*.ts` viraram a **reserva**: o site usa o que está no banco e só cai neles se o banco estiver fora.

| O quê | Onde |
|---|---|
| Produtos, preço, fotos, oferta, publicar ou pausar | Painel → Produtos e Ofertas |
| WhatsApp, e-mail, Instagram, endereço, parcelas, frete grátis, prazo, Pix, InfiniteTag | Painel → Infos do site |
| Dúvidas do chat e faixa de aviso no topo | Painel → Infos do site e Ofertas |
| Cores e espaçamentos | topo de `app/globals.css` (variáveis `--verde`, `--latao`…) |
| Fotos fixas do site | `public/img/pecas` (recortadas, .webp) e `public/img/fotos` |
| Reserva sem banco (e semente do banco) | `data/contato.ts`, `data/pecas.ts`, `data/produtos.ts`, `data/duvidas.ts` |

- **Preço:** produto sem preço mostra "Preço sob consulta". Com preço, o cartão mostra o valor; com oferta ativa, "de R$ X por R$ Y até dd/mm".
- **Parcelas:** "em até 12x no cartão" (com preço: "em até 12x de R$ … no cartão"). InfinitePay: quem parcela paga o juro, então nunca "sem juros".
- **Modo escuro:** cores em `:root[data-theme="dark"]` no topo do `globals.css` (grafite, não preto). Segue o sistema; o botão do topo grava a escolha no navegador.
- **Semente:** `node scripts/semente.mjs` gera `db/0003_dados.sql` a partir dos `data/*.ts` (usada uma vez, para o site ficar igual no primeiro dia do banco).

## Informações que faltam (o dono preenche no painel)

- [ ] Preço de cada peça (Produtos)
- [ ] Regra do frete grátis: todas as peças? só Curitiba? acima de um valor? (Infos do site)
- [ ] InfiniteTag, para o "Gerar link" de pagamento (Infos do site)
- [ ] E-mail real e CNPJ
- [ ] Horário de atendimento e se a fábrica recebe visita
- [ ] Prazo médio de produção
- [ ] Cores de filamento em estoque
- [ ] Material (PLA/PETG/resina) e tamanho máximo de peça
- [ ] Pedido mínimo para brinde com logo
- [ ] Fotos novas da bancada e da impressora; prints de clientes para depoimentos
- [ ] TikTok, se houver

## Páginas

- `/` início: abertura, Peças da bancada (slide), Ache a peça, Saíram da impressora (espiral 3D), Manda a ideia, Como funciona, Produtos.
- `/produtos` cartões no formato do Mercado Livre, com filtro por ocasião e favoritos (guardados só no navegador).
- `/entrar` tela de entrar e criar conta. **Ainda não autentica**: mostra o aviso e manda para o WhatsApp. Ligar no `onSubmit` de `components/FormEntrar.tsx` quando houver login.

## Animações (todas respeitam "reduzir movimento" do sistema)

Impressão camada por camada nas fotos (`ImprimeCamadas`), espiral 3D com arrastar e inércia (`Helix`), slide com miniaturas (`Showcase`), letras subindo (`SplitText`), palavra girando com o adesivo da peça daquela ocasião (`TextoGirando`), contador de tambor que rola como visor de máquina (`Tambor`), botões magnéticos (`Magnet`), fio de filamento com as ocasiões correndo na curva e levando a `/produtos?f=` (`FioPalavras`), grade da mesa que esquenta sob o mouse (`MesaQuente`), passos de "Como funciona" empilhando como camadas (`Como`), barra de impressão no topo (`BarraImpressao`), fio de filamento desenrolando (`Filamento`), cartões que inclinam (`CardProduto`), faíscas no clique (`Faiscas`), peças arrastáveis em "Manda a ideia" (`Ideia`) e transição entre páginas (`app/template.tsx`).

As 5 últimas vieram de formatos do 21st.dev (Marquee Along SVG Path, Mechanical Odometer, Scroll Stacking Cards, Interactive Grid e Sticker Swap Headline), com código próprio em `motion`: copiamos a mecânica, não a arte.

Impressão 3D: a peça da abertura imprime com pórtico, cabeçote e contador de camadas (`Impressora`), os títulos de seção aparecem em camadas (`TituloImpresso`), o passo 02 tem um cubo imprimindo (`CuboImprimindo`), os cartões ganham a "saia" da impressora e uma varredura de camada, e os botões enchem em 6 degraus.

Redes: relatório do Instagram em `docs/social/relatorio-instagram-2026-12.md`.

O Gallery e o Showcase do Motion+ são pagos: aqui o formato foi refeito com código próprio, sem copiar o código deles.

## Página de produto e SEO (07/12/2026)

- **Página de cada produto** em `/produtos/<id>` (formato de vitrine: galeria com lupa e tela cheia, tags, caixa de compra e barra fixa no celular). Os dados vêm de `data/produtos.ts`, que hoje tem **dados de exemplo** (medidas, material, descrição) marcados com `mock: true`; troque `ficha()` pela busca no CRM da 3D Ecoville quando ele existir. Enquanto for exemplo, a página avisa "Medidas e material de exemplo".
- **Fotos protegidas**: sem clique direito, sem arrastar e sem "salvar imagem" no toque longo. Print de tela nenhum site consegue impedir. Para o zoom ficar nítido, mande fotos com pelo menos 2000 px no lado maior.
- **Preço**: "Sob consulta" até o produto ter `preco`. Sem nota, "vendidos" ou desconto inventados.
- **SEO**: endereço do site em `data/site.ts` (`SITE_URL`; para trocar de domínio, mude só ali e faça o 301 na Vercel). `GOOGLE_VERIFICACAO` recebe o código da tag HTML do Search Console. `robots.txt`, `sitemap.xml`, imagem de compartilhamento (`app/opengraph-image.tsx`) e dados estruturados (`components/JsonLd.tsx`: empresa com área de atendimento, sem rua, e produto sem preço) saem sozinhos. Página local: `/impressao-3d-curitiba`.
- **Telefone e WhatsApp**: (41) 99510-8070, em `data/contato.ts`.

## Dúvidas no chat (08/12/2026)

- O botão redondo do canto abre o atendimento com 3 caminhos: **Tirar uma dúvida**, WhatsApp e e-mail. Na página de um produto, a primeira opção é "Quero o <produto>".
- As 10 perguntas e respostas ficam em `data/duvidas.ts` (só fatos confirmados; prazo em `PRAZO`). Depois de cada resposta: "Resolveu", "Ver outra dúvida" ou "Perguntar no WhatsApp" (a mensagem já leva a pergunta).

## Contas e área do cliente (08/12/2026)

- **Stack:** Better Auth (`lib/auth.ts`) com Drizzle (`db/schema.ts`) no Postgres do Neon, projeto `3d-ecoville`. O SQL que cria as tabelas está em `db/0001_inicio.sql` (já aplicado).
- **Entrar** (`/entrar`): e-mail e senha; o botão do Google aparece sozinho quando as chaves existem. "Esqueci a senha" manda para o WhatsApp até haver domínio próprio com envio de e-mail (Resend).
- **Minha conta** (`/conta`): Pedidos (com status), Favoritos (o coração grava na conta e no aparelho; os do aparelho sobem no login), Meu logo (PNG, JPG, SVG ou PDF até 2 MB, até 5 arquivos) e Entrega (o CEP preenche a rua pelo ViaCEP).
- **Comprar agora com a conta aberta** cria o pedido `3E-XXXXXX` como orçamento e manda o código no WhatsApp.
- **Pedido pelo site:** na página do pedido (`/conta/pedido/<código>`) o cliente vê as etapas, os valores, o que falta pagar, o link de pagamento, o recibo e o andamento. Na aba Senha, troca a própria senha.
- **Variáveis na Vercel** (Settings → Environment Variables; nunca no código):
  - `DATABASE_URL` (**a única obrigatória**): no console do Neon, projeto `3d-ecoville` → Connect (a string "pooled"), marcada como Sensitive, **só em Production** (prévia com o banco real escreveria nele; sem a variável, a prévia usa os `data/*.ts`). Depois de salvar, faça Redeploy do último deploy de produção: variável nova só vale em deploy novo;
  - `BETTER_AUTH_SECRET` (opcional): sem ela, a chave do login sai da própria `DATABASE_URL` (HMAC). Trocar a `DATABASE_URL` desconecta todo mundo uma vez;
  - `BETTER_AUTH_URL` (opcional): sem ela, vale `https://3d-ecoville.vercel.app` na produção e o endereço da prévia nas prévias;
  - `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` (opcionais): OAuth Client "Web" no Google Cloud, origem `https://3d-ecoville.vercel.app`, redirecionamento `https://3d-ecoville.vercel.app/api/auth/callback/google`.
- **Sem `DATABASE_URL`**, o site continua no ar com os `data/*.ts`: `/entrar` e `/conta` mostram "Área de clientes em construção" com o WhatsApp.
- **No computador:** `DATABASE_URL` e `BETTER_AUTH_URL=http://localhost:3000` num `.env.local` (fora do git). Para testar, use um branch do Neon (ex.: `dev`), nunca o principal.
- `INFINITEPAY_API` existe só para teste local (aponta o link e a conferência para um simulador). Na Vercel, não crie.

## Painel dos sócios (10/12/2026)

`/painel`, só para contas com papel **admin**. Sem login, vai para `/entrar`; cliente comum recebe 404. Ao entrar, o Início diz "Bem-vindo, Vinicius" ou "Bem-vindo, Claudinei". O primeiro acesso obriga a trocar a senha provisória.

| Área | O que faz |
|---|---|
| Início | pedidos por status, a receber, recebido no mês, estoque no mínimo, retornos do dia e a atividade dos dois sócios |
| Pedidos | lista e quadro por status; pedido novo (cliente do site ou do WhatsApp, itens do catálogo ou sob medida, cupom, desconto, frete, prazo, entrega); linha do tempo, mensagens prontas de WhatsApp, recibo e **link da InfinitePay** (restante, sinal ou outro valor) |
| Clientes | CRM: busca, filtros, ficha com pedidos e total gasto, anotações com autor, próximo contato, senha provisória do cliente, bloquear |
| Produtos | criar, editar, fotos (reduzidas e em webp no navegador, com "tirar o fundo liso"), categorias, publicar ou pausar, ordem, duplicar |
| Ofertas | preço promocional com início e fim, e a faixa de aviso do topo |
| Cupons | percentual ou valor, mínimo, validade, limites, produtos; usos e desconto dado. O cliente digita no "Comprar agora" |
| Estoque | peças prontas (produto e cor), filamento (gramas, preço do quilo) e insumos; entrada, produção, uso, perda e contagem; mínimo com alerta; **baixa sozinha ao entregar** (voltar o status desfaz) |
| Financeiro | recebido, taxas, despesas e resultado do mês; a receber com cobrança no WhatsApp; recebimentos; despesas; número da NF anotado à mão |
| Relatórios | 7 ou 30 dias, mês, mês anterior, ano ou datas; vendido, recebido, ticket médio, clientes novos, gráfico por dia ou semana, funil, produtos e clientes que mais compram, origem, cupons |
| Planilhas | CSV para o contador (`;`, vírgula decimal, UTF-8 com BOM): pedidos, recebimentos, despesas, clientes, estoque e movimentos |
| Infos do site | contato, regras de venda, Pix, InfiniteTag, Search Console e dúvidas do chat |
| Equipe | nome, e-mail e senha de cada sócio; sessões abertas; senha provisória para o outro sócio que esqueceu a dele |

- **InfinitePay:** com a InfiniteTag salva em Infos, o pedido ganha "Gerar link". O aviso chega em `/api/infinitepay` e só vale depois de conferido no `/payment_check` da InfinitePay; o valor conferido tem de cobrir o link (pagamento menor não entra e aparece na linha do tempo do pedido e na atividade); o mesmo pagamento nunca entra duas vezes. A volta do checkout cai em `/pagamento/<código>`, que confere de novo e não mostra dados pessoais.
- **Cliente de teste:** pedidos dele ficam fora do financeiro e dos relatórios.
- **Banco:** `db/0002_painel.sql` (tabelas) e `db/0003_dados.sql` (semente), aplicados com `node scripts/migrar.mjs db/0002_painel.sql db/0003_dados.sql` (a `DATABASE_URL` no ambiente, numa transação só). Os dois só acrescentam (`IF NOT EXISTS` e `ON CONFLICT DO NOTHING`).

## Contas

- `node scripts/contas.mjs <saida.json>` cria **Vinicius** e **Claudinei** (admin) e o **Cliente Teste** (`teste@3decoville.com.br`, marcado como teste), com senha provisória forte e troca obrigatória no primeiro acesso. A senha vira hash no script; as senhas ficam só no arquivo de saída, que nunca vai para o git. Conta que já existe não muda (a não ser com `--redefinir`).
- E-mails provisórios: `vinicius@3decoville.com.br` e `claudinei@3decoville.com.br`. Cada sócio troca pelo pessoal em Painel → Equipe.
- Esqueceu a senha: o outro sócio gera uma provisória em Equipe. Cliente: o sócio gera em Clientes → ficha → Senha provisória e manda pelo WhatsApp.
