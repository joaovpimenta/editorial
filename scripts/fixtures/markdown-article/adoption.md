---
language: pt-BR
category: Fundamentos
date: 20 de novembro de 2026
publishedAt: 2026-11-20
read: 2 min de leitura
excerpt: Um exemplo bilíngue com diagrama para conferir o arquivo.
tags: [fundamentos]
formatVersion: 2
---

# Editorial em Markdown

> Da fonte até a publicação.

![Capa do guia de publicação](./cover.jpg)

O <span lang="en-US">template</span> permite configurar um arquivo de artigos.

## Neste artigo

- [Publicação](#publicacao)
- [Fontes](#fontes)

<a name="publicacao"></a>

## Publicação

<!-- site:mermaid {"label":"Etapas da publicação"} -->
```mermaid
flowchart LR
  A["Configuração"] --> D["Geração"]
  B["Tema do site"] --> D
  C["Artigo em Markdown"] --> V["Validação"]
  V --> D
  D --> E["Arquivo público"]
  E --> F["Leitura"]
```

<figcaption>A publicação começa com a verificação do artigo.</figcaption>

<details class="mermaid-fallback">
<summary lang="pt-BR">Descrição alternativa</summary>
O artigo validado, a configuração e o tema formam o arquivo público.
</details>

## Fontes

- [Referência](https://example.org)
