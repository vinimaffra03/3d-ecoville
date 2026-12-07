# 3D Ecoville · site

Site estático (HTML, CSS e JS puros, sem build) da 3D Ecoville: peças impressas em 3D.
Modelo C (Filamento) com a seção "Manda a ideia" do modelo B.

## Rodar no computador

```bash
python3 -m http.server 8080
# abre http://localhost:8080
```

## Onde mexer

| O quê | Onde |
|---|---|
| Número do WhatsApp e Instagram | `site.js`, bloco `CONTATO` no topo |
| Cores e fontes | `estilo.css`, variáveis em `:root` |
| Textos e peças | `index.html` (cada peça da vitrine é um `.item` com `data-nome` e `data-desc`) |
| Fotos das peças (fundo recortado) | `img/pecas/*.webp` |
| Fotos de uso | `img/fotos/*.jpg` |

Peça nova na vitrine: copie um `.item` em `index.html`, troque `data-id`, `data-nome`, `data-desc`, a imagem e o nome.
A peça do meio da lista é a que abre em destaque.

## Publicar

Na Vercel, importe este repositório como projeto sem framework ("Other"), sem comando de build e com a raiz como pasta de saída.
