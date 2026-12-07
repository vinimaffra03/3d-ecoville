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
- **Parcelas:** em `PARCELAS` (`max: 3, semJuros: true` → "em até 3x de R$ 16,63 sem juros"). Com `max: 0` a linha some.
- **Frete grátis:** `FRETE_GRATIS = true` mostra o selo em todos os cartões. Use `false` se não valer para tudo.
- **E-mail `example@example.com` é provisório:** trocar em `data/contato.ts`.

## Páginas

- `/` início: abertura, Peças da bancada (slide), Ache a peça, Saíram da impressora (espiral 3D), Manda a ideia, Como funciona, Produtos.
- `/produtos` cartões no formato do Mercado Livre, com filtro por ocasião e favoritos (guardados só no navegador).
- `/entrar` tela de entrar e criar conta. **Ainda não autentica**: mostra o aviso e manda para o WhatsApp. Ligar no `onSubmit` de `components/FormEntrar.tsx` quando houver login.

## Animações (todas respeitam "reduzir movimento" do sistema)

Impressão camada por camada nas fotos (`ImprimeCamadas`), espiral 3D com arrastar e inércia (`Helix`), slide com miniaturas (`Showcase`), letras subindo (`SplitText`), palavra girando (`TextoGirando`), números contando (`Contador`), botões magnéticos (`Magnet`), faixa que acelera com a rolagem (`ScrollVelocity`), barra de impressão no topo (`BarraImpressao`), fio de filamento desenrolando (`Filamento`), cartões que inclinam (`CardProduto`), faíscas no clique (`Faiscas`), peças arrastáveis em "Manda a ideia" (`Ideia`) e transição entre páginas (`app/template.tsx`).

O Gallery e o Showcase do Motion+ são pagos: aqui o formato foi refeito com código próprio, sem copiar o código deles.
