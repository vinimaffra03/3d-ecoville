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

| O quê | Arquivo |
|---|---|
| WhatsApp, e-mail, parcelas e frete grátis | `data/contato.ts` |
| Peças: nome, texto, foto, ocasião, **preço**, cores | `data/pecas.ts` |
| Cores e espaçamentos | topo de `app/globals.css` (variáveis `--verde`, `--latao`…) |
| Fotos | `public/img/pecas` (recortadas, .webp) e `public/img/fotos` |

- **Preço:** `preco: null` mostra "Preço sob consulta". Com número (ex.: `preco: 49.9`), o cartão mostra o valor.
- **Parcelas:** `PARCELAS = { max: 12, semJuros: false }` → "em até 12x no cartão" (com preço: "em até 12x de R$ … no cartão"). InfinitePay: quem parcela paga o juro, então nunca "sem juros". O link de pagamento entra depois do visual.
- **Endereço e Instagram:** `CONTATO.endereco`, `CONTATO.mapa` e `CONTATO.instagram` (rodapé em `components/Rodape.tsx`).
- **Modo escuro:** cores em `:root[data-theme="dark"]` no topo do `globals.css` (grafite, não preto). Segue o sistema; o botão do topo grava a escolha no navegador.
- **Frete grátis:** `FRETE_GRATIS = true` mostra o selo em todos os cartões. Use `false` se não valer para tudo.
- **E-mail `example@example.com` é provisório:** trocar em `data/contato.ts`.

## Informações que faltam (o dono preenche)

- [ ] Preço de cada peça (`data/pecas.ts`)
- [ ] Regra do frete grátis: todas as peças? só Curitiba? acima de um valor? (`FRETE_GRATIS`)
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
