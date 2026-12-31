# Editorial — template de blog

Template white-label de arquivo de artigos: site estático (GitHub Pages + PWA),
autoragem em Markdown, TTS multilíngue (PT-BR/EN-US) e identidade visual em
design tokens semânticos.

## Início

Rode `node scripts/doctor.mjs --json` para diagnóstico e comandos (CI usa Node `.node-version` 22 e Python `.python-version` 3.11). Para
**iniciar o template para um assunto**, siga [o bootstrap](docs/agents/bootstrap.md).
Para manutenção, leia somente o ramo pertinente:

- **Identidade:** `site.config.json` é o ponto único → injetado como
  `window.SiteConfig`. Nome, assunto, idioma, repositório e tema vivem ali.
- **Tema/visual:** [dicionário de tokens](docs/DESIGN_TOKENS.md). Edite só
  `theme/presets/<theme>.json` e recompile com `node scripts/build-tokens.mjs`
  (gera `theme.css`; `node scripts/build-site.mjs` gera `dist/theme.css`).
- **Artigo:** [contrato autoral](generation/editorial/AUTHORING.md) e
  [formato](docs/ARTICLE_FORMAT.md). Fonte autocontida `articles/<slug>/article.md`
  + capa `cover.jpg` co-localizada.
- **Escopo editorial:** [EDITORIAL.md](docs/EDITORIAL.md) (substitua pelo seu assunto).
- **Publicação:** [PUBLISHING.md](docs/PUBLISHING.md). `node scripts/validate-site.mjs`
  é o comando único; `node scripts/build-site.mjs` gera `dist/` (exige árvore
  commitada e histórico Git; use `node scripts/build-markdown-preview.mjs` para fontes não commitadas).
- **TTS:** [TTS.md](docs/TTS.md), [KOKORO_ACTIONS.md](docs/KOKORO_ACTIONS.md) e
  [ADR 0004](docs/adr/0004-tts-segmentation-backend-boundary.md).
- **Fidelidade visual:** `python scripts/snapshot-visual.py --check --build`
  compara localmente contra `tests/visual/baseline/` (em CI cross-OS, `validate.yml`
  usa `--check --root dist --styles-and-dom-only`); re-baseline só com mudança revisada.

## Princípios

- Uma única fonte Markdown por slug, em `articles/<slug>/`.
- Não substitua, remova nem edite artigos existentes ao criar um novo, salvo
  instrução explícita.
- Mantenha o estilo de escrita, a skin (aquarela editorial) e a marcação TTS
  documentadas. Diagramas são Mermaid; capas e ilustrações conceituais são JPG
  em aquarela visível (nunca SVG/vetor flat).
- Não declare recursos, arquivos ou interações que não existam.
- Não altere a engine, o build ou o carregador compartilhado para acomodar um
  artigo, salvo instrução explícita.

## Execução

Componha o brief com `node scripts/compose-article-brief.mjs --list`, escreva o
Markdown com `generation/templates/article.md`, gere a capa com
`node scripts/compose-cover-brief.mjs` e valide com
`node scripts/validate-site.mjs` antes de publicar. A síntese de MP3 usa somente
Kokoro (`pf_dora`, PT-BR/EN-US); nenhuma síntese é iniciada por PR/CI
(`.github/workflows/validate.yml` roda apenas testes leves com `SITE_REQUIRE_TTS_TESTS=1`),
e `.github/workflows/kokoro-audio.yml` restringe o job `select` ao fluxo de `push` na `main` com `refresh_existing=true` e `replace_existing=true` (acionado por `republish-edited-audio` em `.github/workflows/pages.yml` quando há mudança de fala em artigo existente).

## Validação

`scripts/lint-articles.mjs`, `scripts/lint-tokens.mjs` e `scripts/validate-site.mjs`
são os gates determinísticos. Rigor factual, qualidade da metáfora, aparência de
aquarela e qualidade da voz seguem exigindo revisão humana/auditiva.

## Blast radius, limites da prova e reversão

- **Blast radius:** mudanças em `site.config.json`, `theme/presets/<theme>.json`,
  `styles.css`, `app.js`, `article.js`, `audio.js`, `speech.js`, `pwa.js` ou
  `scripts/lib/` afetam todo o site white-label, o contrato `test-dist-debrand.mjs` e a
  trava `tests/visual/baseline/`; mudanças em `articles/<slug>/` afetam o slug, o
  catálogo e, em `push` na `main` com fala alterada, podem acionar `republish-edited-audio`
  após o deploy de `pages.yml`.
- **Limites da prova:** `node scripts/validate-site.mjs` valida tokens, contratos,
  sintaxe, testes unitários, `init-site`, debranding, mocks de TTS e preview temporário
  (`--preview`), mas não executa as suítes Chromium (`test-ui-browser.py`,
  `test-markdown-preview-browser.py`, `test-html-site-browser.py`,
  `test-recommendations-browser.py`, `test-speech-browser.cjs`), nem `snapshot-visual.py`,
  nem escuta auditiva de áudio Kokoro ou revisão factual/aquarela.
- **Reversão:** reverta o commit ou PR na `main` e revalide com
  `node scripts/validate-site.mjs` (e `python scripts/snapshot-visual.py --check --build`
  quando houver impacto visual) para republicar `dist/`; caso `theme.css` tenha sido
  gerado localmente, recompile ou remova o artefato local gerado.
