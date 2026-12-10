# ATRA — memória do projeto

Migração do site institucional da ATRA para **Next.js 16 + Payload CMS 3 +
PostgreSQL**, substituindo o WordPress em `atra.com.br`.

- `legacy/` — protótipo React + Vite, no ar em análise interna. Foi o
  **gabarito** do porte; desde D-39 a suíte padrão não compara mais com ele.
- `web/` — o site novo.
- `docs/` — a especificação. Toda decisão vive em
  [`docs/00-contexto/decisoes.md`](docs/00-contexto/decisoes.md) como `D-xx`;
  toda pendência como `P-xx`.

Antes de escrever código de Next, ler `web/AGENTS.md` e
`web/node_modules/next/dist/docs/` — esta versão tem mudanças que contradizem o
que a maioria da documentação diz.

## Idioma

**Documentação, comentários e mensagens ao usuário em português.** Código,
identificadores, campos do Payload e mensagens de commit em inglês.

Comentário explica **por quê**, não o quê. O padrão do repositório é registrar a
armadilha que motivou a linha:

```ts
// ⚠️ Não adicionar `axes: ['wdth']`. O site não usa largura condensada, e pedir
// o eixo faz o Google servir outro corte: o itálico fica 3,2% mais largo.
```

## As regras que não se quebram

### 1. Porte fiel, inclusive dos defeitos (D-15)

O site novo tem que sair **igual** ao legado, pixel a pixel. Isso vale para
decoração e para bugs: o herói mostra `"Banco ABC • "` com marcador solto porque
o legado monta `${client} • ${date}` sem ter `date`. Foi portado assim, com
comentário, e registrado em `docs/01-descoberta/debito-tecnico.md`.

**Melhoria não entra junto com migração.** Se entrar, um aceite visual reprovado
não distingue erro de porte de escolha deliberada. Corolário (D-25): não
introduzir propriedade tipográfica que o legado não tem — ligar `antialiased`
movia a rasterização de todo glifo do site.

> ⚠️ **Relaxada em 02/09/2026 (D-31), por decisão do dono da ATRA via
> G-ferrari:** melhoria de UI guiada pelo Impeccable é permitida. O que
> permanece: D-22 segue valendo — melhorar UI não autoriza mexer em conteúdo
> nem preencher pendência `P-xx`. Regravar o gabarito a cada mudança de UI
> também era limite da D-31, e **caiu com a D-39** (27/09): sem gabarito no
> aceite, não há o que regravar.

### 2. Decisão de conteúdo é do marketing (D-22)

Consolidar vocabulário, reescrever texto, escolher quais categorias aparecem:
nada disso é decisão de quem migra. O seed espelha o legado; a ferramenta para
mudar fica no CMS.

### 3. Componente não conhece o CMS

`web/src/types/content.ts` define tipos de **apresentação**; `lib/mappers/`
converte. Nenhum componente importa `@/payload-types`.

```ts
// mapper: o único lugar que sabe o formato do Payload
export function toCaseCard(doc: Case): CaseCard {
  return { slug: doc.slug, image: toImage(doc.heroImage, 'cases.heroImage'), … }
}
```

Trocar o nome de um campo quebra um mapper, não oito componentes.

Relacionamento não populado **derruba com a instrução do conserto** — imagem
quebrada em silêncio é pior. Mas campo vazio é outra coisa: o Payload não valida
obrigatórios em rascunho, então `ConteudoIncompleto` separa os dois casos, e o
preview mostra o que falta em vez de estourar.

### 4. Nenhuma página busca dado dentro de componente

Server Component resolve o dado e monta props. A parte interativa vira ilha
cliente que recebe tudo pronto — `cases-de-sucesso/lista-de-cases.tsx` é o
modelo.

⚠️ **Toda consulta a collection com rascunho escreve o filtro de status.** A
Local API roda com `overrideAccess: true`, então o `access.read` que esconde
rascunho do público não vale ali:

```ts
where: { _status: { equals: 'published' } }   // e `draft: rascunho` no preview
```

Seis consultas ficaram sem isso por meses sem sintoma nenhum, porque não havia
rascunho no banco. No dia em que apareceu o primeiro, `/solucoes` passou a
listar 18 ofertas e o mega-menu junto.

### 5. Schema muda por migração versionada (D-21)

`push: false`. Toda mudança de campo:

```bash
pnpm payload generate:types
pnpm payload migrate:create <nome>
pnpm payload migrate
```

Esquecer isso produz `column ... does not exist` em runtime, com o servidor de
pé — já aconteceu. `pnpm dev` **não** sincroniza schema.

### 6. URL nunca é escrita à mão

`lib/routes.ts` é a fonte. PT na raiz, EN em `/en`, com **slugs traduzidos**
(D-07); `proxy.ts` faz a ponte. Use `hrefDe('cases', locale, slug)`.

### 7. Nenhum segredo com prefixo `NEXT_PUBLIC_`

O prefixo injeta a variável no bundle do cliente. O CI reprova se `NEXT_PUBLIC_`
aparecer junto de `KEY`, `SECRET`, `TOKEN` ou `PASSWORD`. O `define` em
`legacy/vite.config.ts:12` **nunca** é portado.

### 8. Pixel decide, não a API do browser

Quando inspeção de estilo e captura discordam, a captura ganha. Já houve
divergência relatada por `getComputedStyle` que a imagem desmentia.

## Comandos

```bash
docker compose up -d                     # postgres + minio + web (:3000)
cd legacy && docker compose up -d        # gabarito (:3001) — só para a paridade (D-39)
pnpm dev · pnpm lint · pnpm typecheck · pnpm test
pnpm typegen                             # PageProps/LayoutProps antes do tsc em árvore limpa
pnpm seed                                # idempotente (fixtures do e2e só com SEED_FIXTURES=1)
pnpm exec tsx --env-file-if-exists=.env.local scripts/wp-import/import-posts.ts   # 207 artigos
pnpm exec tsx --env-file-if-exists=.env.local scripts/wp-import/import-jobs.ts    # 7 vagas
pnpm gate                                # build de produção + suíte e2e, sem o protótipo (D-39)
pnpm gate --baseline                     # regrava o gabarito a partir do legado (liga a paridade)
pnpm gate --sem-build                    # reaproveita o .next existente
pnpm gate --rota home --viewport desktop # paridade de 1 rota em 1 viewport, para iterar
PARIDADE_COM_PROTOTIPO=1 pnpm gate       # a suíte padrão mais a paridade inteira
# miniaturas do seletor "Adicionar Seção" (public/miniaturas-de-blocos/), dentro de web/, contra o dev
# em :3000 num banco SEM SEED_FIXTURES (foto de banco reprova). `--network host` e não host.docker.internal:
# o dev do Next recusa recurso pedido por outra origem e a página não hidrata — no Docker Desktop, ligar
# "Enable host networking" em Settings → Resources → Network.
docker run --rm --network host -e NEXT_URL=http://localhost:3000 -e GERAR_MINIATURAS=1 -v "$PWD":/work -w /work mcr.microsoft.com/playwright:v1.62.1-noble npx playwright test e2e/miniaturas.spec.ts --project=desktop
pnpm exec tsx --env-file-if-exists=.env.local scripts/wp-import/gerar-redirects.ts  # 273 linhas
git push origin main                     # deploy (D-44): CI valida e a VPS troca sozinha, com rollback; `main` só recebe merge da `migracao`
ssh root@2.25.131.197 /opt/atra/infra/backup/testar-restore.sh   # prova o backup em base limpa
```

`pnpm gate` é o único caminho: build de produção em :3100, suíte dentro da imagem
oficial do Playwright — a mesma no macOS e no CI, para uma falha valer nos dois.
`pnpm test:e2e` é o executor cru, usado por dentro do container.

Regravar gabarito exige justificativa no PR: apaga a evidência de regressão.

⚠️ `--baseline` **não reescreve o que passou dentro da tolerância.** Uma linha a
mais no rodapé muda ~2.000px numa página de 768×10906 — menos que os 0,1% — e o
arquivo de tablet fica como estava, enquanto desktop e mobile são regravados.
Ver um subconjunto dos gabaritos mudar é o esperado, não sinal de captura velha.

## Regressão visual

⚠️ **A paridade com o protótipo saiu do CI em 27/09 (D-39).** O gabarito é de
21/08, e o site mudou de propósito desde então (D-31, passada de 13/09): ele
reprovava as 11 rotas por decisão de design, não por regressão (P-30). O que o
CI roda agora é o `pnpm gate` padrão — smoke, comportamento
(`consultores`, `diagnostico-maturidade`, `chat-lead`, `cookies`), contraste nos
dois temas, o CSV inteiro de redirects e o axe —, e o deploy espera por ele.
`visual.spec.ts`, `baseline.spec.ts`, `paridade-ds.spec.ts` e o teste do legado
no smoke **ficam no repositório**, fora pelo `testIgnore` do
`playwright.config.ts`; `PARIDADE_COM_PROTOTIPO=1` os religa, e `--baseline` e
`--rota` ligam sozinhos. ⚠️ O preço: mudança visual não intencional não é mais
pega por pixel em rota nenhuma. O resto desta seção descreve a paridade para
quem a ligar.

⚠️ **O gabarito é capturado só no tema escuro.** O legado inicia em `dark`
(`App.tsx:2575`), o porte também, e a captura nunca clica no alternador. O tema
claro existe, tem botão fixo na tela — e ficou **sem nenhum teste até a Fase 5**:
o título do herói da home era branco sobre fundo branco, invisível, e o
protótipo tem o mesmo defeito. `e2e/contraste.spec.ts` é a rede que faltava. Ele
mede os **dois** temas e reprova só o que funciona no escuro e quebra no claro —
contraste baixo igual nos dois é escolha de design (D-15), não regressão.

**Rota com gabarito no legado entra em `ROTAS_COM_GABARITO` na mesma PR que a
porta.** Três rotas foram para "done" sem isso e saíram 30% a 57% mais curtas
que o gabarito, sem ninguém ver — o smoke confere que a página responde, não que
ela está inteira. Ver a nota da Fase 3 em `docs/03-plano/tasks.md`.



Limite de **0,1%** de pixels, em 3 viewports (375/768/1280), página inteira.

**Rota que lista conteúdo real sai do gate.** `/blog` e `/carreiras` saíram na
Fase 4b: o gabarito é uma captura do protótipo com 6 artigos e 6 vagas
fictícios, e a página nova mostra os 207 e as 7 de verdade. Nenhuma captura do
protótipo volta a bater, e regravar apagaria a evidência de regressão do resto
da página.

**Rota que diverge de propósito também sai (D-34).** `/consultores` saiu em
24/09: seis mudanças pedidas pelo dono entre 21 e 23/09 não existem no
protótipo, e um gabarito que mostra o desenho antigo reprova a decisão, não a
regressão. Capturar o próprio app e chamar de gabarito foi recusado — é o
espelho que `estrategia-de-testes.md` descreve. Quem cobre a rota agora é
`e2e/consultores.spec.ts` e o smoke. ⚠️ O preço: mudança visual não intencional
nessa rota não é mais pega por ninguém.

**Rota fora do ar também sai (D-36).** `/glossario` responde 404 desde 26/09,
com a página e os termos intactos no CMS; o smoke confere o 404.

São **11 rotas** em `ROTAS_COM_GABARITO`. Com a paridade ligada, são elas que
comparam; na suíte padrão, a mesma lista alimenta o contraste e o axe.

- Imagens entram **mascaradas**: o legado serve o JPEG original e o app novo
  serve variante reencodada pelo `next/image`. Divergem por projeto, não por
  regressão.
- `?e2e=1` congela carrossel e rotação nos dois apps (`lib/e2e.ts` de cada lado).
- `stabilize()` troca o `IntersectionObserver` por um que reporta visível na
  hora — **menos para âncoras**. Os cards animam a entrada com `whileInView`, e
  se o observer não disparar antes da captura o card fica 20px abaixo; era uma
  corrida que aparecia e sumia sem mudança de código. As âncoras ficam de fora
  porque o router do Next usa o mesmo observer para prefetch, e liberar todas
  trava o `networkidle`.
- A fonte do legado é servida de `legacy/public/fonts/` — os mesmos `.woff2` que
  o next/font baixou. Enquanto vinha do Google em tempo de execução, o legado
  renderizava 0,6% mais largo dentro do Linux.

## Armadilhas já pagas

| Sintoma | Causa |
|---|---|
| `Cannot find name 'PageProps'` | Tipos gerados pelo Next; rodar `pnpm typegen` |
| `Cannot find module '.../page.js'` após mover rota | `.next/types` velho → `rm -rf .next` |
| Admin sem estilo | Turbopack não processa SCSS de `node_modules` → `import '@payloadcms/next/css'` |
| Campo de rich text some | `importMap` desatualizado → `pnpm payload generate:importmap` |
| Servidor pendura minutos | `push: true` esperando resposta num prompt interativo |
| CSS de teste sem efeito | `<style>` anexado em `documentElement` some quando o parser monta `head` |
| `pnpm lint` acusa milhares de erros | Está lintando `playwright-report/` |
| Build do CI falha em `select from "cases"` | Postgres vazio: falta `pnpm payload migrate` |
| Seção sai alguns px mais alta e o `leading-*` "não pega" | `text-xl` define tamanho **e** entrelinha, então o `cn()` (tailwind-merge) descarta um `leading-tight` que venha **antes** dele. Pôr o tamanho primeiro. O legado sofre do mesmo mal ao contrário: em `SolutionAI.tsx:182` o `flex` anula o `hidden md:block`, e o menu fixo aparece no mobile |
| Texto localizado em branco depois de semear o 2º idioma | Layout reenviado sem os ids **de todos os níveis** — `items`, `metrics`, `bullets` também têm id. Usar `casarIds` (`scripts/seed/ids.ts`); já escondeu 800px em /sobre e 742px na página de solução |
| Consulta a uma collection com muitos blocos leva dezenas de segundos | O adapter Postgres faz um `LEFT JOIN LATERAL` por tipo de bloco, mesmo com `depth: 0`. Índice que só mostra cartão precisa de `select` |
| Gerador de migração trava sem imprimir nada | Remoção de coluna vira pergunta interativa do drizzle, que não roda sem TTY. Preferir migração aditiva; refundir as não commitadas quando não der |
| Campo novo aparece numa tabela de bloco que você não mexeu | Edição por `replace` de trecho: vários blocos têm campos com o mesmo rótulo (`Estilo`, `Título`), e o primeiro casamento não é o bloco que você quis. Confira o `ALTER TABLE` da migração **antes** de aplicar; se já aplicou, `pnpm payload migrate:down` desfaz só a última |
| Contador de números fica em `0` com `?e2e=1` | Só no servidor de dev: `congelado()` lê `window`, o HTML do servidor sai com `0` e a hidratação de desenvolvimento não reescreve o texto. Em produção — que é o que o `pnpm gate` compara — o número aparece certo. Não perseguir |
| Teste de `hover` fica repetindo e falhando dentro de um `toPass` | `hover()` só move o ponteiro: mover para onde ele **já está** não emite `mouseenter`, e o laço gasta o tempo todo repetindo um gesto que o browser ignora. Passar por outro elemento antes |
| Página estática não muda depois de mexer no seed | A home e as outras rotas de conteúdo são pré-renderizadas no build. Com `pnpm gate --sem-build` o servidor devolve o HTML antigo, e a comparação repete o **mesmo número de pixels** da corrida anterior. Depois de seed, gate inteiro |
| Conferir uma rota custa 9 minutos e a máquina | `pnpm gate --rota home --viewport desktop` roda 1 teste em vez de 207. O container do Playwright entra com `--cpus=4`. O gate completo fica para fechar a task |
| Faixa do carrossel divergindo inteira no aceite | `overflow-x-auto` guarda `scrollLeft` depois da rolagem vertical. `settle()` zera a rolagem horizontal de todo trilho — antes disso o gabarito saía deslocado 24px, sozinho respondendo por 92% dos pixels diferentes da home |
| Elemento com imagem some ou muda de altura só no aceite | `stabilize()` troca imagem por um PNG 1×1. Onde a caixa **não** é fixa a altura vira o quadrado esticado: um `<img>` no fluxo com `w-full h-full` dentro de `h-auto min-h-[400px]` foi a 452px no legado e ficou em 400 no porte com `next/image fill`. Copiar o markup do gabarito, não só as classes |
| Canvas do herói nunca repete entre duas capturas | A captura de página inteira **redimensiona a janela**; o `resize` recria as partículas e o gerador determinístico continua de onde parou, então cada recriação sorteia outro campo. `reiniciarAleatorio()` antes de repovoar, nos dois apps |
| Tabela do WordPress vira parágrafo solto, com 100% do texto preservado | `editorConfigFactory.default({ config })` devolve o editor **padrão** do Lexical, não o do projeto — a `EXPERIMENTAL_TableFeature` fica de fora. Tirar a config do próprio campo (`editorConfigFactory.fromField`) |
| Build morre em "took more than 60 seconds" com muitas páginas | Não é página quebrada, é fila: o Next usa `cpus - 1` workers, e nove instâncias do Payload disputam a máquina com o Postgres. `experimental.cpus` e `staticPageGenerationTimeout` em `next.config.ts` |
| Campo `unique` recusa um valor que não está duplicado | `%` no valor é **curinga** na checagem de unicidade. Um post do WP tem `%c2%b2` no slug, e só ele falhava, só ao gravar o 2º idioma — o 1º passa porque ainda não há linha com que colidir. Normalizar antes de gravar |
| Texto do CMS sai no idioma errado e não há erro nenhum | Campo **sem** `localized: true` num global que o seed grava duas vezes (`pt` e depois `en`): a segunda escrita sobrescreve a primeira, na mesma coluna. Aconteceu com `atra-ai` desde MIG-061 |
| Redirect de uma URL para ela mesma trava a página | Com `trailingSlash: false` (padrão) o Next normaliza a barra final **antes** do `redirects()`, então `/sobre/` → `/sobre` vira `/sobre` → `/sobre` e o navegador desiste com ERR_TOO_MANY_REDIRECTS. `redirectsDoNext` descarta `source === destination` |
| `redirects()` do Next não sabe responder 410 | Ele só emite 307/308. URL que sai de propósito é servida pelo `proxy.ts`. 410 e não 404: 404 é "não achei agora" e o robô volta, 410 é "não existe mais" e ele tira do índice |
| Página inicial do WordPress vira redirect na raiz | O WP devolve `/` como `link` da página marcada como front page. Virou a linha `/,,410` — o site inteiro fora do ar. O gerador agora recusa `from === '/'` |
| Arquivo de `docs/` não encontrado em container | **Três** lugares leem `redirects.csv` e cada container monta só o que precisa: o de dev (`/app`), o do gate (`/work`) e o build nativo. `docs/` entra como `/docs:ro` nos dois composes, e quem lê procura nos dois caminhos. Montar num só e esquecer os outros pôs o serviço `web` em laço de reinício — `next.config.ts` lê o arquivo ao carregar, e ENOENT ali mata o processo |
| Gate roda inteiro e mede o build errado | Servidor de uma corrida anterior segurando :3100. O `next start` novo sai com `EADDRINUSE` e a suíte testa o build velho, sem aviso — 240 testes com falhas plausíveis. `scripts/gate.mjs` agora aborta se a porta estiver ocupada |
| Página cresce 24px ao envolver um formulário | O Tailwind 4 trocou `space-y-*` de `margin-top` em `> * + *` para **`margin-bottom` em `> :not(:last-child)`**. Campo escondido no fim do `<form>` tira do último campo real a condição de último filho, e ele ganha um espaço que não existia. Escondidos vêm **antes**. E nada de `<fieldset>` em volta: com `display: contents` ele vira o único filho e o `space-y` some inteiro |
| Texto some ao trocar para o tema claro | Cor escrita sem par: `text-white` sem `dark:` sobre fundo que clareia, ou `text-text-main` sobre painel que fica escuro. O par é `text-slate-900 dark:text-white` — o valor **escuro depois**, porque é ele que o gabarito compara |
| Bloco de fundo grafite fica branco no tema claro (letra branca em fundo branco) | O Tailwind 4 **renomeou** `bg-gradient-to-*` para `bg-linear-to-*`; o nome antigo não gera `background-image` nenhum. O herói `bg-gradient-to-br from-[#12151c]…to-[#0e1015]` ficava **transparente**, e o `text-white` caía sobre a página. Some só no claro: no escuro a página atrás já é grafite, e **o gate só captura o escuro**. Portado em massa (`from-`/`via-`/`to-` seguem iguais; só a direção mudou). Idem `.text-gradient`: `bg-clip-text` clipava gradiente inexistente e o texto sumia |
| Auditoria de contraste acusa centenas de problemas | Dois motivos, os dois já pagos: o Tailwind 4 emite `oklab(...)` para cor com opacidade e regex de números lê errado (use canvas para normalizar); e `transition-colors duration-500` faz `getComputedStyle` devolver a cor **em movimento** — espere a transição antes de medir |
| Rascunho aparece no site | A Local API roda com **`overrideAccess: true`**: o `access.read` da collection, que filtra `_status` para o público, **não se aplica** a consulta de página. Toda listagem precisa do `where: { _status: { equals: 'published' } }` escrito. Ficou invisível até existir o primeiro rascunho |
| `unique` recusa e o erro aponta para um bloco que está preenchido | Atualizar documento **publicado** revalida os obrigatórios **do idioma gravado**. Mandar só nome e slug para `en` faz o Payload recusar por "Título inválido" nos blocos, que estão vazios naquele idioma. Reenviar o layout com `casarIds` |
| Rota `/en/<coleção>/<slug>` dá 404 com `fallback: true` ligado | O fallback resolve a **leitura**, não a **consulta**: `where: { slug: { equals } }` bate na coluna do locale, que está nula. Gravar o slug nos dois idiomas |
| Item de listagem no inglês leva a 404 (menu de Soluções, blog, webinars, faixa de parceiros, sitemap) | A mesma armadilha pelo outro lado: a consulta **em inglês com fallback** devolve o slug **português** do documento criado só em português, e o link montado com ele cai na rota acima. Toda listagem cujo cartão abre o item filtra com `ondeExisteNoIdioma` (`lib/existe-no-idioma.ts`), que põe `slug exists` no `where` — e o `where` não sofre fallback (D-69). URL inglesa montada fora de listagem sai do slug **inglês**, lido com `fallbackLocale: false` |
| Link do inglês passa por um 308 (`/en/sobre` → `/en/about`) ou leva ao português (`/contato`) | Os campos de link do admin não são `localized`: um valor para os dois idiomas. Desde a D-71 o site traduz sozinho: mapper entrega o destino cru, e `comLinksNoIdioma` (`lib/traduzir-links.ts`), no servidor, leva ao inglês a seção, a inicial e o item que **existe** no inglês (slug inglês, D-69), em lote, uma consulta por collection. A regra do 308 e a dos links é uma só, `caminhoComAlias` (`lib/routes.ts`). Página de blocos nova chama `comLinksNoIdioma`, como chama `comContato`; campo de destino com nome diferente de `href`/`ctaHref`/`secondaryHref` entra em `lib/links-no-idioma.ts`. Texto rico só traduz seção |
| Post importado é criado e apagado na mesma corrida | O hook de `slugField` normaliza o slug, e um post do WP tem `%c2%b2` no dele. Comparar por slug para achar o que remover perde exatamente esse; comparar pelos **ids que a importação tocou** |
| Overlay acusa `key` faltando numa "lista" que não existe | Elemento criado num Server Component e passado como **prop** para componente de cliente (a `Casca` recebe cabeçalho, rodapé e alternador assim). Ele atravessa o RSC com `_store.validated` em 0, o `jsxs` não consegue marcá-lo, e o reconciliador trata como lista dinâmica. Chave constante resolve. React avisa **uma vez por pai**: keyar só o primeiro muda o aviso de alvo |
| Deploy publica HTML velho com o log dizendo "563 páginas geradas" | O BuildKit reaproveita a camada de `COPY --from=build` do runner mesmo com o estágio build refeito — `--no-cache-filter build` não invalida quem copia dele. Invalidar **os dois**: `--no-cache-filter build,runner` |
| Caddy entra em laço de reinício com "illegal base64 data" após um script rodar | `source .env.prod` num script bash: o hash bcrypt guarda `$$` (escape do compose) e o bash expande para o **PID**; o compose dá precedência ao ambiente do shell sobre o `--env-file`. Nunca fazer source do arquivo — extrair variável por texto |
| Teste de restore passa com banco vazio | `pg_restore --jobs` por stdin **aborta sem restaurar nada** (paralelismo exige arquivo posicionável) e o veredito morria mudo: `docker compose exec -T` dentro de `while read` come o stdin do laço, e `[ -z ] && continue` devolve 1 sob `set -e`. Três armadilhas no mesmo script |
| Seed sobe as mesmas imagens de novo a cada corrida | A collection `Media` converte todo upload para **WebP** (`formatOptions`), então o `.jpg` que subiu vira `.webp` no `filename` e um `where: { filename: { equals: nome } }` nunca casa. Deduplicar pelo nome **sem extensão**, com `contains` |
| CI morre em "pull access denied for minio/minio" antes de rodar um teste | O MinIO tirou as imagens públicas do Docker Hub e do quay.io (set/2026). Dev e CI usam o fork `pgsty/minio`, preso por digest, que já traz o `mc`. Produção ainda depende do cache da VPS — P-32 |
| Migração de dados roda verde e a página continua como antes | Em **banco novo** o `migrate` roda antes de existir o conteúdo, a trava da migração não acha a página e pula — e a migração fica marcada como feita. `import-solutions.ts` chama as duas montagens (Alocação e as 11) no fim por isso, e `import-segments.ts` a dos 8 segmentos. E os importadores só reescrevem página ainda no formato deles (ou no do seed de teste, só o herói): rodado de novo num banco local em 27/09, ele tinha apagado a Alocação remontada |
| Seed ou build do CI quebra em `relation "..." does not exist` com o passo de migração verde | O CLI do Payload carrega o `tsx` num worker e dispara com `void start()`: quando o carregamento empaca, o Node sai com **0 e sem imprimir nada**. Aconteceu duas vezes em 28/09. `pnpm migrate` (`web/scripts/migrar.mjs`) só aceita sucesso se o Payload disser "Done." ou "No migrations to run.", e tenta até 3 vezes; CI, imagem `migrator` e compose de produção usam ele. `pnpm payload migrate` direto continua valendo no dev, mas não prova nada |
| CI morre no `migrate` em "column ... does not exist" numa migração **antiga**, que já passou mil vezes | Migração de dados usa a Local API com o config **de hoje**. Campo novo num bloco vira coluna no SELECT de toda consulta à collection, e em banco novo a migração antiga roda antes da coluna existir. Só as que consultam a collection inteira caem — filtro por slug em banco vazio pula o SELECT pesado, por isso o bug se esconde. Criar a coluna numa migração idempotente datada antes da primeira migração de dados (`20260927_215400_partner_showcase_source`) e testar com `pnpm migrate` num banco zerado. ⚠️ **Collection nova cai na mesma armadilha por outra porta** (02/10, `press`): ela ganha uma coluna em `payload_locked_documents_rels`, que o Payload consulta a cada `update` — `20260927_215500_locked_documents_press` |
| Redirect feito de dentro da página responde com o `Location` em dobro (`"/blog, /blog"`), só em produção | `permanentRedirect()` numa rota pré-montada: o Next guarda o redirect como resultado e, da segunda visita em diante, soma o cabeçalho guardado ao da resposta. O dev não guarda nada e mostra um só — o e2e do CI pegou, e só no projeto que rodou depois do primeiro. Redirect fixo vai na lista (`lib/redirects.ts` → `redirects()` do `next.config.ts`), que responde antes de a rota existir |
| Título do menu sai com "De" maiúsculo ("Fábrica De Soluções De Dados") | A classe `capitalize` do Tailwind põe maiúscula em **toda** palavra, inclusive preposição. Servia para os títulos em minúscula do WordPress; texto que já vem certo do admin não leva a classe |
| Link colado no LinkedIn ou WhatsApp sai sem imagem; `og:image` aponta para `http://localhost:3000` | A mídia do CMS chega como caminho (`/api/media/file/…`) e o Next completa metatag relativa com a `metadataBase`, que sem ninguém definir é `localhost:3000` — o `NEXT_PUBLIC_SITE_URL` do build não entra nisso. `metadataDe` manda a imagem absoluta (`absoluta()`, de `lib/seo.ts`) e o layout define `metadataBase`. ⚠️ O CI não pega: lá a origem do site **é** `localhost:3000`. Para ver, suba o dev com outra `NEXT_PUBLIC_SITE_URL` |
| Página funciona no dev e dá 404 na homologação | O conteúdo dela nasce de **seed**, e o deploy roda migração, não seed. Foi o caso do carrossel da home e da página do RC18 (28/09): o banner e o botão de Bancos levavam a 404. Conteúdo novo que precisa chegar a um ambiente que já existe vem por **migração de dados com trava** (cria só se não existir, não toca no que foi editado no admin), com o texto num módulo que o seed também importa — ver `scripts/seed/rc18-conteudo.ts` |
| Imagem do legado sai maior que a do app novo no gabarito | `stabilize()` troca mídia remota por um PNG 1×1, e a mídia **local** do legado (`/src/assets/images/`) precisa entrar na mesma lista. Só para requisição de imagem: o Vite serve o *import de módulo* pelo mesmo caminho, e stubar aquilo esvazia a página |
| Campo do bloco em branco no inglês mostra o texto em português | O Payload preenche campo de **texto** vazio (`''` também) com o idioma de reserva, no `afterRead`. Não há como gravar "nada" em `en` com texto em `pt`. A chamada dos webinars tinha um "fim do título" e o inglês saía "Webinars técnicos" — o desenho certo é o trecho em destaque **dentro** do título, como o herói faz (D-55) |
| Migração "só marca um campo" e a página sai despublicada, ou com texto que ninguém aprovou | `payload.update` numa collection com rascunho parte da **última versão**, não da publicada: com rascunho pendente no admin, o update publica o rascunho — ou leva o `_status: 'draft'` dele para a página. Campo de controle em página que já existe vai por SQL, na tabela e em `_<coleção>_v` (todas as versões, para restaurar versão antiga não apagar a marca). Ver a marca de Carreiras e Insights em `20261005_230000_paginas_mestras_conteudo` |
| Deploy volta para a versão anterior e o site quebra em `relation "..." does not exist` | `deploy.sh` **migra antes de trocar** e a volta (healthcheck reprovado, ou revert) devolve o código antigo **sem desfazer migração**. Migração que apaga tabela ou coluna que o código antigo ainda lê torna a volta impossível — e basta ser tabela de bloco: o adapter faz JOIN em todas a cada consulta à collection. Exclusão vai numa publicação **depois** da que parou de ler (06/10: a das tabelas antigas da Insights foi adiada, `EXCLUSAO_ADIADA` em `20261005_223123_insights_automatica`). Para conferir, comparar o `.json` da última migração da `main` com o `information_schema` de um banco migrado com o código novo |
| O menu mostra o endereço novo de uma solução e o clique cai num endereço antigo, em 404 | A editora deu à página um slug que é **origem de um redirect fixo** (`SOLUCOES_QUE_MUDARAM`, em `lib/redirects.ts`). A lista do `redirects()` responde **antes** de a rota existir: a página nunca abre. Foi Customer 360 e Master Data Management em 06/10, quando a solução combinada foi dividida em duas com os slugs do site antigo. Liberar é pôr o slug em `ENDERECOS_REOCUPADOS`; o campo de slug da solução agora recusa os que ainda redirecionam, dizendo para onde. ⚠️ Solução criada no admin não existe no banco do CI: destino dela no `redirects.csv` entra em `CRIADAS_NO_ADMIN` (`e2e/redirects.spec.ts`) |
| `hreflang` de artigo, case ou solução aponta para `/en/<seção>/<slug-pt>`, que dá 404 ou abre outro documento | A rota passava ao `metadataDe` só o slug da própria página, e ele montava a versão do outro idioma com esse slug — mas o slug é localizado (D-07): os 4 cases têm slug próprio no inglês. Página de item passa `versoes` (`versoesDoItem`, uma consulta com `locale: 'all'`, que traz os dois idiomas sem fallback, e `select` só do slug e do texto). ⚠️ O critério é o do **sitemap** (`versoesDe` → `versaoInglesa`: slug no inglês **e** texto diferente do português), não o das listagens (`ondeExisteNoIdioma`): página e sitemap não podem declarar ao Google pares diferentes. Um idioma só não é par: sem inglês, não sai `hreflang` nenhum, nem `x-default`, nos dois idiomas |
| Resultado do diagnóstico e avisos de formulário nunca chegam, sem erro na tela | O Resend nunca teve o domínio atra.com.br verificado (sem `resend._domainkey` no DNS) e recusava o remetente; o `try/catch` de `enviarAviso` só loga. Desde a D-78 o envio é SMTP pelo Google Workspace (`SMTP_*`, `docs/05-operacao/email-pelo-google-workspace.md`). O sinal no admin é "Resultado enviado em" vazio no lead |
| Botão do e-mail do diagnóstico que a RD manda chega sem link | A variável do botão é `cf_quiz_link_resultado`, e lead de antes da D-79 (28/10) não tem token: a RD preenche vazio e o leitor de e-mail tira o link. O token nasce no envio (`link-do-resultado.ts`) e a página é `/diagnostico-maturidade/resultado/<token>`. Campo `cf_` novo só vai depois de criado na conta da RD — inexistente, ela recusa a conversão inteira |
| Tradução da fila gravada no banco e o site mostrando o português | `revalidatePath` fora de requisição lança ("static generation store missing"), e a fila do Payload roda no `cron` do processo, não numa visita. O `try/catch` do `revalidarSite` engolia: 202 artigos da carga do inglês ficaram atrás do cache até alguém salvar algo no admin (28/10). Fora de requisição, o processo pede a si mesmo `POST /api/revalidar` com um token de memória (`lib/revalidacao-de-fora.ts`) |

## Estado

Fases 1, 2, 3 e 4a concluídas: fundação, fatia vertical de cases, casca do site,
Live Preview, as 20 rotas do protótipo (12 sob o gate visual ao fechar a Fase
3) e o conteúdo do protótipo dentro do CMS.

Desde a 4a **nada do site vem do repositório nem do WordPress**: clientes,
depoimentos, contato, rodapé e o logo saíram de arrays e módulos escritos à mão
e viraram collection, global e mídia. Se aparecer uma lista de conteúdo dentro
de `lib/` ou de um bloco, é resíduo — o lugar dela é o CMS.

A 4b importou o WordPress: **207 artigos** com corpo, imagem e links internos
reescritos, **287 imagens** e as **7 vagas** (não 6 — uma abriu depois do
levantamento). A 4c trouxe as **8 verticais** para `/segmentos` (remontadas em
27/09 no padrão das soluções por `20260927_235930_segmentos_do_wordpress`, com
o texto literal em `src/migrations/arquivos/segmentos-wp/`) e a página legal
para `/politicas-e-termos`, e o `redirects.csv` fechou em **261 linhas** (273 desde 03/10: +6 de 01/10, com os 6
artigos publicados depois da carga — eles chegam pela migração
`20261002_120000_posts_novos_do_wordpress`; o que vier depois entra por
`import-posts.ts --so-novos`, que não regrava os que já existem), com a
geração reprovando se alguma URL do WordPress ficar sem destino.

⚠️ **Desde 02/10 (D-52) o menu de Soluções tem estrutura nova**: 4 abas
(`lib/abas-de-solucoes.ts`) e 18 soluções criadas pela migração
`20261002_213000_nova_estrutura_de_solucoes`, cada uma com página-esqueleto
(topo e faixa final) para o time da ATRA preencher no admin. As 18 antigas — as
6 do protótipo e as 12 do WordPress de que o parágrafo abaixo fala — foram
**apagadas**, e `import-solutions.ts` está aposentado. A RC18 ficou.

⚠️ **As vagas mudam no WordPress até a virada.** A carga de 25/08 trouxe 7; em
03/10 o WordPress tinha 9 (4 fechadas, 6 novas). A sincronia é
`scripts/wp-import/exportar-vagas.ts` + uma migração de dados
(`20261003_120000_vagas_do_wordpress`), que cria, atualiza só vaga intocada no
admin e despublica as fechadas da lista. **Repetir na semana da virada**, com a
data da trava (`FIM_DA_CARGA`) avançada para a da sincronia anterior.

**MIG-084** (P-27) segue em pendência — o WP tem 1 categoria e 0 tags, não há
taxonomia para mapear, e classificar não é migrar. **MIG-093** foi destravada:
P-16 foi respondida em 21/08 com **publicar**, as 12 soluções do WP entraram
publicadas e o site tem **18 ofertas** no menu e em `/solucoes`. ⚠️ Num banco
local elas só ganham conteúdo real com
`scripts/wp-import/import-solutions.ts`: a fixture do seed escreve "Texto de
exemplo" nelas, e foi isso — não rascunho vazando — que a crítica do Impeccable
de 10/09 viu no mega-menu. Desde 27/09 as 12 do WordPress saem do importador
**remontadas** no padrão das soluções desenhadas (cartões, imagem no herói,
parceiros, formulário): a Alocação pela migração de 26/09 e as outras 11 por
`20260927_235900_solucoes_do_wordpress`, com o texto literal em
`src/migrations/arquivos/solucoes-wp/`.

⚠️ **Conteúdo de verdade não vem do `pnpm seed`.** Os artigos e as vagas entram
por `scripts/wp-import/`; o seed só cria fixtures de teste, e agora **exige
`SEED_FIXTURES=1`** — que só o CI liga. Sem isso, doze itens inventados iriam ao
ar assinados pela ATRA no cutover.

A mesma chave guarda as **imagens do protótipo** (D-27). O legado ilustra 35
pontos com foto do Unsplash e do `picsum.photos`; o site novo põe marcador em
todos — `capa-pendente` nas capas, monograma nos 4 retratos de depoimento. Com
`SEED_FIXTURES=1` a foto do gabarito entra no lugar — é o que torna a revisão
interna legível sem pôr foto de banco no ar. Os arquivos ficam em
`legacy/public/imagens/`, com `PROVENIENCIA.md` ao lado; o mapa ponto→arquivo é
`scripts/seed/imagens-do-prototipo.ts`, e a URL de origem vai para o campo
`credit` da mídia.

Desde 24/08 o site roda **em homologação numa VPS** (`srv1927832.hstgr.cloud`,
Hostinger KVM2, com `noindex`; a senha saiu em 01/10, D-45), com o conteúdo real completo.
**`git push` na `main` é o deploy** (D-44; até 01/10 era a `migracao`): CI valida (lint, types, gate) e a VPS
rebuilda, migra e troca com healthcheck e rollback — `infra/deploy/deploy.sh` e
o job `deploy` do `ci.yml`. Backup diário com restore **verificado por
contagem** (`infra/backup/`). E **publicar no CMS atualiza o site sem deploy**
(MIG-143, `hooks/revalidar.ts`): o hook chama `revalidatePath` em processo —
a nota antiga de "estático não muda depois do seed" segue valendo só para o
`gate --sem-build`.

O **e2e do CI foi religado em 27/09 (D-39)**, depois de desligado desde 26/08
por decisão do Leonardo, para iterar em homologação. Voltou **sem** a paridade
com o protótipo, e o deploy voltou a esperar por ele (`needs: [verify, e2e]`).
A primeira execução verde na `migracao` é o que fecha o pré-requisito do
runbook de cutover.

**D-29 (03/09, MIG-148–150)** ligou os leads ao RD Station por hook
`afterChange` em `form-submissions`, e a **D-54 (02/10, MIG-157)** trocou o alvo:
é o **RD Station Marketing** (os formulários da ATRA vivem lá), não o CRM.
`hooks/sincronizar-rd.ts` + `lib/rd-marketing.ts` mandam cada lead comercial
como **conversão**, com as tags do formulário — a candidatura com currículo
fica fora, e o Trabalhe Conosco também, desde a **D-67** (22/10): da D-62 à
D-67 ele foi, e cada inscrição gastava um lead do plano do RD. O aviso de
privacidade dele mora em Sistema → Contato → Candidaturas e não trava nada;
as duas colunas antigas em `integrations` saíram uma publicação depois
(`20261022_234755_drop_talent_pool_rd_columns`, exclusão adiada); a newsletter vai na
hora, sem o e-mail de confirmação desde a **D-64** (16/10) — a action carimba
`confirmedAt` no envio, e inscrição antiga sem a data fica fora; sem
`RDSTATION_MARKETING_API_KEY` é inerte (o admin mostra "Chave
do RD: Ausente") e `rd.syncedAt` vazio denuncia no admin; qualquer edição do doc
não sincronizado tenta de novo. ⚠️ O resultado é gravado com `db.updateOne` e o
`req`: sem o `req` roda fora da transação do `create` e morre em "NotFound";
com `payload.update`, uma falha desfaria a transação do próprio lead (achado
na D-62). Identificadores de conversão (com espaço e acento, como no RD), tags,
liga/desliga e o opt-in de campos `cf_*` moram no global `integrations` — menos
o do e-book: desde a **D-63** cada um vai com o próprio (campo do material;
vazio, `ebook-<slug>`), e o de "Download de material" virou só o liga/desliga;
o id
do monitoramento do RD, em `tracking`, atrás do aceite de
marketing (consentimento v3). ⚠️ A chave certa é a **Chave de API** da App Store
do RD, não o token público/privado da API 1.x; e `RDSTATION_CRM_TOKEN` nunca
esteve na lista do compose de produção. E o chat ganhou convite
de lead inline (kind `chat-lead`, `actions/chat-lead.ts`, cartão em
`chat/convite-lead.tsx`): aparece após N mensagens **do visitante**, grava
`chatContext` só com o que ele digitou (P-20 parcial), e são **três chaves**
para ligar — `ENABLE_CHAT_LEAD` (env), toggle no global `atra-ai`, e
`consentNotice` preenchido (nasce vazio até P-14; produção espera P-14). O
estado vazio de `/chat` não muda: o gabarito do gate segue válido.

**D-30 (03/09, MIG-151–156)** é o consentimento de cookies: 3 categorias
(essencial isenta; **estatística** = GA4/GTM com Consent Mode v2, dupla chave
id do container + aceite; **marketing** = a captura de UTM, reclassificada
para opt-in — a UTM da chegada espera em memória e só persiste com aceite —,
e a Lusha desde a D-40). **D-40 (27/09)** tirou os ids do ambiente: GTM e
Lusha moram no global `tracking` (Sistema → Rastreamento), só admin edita,
formato fechado, e o consentimento subiu para a versão 2.
Cookie `atra-consent` versionado guarda a escolha; ilhas conversam por
CustomEvent (`atra:consentimento`). Vídeo de webinar é click-to-load, fora do
banner. Mesmo gate de código de D-29: `bannerMessage` (global `cookie-consent`)
nasce vazio até P-14, e sem ele nada renderiza — gabarito do gate intacto.

**D-55 (05/10)** pôs as **páginas de cada seção** no CMS: Soluções, Segmentos,
Consultores, Insights, Blog, Webinars, Cases, ATRA na mídia, E-books e Carreiras
são páginas de Páginas marcadas por **Página-mestra de** (`masterOf`), achadas
pela seção e não pelo slug. As rotas são casca fina (`resolverPaginaMestra` +
`PaginaMestra`); a parte automática é bloco (`components/secoes/`), com as
consultas em `lib/conteudo-da-secao.ts`. Página-mestra **não se apaga**
(despublicada, a rota dá 404) e o slug fica travado. A Insights se monta
sozinha: os 3 primeiros de cada tipo e "Ver todos". As tabelas dos cartões
antigos da Insights (`EXCLUSAO_ADIADA`) saem em
`20261015_120000_insights_apaga_tabelas_antigas`, depois de seis publicações
sem ler. ⚠️ A rota de seção que
responder 404 de repente é página-mestra que não chegou ao banco — o conteúdo
vem da migração `20261005_230000_paginas_mestras_conteudo`, e Carreiras e
Insights só são marcadas depois do seed em banco novo.

**D-56 (07/10)**: no diagnóstico de maturidade, as **regulações de cada setor**
são escolhidas no admin (grupo `regulations` do global), e não mais só no código
gerado do HTML do Roger. A lista vale para a etiqueta do perfil, para as
etiquetas de cada pergunta **e para as lacunas do resultado** — por isso o motor
recebe `regulacoes` como parâmetro (`lib/diagnostico-maturidade/regulacoes.ts`),
com a lista do Roger como padrão, que é o que `motor.test.ts` compara com o
original. Cada setor só oferece o que as perguntas dele avaliam. ⚠️ Regenerar
`dados.ts` com regulação nova muda as opções dos campos: pede `migrate:create`.
**D-57 (08/10)**: a linha "Impactos avaliados" (perfil e e-mail) mostra o
**órgão**, não a norma — `impactosNoPerfil`, em `perfil.ts`, pedido do Roger. É
só o resumo: perguntas, lacunas e lead seguem norma por norma, e o HTML dele não
foi editado.

**D-60 (09/10)**: a ATRA AI recebe, a cada conversa, o **catálogo do que está
publicado** (`lib/catalogo-da-ia.ts`: soluções, segmentos, cases, webinars,
e-books, artigos e páginas) e recomenda por código — `[UI_CONTEUDO:S12]`. O
modelo **não escreve endereço**: `lib/referencias-da-ia.ts` confere a resposta
no servidor e só deixa passar cartão de item que existe e link do catálogo. As
regras e o formato da etiqueta moram em `lib/instrucao-da-ia.ts`, não no texto
do admin; os tipos recomendáveis, sim (`recommends`, no global `atra-ai`).
Os **limites da conversa** também são do código: o assistente não define preço
nem condição de contratação (10/10), e a temperatura é 0,3.
⚠️ O cache do catálogo é zerado por `revalidarSite()`: collection nova que deva
entrar no catálogo precisa estar no gancho (`payload.config.ts`). ⚠️ Não há
`GEMINI_API_KEY` no ambiente local: a conversa de verdade só se testa em
homologação.

**D-73 (26/10)**: a ATRA AI responde **pelo conteúdo do site, e só por ele**.
O texto de tudo o que o catálogo lista vira trechos com embedding na tabela
`ai_chunks` (**pgvector**), e a cada mensagem os 6 mais próximos entram no fim
da instrução (`lib/busca-da-ia/`). Três guardrails: regra de escopo nos
limites de `lib/instrucao-da-ia.ts`; o **porteiro** (`lib/porteiro-da-ia.ts`),
que classifica a mensagem em JSON fechado e, se for `fora`, devolve a resposta
do admin sem chamar o modelo; e a proibição de completar com conhecimento geral
quando a busca não acha nada. O índice se refaz sozinho (primeira conversa do
processo; 15 s depois de uma publicação, `busca-da-ia/agenda.ts`) e só manda ao
Gemini o trecho cujo hash mudou. ⚠️ `ai_chunks` vive **fora** do Payload (SQL
escrito na migração `20261026_194552_busca_da_ia`); o retrato `.json` não a
conhece, e é isso que impede o `migrate:create` de apagá-la. ⚠️ O Postgres é
**imagem nossa** (`infra/postgres/`, a mesma `17-alpine` com o pgvector
compilado): a `pgvector/pgvector` é Debian, e a ordenação de texto do glibc
invalidaria os índices de texto do volume criado no musl. ⚠️ Collection nova
com página de item precisa entrar no catálogo **e** em `paragrafosPublicados`
(`busca-da-ia/indice.ts`) — fora dele, o item vira só título e resumo na busca.

**D-75 (27/10)**: a ATRA AI indica **Carreiras** (`P-CARREIRAS`) só a quem
quer trabalhar na ATRA, e a essa pessoa nunca o WhatsApp do comercial nem
Consultores; não afirma quais vagas estão abertas. Páginas de parceiro entram
no catálogo (tipo `parceiro`, código `R<id>`, sob o interruptor "Páginas"), e
os perfis de `specialist-roles` entram no texto de `P-CONSULTORES` na busca
(`busca-da-ia/perfis.ts`). O limite 4 proíbe oferecer "agendar".

**D-76 (28/10)**: o **Diagnóstico de Maturidade** tem versão inglesa em
`/en/data-maturity-assessment` — tela (`lib/diagnostico-maturidade/tela.ts`),
perguntas e roadmap (`ingles.ts`) e o e-mail do resultado, no idioma do campo
escondido `idioma`. ⚠️ **O que a ATRA lê fica em português**: lead gravado,
RD Station (as automações da Taciane leem o nível e o roadmap) e o aviso à
caixa do diagnóstico. A tradução é só de exibição (`perguntaNoIdioma`): o
índice da alternativa e a conta são os da base. HTML novo do Roger reprova
`ingles.test.ts` até o inglês acompanhar. O global é lido no inglês **sem**
fallback, e o vazio sai do `PADRAO_DO_DIAGNOSTICO_EN`.

**D-69 (23/10, task #52)**: no inglês, o que não tem versão inglesa não
aparece. Existe no inglês o documento com **slug gravado no inglês** — a regra
do catálogo, agora de toda listagem que abre o item (menu, índices, carrosséis
de seção, Insights, vagas do CMS, parceiros), aplicada no `where` por
`ondeExisteNoIdioma`. **Não** é o `temIngles` do sitemap: o inglês copiado do
português (as 18 soluções da D-52) continua aparecendo. O sitemap exige os
dois e monta a URL inglesa com o slug inglês. Customer 360, Agroindústria e
Bancos foram renomeados só no português e abrem no inglês com nome e endereço
antigos — conserto no admin. Listagem nova de collection com página de item
**nasce** com o corte.

**D-66 (20/10, tasks 048–054)**: o marketing monta formulários em **Conteúdo →
Formulários** (`collections/Forms.ts`) e os põe em qualquer página com a seção
**Formulário** (`formSection`). Cada um leva no próprio cadastro o
identificador de conversão, as tags e o `cf_` de cada pergunta. O envio
(`actions/formularios-do-admin.ts`) confere tudo contra o formulário
**publicado**, grava o kind `custom-form` (respostas e consentimento travados
contra edição) e o gancho do RD lê o formulário pelo id (`comFormulario`). A
seção recebe o formulário populado pela consulta da página: por isso `toBlocos`
pede o 3º argumento (`locale`, `rascunho`), e formulário fora do ar tira a seção
da lista. ⚠️ A Server Action vai **direto** ao `useActionState`
(`enviarFormularioDoAdminNoEstado`): embrulhada numa função do navegador, o
envio sem JavaScript deixaria de funcionar. ⚠️ Bloco novo com relação para
collection nova pede a antecipada **sem** a chave estrangeira
(`20260927_220000_secao_formulario_antecipada`): em banco novo a tabela da
collection ainda não existe ali. O e2e (`e2e/formulario-do-admin.spec.ts`) envia
com `x-real-ip` próprio, para não gastar a cota de 5 envios por IP da suíte. Com
`SEED_FIXTURES=1`, `scripts/seed/formulario-de-teste.ts` põe dois formulários em
`/solucoes/ia-generativa-e-agentes-conversacionais` — e com isso o contraste e o
axe da suíte medem a seção. Ele fica **por último** no `run.mjs`: as migrações de
dados do passo anterior regravam páginas.

**D-70 (23/10)**: os artigos do Blog se traduzem no admin pelo plugin
`@focus-reactive/payload-plugin-translator`, com o Gemini da ATRA AI
(`lib/traducao.ts`). Quem edita pede; a fila (`payload_jobs`) manda um por
minuto e grava **rascunho** no idioma de destino. ⚠️ O Gemini responde 503 a
`json_schema` no endereço compatível com a OpenAI: o pedido vai com
`json_object`. ⚠️ O agendador da fila só começa quando o admin é aberto
(`cron` do `initReq`), não no build nem em script.

**D-74 (27/10)**: o inglês **se traduz sozinho** ao publicar o português, em 12
collections (`lib/traducao-automatica.ts`, `withAutoTranslate` do mesmo
plugin), e vai ao ar **sem revisão** — escolha do Leonardo. Três trancas: o
interruptor em Sistema → Integrações (nasce desligado), a `GEMINI_API_KEY` e a
caixa "Inglês revisado à mão" de cada documento, que segura o inglês escrito à
mão. O slug nunca vai à IA. ⚠️ `req.context` é **trocado** a cada chamada da
Local API com o `req`: leia depois da consulta, não antes — foi assim que a
trava ficou sem efeito na primeira versão. ⚠️ A trava é coluna em cada
collection: collection nova na tradução automática pede antecipada própria
(`20260927_215960_trava_do_ingles_antecipada`), e por isso `press` e `forms`
ficaram fora. O botão PT/EN do cabeçalho lê o par no `<link hreflang>` da
página.

**D-77 (28/10)**: o **espanhol**, em `/es`, com slugs de seção em espanhol
(`lib/routes.ts`) e o dos documentos copiado do português (o slug não vai à
IA). Traduz-se sozinho como o inglês, com interruptor e trava próprios
(`spanishLocked`); quando só um idioma está aberto, `decidirTraducaoAutomatica`
enfileira direto no fluxo do plugin, que só sabe "todos os alvos ou nenhum". Os
**globais** se traduzem só para o espanhol (`lib/traducao-de-globais.ts`,
tarefa `traduzir-global`), reaproveitando os ids das linhas do português. O
seletor do cabeçalho é o `DropdownMenu` do shadcn/ui, copiado à mão para
`components/ui/` com os nossos tokens. O Diagnóstico de Maturidade em
espanhol mora em `lib/diagnostico-maturidade/espanhol.ts`, e todo texto
traduzido do diagnóstico se pede a `traducaoDe(idioma)` (`traducoes.ts`).
⚠️ Idioma novo: `LOCALES` e todo
`Record<Locale, …>` reprovam no `tsc` até ganharem o texto — é a lista do que
falta. ⚠️ Em banco novo a cópia de slugs roda de novo no fim do seed
(`migracoes-de-dados.ts`); sem ela o `/es` do CI dá 404 até na inicial.

**D-72 (24/10)**: a VM do Google virou a produção. O Caddyfile serve só
`SITE_HOST` (`www.atra.com.br`), sem `noindex` nem `robots.txt` bloqueando, e
`REDIRECT_HOSTS` — `atra.com.br`, `atra.digital`, `atrainformatica.com.br`,
com e sem `www`, e `atra-hmg.duckdns.org` — responde 301 para `SITE_URL{uri}`.
⚠️ Domínio novo entra em `REDIRECT_HOSTS`, nunca em `SITE_HOST`: no segundo é
conteúdo duplicado. E `REDIRECT_HOSTS` vazio cai num `localhost` de propósito —
bloco sem nome faz o Caddy recusar o arquivo inteiro.

**D-46 (01/10)** é a observabilidade: Sentry ligado nos três lados e **inerte sem
`SENTRY_DSN`**, uptime pelo workflow `uptime.yml` (issue com etiqueta `uptime`),
containers logando no journald e o Caddy com log de acesso em arquivo.

**D-68 (23/10)** revê o uptime: o cron do GitHub rodava de 3 em 3 a 8 em 8
horas, não a cada 5 minutos. A checagem vai para o **Google Cloud Monitoring**
— `/api/health` a cada minuto, de 3 regiões, e-mail quando 2 delas falham por 3
minutos seguidos, mais o aviso de certificado com menos de 20 dias. Quem cria é
G-ferrari ou Leonardo, com `infra/monitoramento/criar-checagem-google.sh`
(projeto, e-mail e URL por parâmetro, nunca no repositório; rodar de novo
acerta, não duplica). A de `www.atra.com.br` existe e o teste chegou em 26/10,
então o `uptime.yml` perdeu o `schedule` e ficou só manual. ⚠️ Antes de
remover a checagem do Google, o `schedule` volta — senão nada vigia o site. Runbook
em `docs/05-operacao/monitoramento-de-uptime.md`.

**D-41 (29/09)** tirou a integração com o **ATRAIR** do ambiente: o global
`integrations` (Sistema → Integrações, só admin) tem **duas chaves** —
`jobsFeed`, a grade de `/carreiras`, e `talentPool`, a ida do currículo — mais o
endereço, editável, que **nasce preenchido** com `ATRAIR_API_URL` (agora só
reserva; o admin vence). `ATRAIR_API_KEY` **fica no ambiente**: é credencial, e
é a segunda tranca — ligado no CMS sem ela segue inerte, e é isso que fez a
decisão não mudar o que está no ar. ⚠️ O ganho real é de tipo:
`buscarVagasAbertas` devolve `ResultadoDeVagas`, e `{ fonte: 'atrair', vagas:
[] }` (o ATRAIR respondeu que não há vaga → página vazia) deixou de ser
confundível com `{ fonte: 'cms' }` (não foi possível perguntar → lista da
collection `jobs`). Antes os dois eram `[]`, e vaga fechada no ATRAIR voltava ao
ar pela lista do CMS. ⚠️ `defaultValue` de endpoint é **função**: literal, o
drizzle assa o `ATRAIR_API_URL` de quem gerou a migração como `DEFAULT` da
coluna, num arquivo que roda no CI e em produção. Falta provisionar
`ATRAIR_API_URL` na VPS — sem ela o campo nasce com o endereço de dev, o mapper
recusa, e a grade vem do CMS (estado seguro).

**D-65 (20/10)** é a escala de letras: texto corrido em 16 px, apoio em 14,
nada abaixo de 12, `font-light` só em título e número de exibição, campo de
formulário com 16 px no celular. O **peso dos títulos** é do admin
(Configuração → Aparência do site, global `appearance`: Negrito 600, Normal
400, Fino 300, padrão Fino), que o layout põe no `<body>` como
`--peso-dos-titulos`. ⚠️ A regra de `h1`–`h6` saiu de fora das camadas para
`@layer base`: antes ela vencia toda classe de peso escrita num título. Agora
a classe vence — então **título grande não leva classe de peso** (venceria o
admin), e título pequeno (até 16 px) leva a sua.

**D-83 (02/12)**: verificação de humano (**Cloudflare Turnstile**) em todo
formulário público, depois de uma rajada de pedidos em /consultores com
e-mails em sequência. `<VerificacaoHumana />` dentro do `<form>` (a chave
chega por contexto, do layout) e `conferirHumano` na action, depois do limite
por IP. Dupla tranca: Site Key em Sistema → Rastreamento, `TURNSTILE_SECRET_KEY`
no ambiente; faltando uma, inerte. ⚠️ O token passa de 1.000 caracteres: ler
com `dados.get`, nunca com o `texto()` das actions, que corta em 200.
Formulário novo leva os dois.

**D-84 (09/12)**: o **Banco de Talentos completo**, em 4 passos atrás do
convite "Não achou sua vaga?" (`components/forms/banco-de-talentos-em-passos.tsx`).
O site grava e depois entrega cada destino por si: o **RD** volta a receber o
kind `talent-pool`, **só com o contato** (revê a D-67), e o **ATRAIR** recebe
tudo, currículo incluso (`lib/entrega-ao-atrair.ts`, grupo `atrair` do
cadastro). Falha passageira tenta de novo sozinha pela varredura de 10 em 10
minutos (`lib/agendar-entregas.ts`, ligada no `instrumentation.ts`). ⚠️ A
entrega ao ATRAIR só sai com "O ATRAIR já recebe a candidatura completa"
ligado em Sistema → Integrações: antes do item A1 de lá, ele responde 201 e
descarta currículo e documentos. ⚠️ O formulário envia por `onSubmit` +
`startTransition`, não pelo `action`: o React 19 limpa o `<form>` depois de
toda action, e uma recusa apagaria os 4 passos e o arquivo. CPF, RG e
endereço nunca vão ao RD, ao e-mail de aviso nem ao log.

**D-85 (10/12)**: a ATRA AI endurecida depois de um ataque pelo chat. As
falas do assistente voltam **assinadas** (`lib/seguranca-da-ia.ts`, chave
derivada do `PAYLOAD_SECRET`) e a sem assinatura não chega ao modelo; o
porteiro lê as mesmas 12 mensagens; o Turnstile do D-83 vale também no chat
(passe de 1 hora); todo bloqueio vira linha em Sistema → Segurança da IA
(`ai-security-events`, sem texto, IP mascarado). O global `atra-ai` não é
mais público e só admin edita. ⚠️ A assinatura cobre papel e texto exatos:
a ilha tem de reenviar o `text` como chegou — um `trim()` ou formatação no
navegador invalida a fala, e ela some do contexto em silêncio.

A revisão crítica de 25/08 (MIG-140–147) fechou: IP confiável nos limites
(`lib/ip.ts` — nunca ler `x-forwarded-for` primeiro), tetos do chat
(`lib/chat.ts`), campos do formulário cortados, mídia sem SVG, cabeçalhos de
segurança, e o upsert de mídia dos seeds unificado em `scripts/seed/midia.ts`
(com a opção `regravar` que preserva a semântica de MIG-071).

Roadmap em `docs/03-plano/`; backlog em `tasks.md`, uma task por PR.
