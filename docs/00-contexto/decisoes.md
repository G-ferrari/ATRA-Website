---
status: revisado
atualizado_em: 2026-10-05
depende_de: [../01-descoberta/inventario-rotas.md, ../01-descoberta/inventario-conteudo.md, ../01-descoberta/inventario-assets.md, ../01-descoberta/debito-tecnico.md]
---

# Registro de decisões

ADR enxuto: contexto → opções → escolha → consequência. Decisão registrada aqui
vale para todas as etapas seguintes; mudá-la é ato consciente, não deriva.

## Decisões de partida (trazidas no briefing)

| # | Decisão | Escolha |
|---|---|---|
| D-01 | Banco de dados | PostgreSQL |
| D-02 | Escopo do WordPress | O site novo **substitui** `atra.com.br` — inclui redirects 301 e migração de mídia |
| D-03 | Hospedagem | VPS; plataforma (Coolify/Dokploy vs. Compose+Caddy) ainda aberta → ver P-05 |
| D-04 | Stack | Next.js App Router + Payload CMS 3, mesmo projeto, pasta `web/` |
| D-05 | Idioma da documentação | PT-BR; código, identificadores, campos do Payload e commits em inglês |
| D-06 | Versionamento | Branches locais por ora; publicação no remoto aberta → ver P-06 |

---

## D-07 — Dois idiomas, com prefixo de rota para o inglês

**Contexto.** O site é bilíngue via i18next, mas a troca de idioma não muda a URL
(`legacy/src/App.tsx:1046,1057`), então o Google indexa uma versão só. Com SSR,
cada idioma precisa de URL própria.

**Opções.** Prefixo `/en/...` · prefixo nos dois (`/pt` e `/en`) · subdomínio
`en.atra.com.br` · slugs sempre em PT.

**Escolha.** **PT na raiz, EN sob `/en/...`, com slugs traduzidos** (`/sobre` →
`/en/about`). É o único formato que o Google indexa como páginas distintas sem
configuração extra, mantém as URLs atuais do WP intactas na raiz (preservando o
SEO existente) e é o padrão do App Router.

**Consequência.** Payload com `localization` habilitada desde a fundação; todo
campo de texto nasce `localized: true`; cada collection com URL pública precisa de
slug **por idioma**. `hreflang` recíproco no `generateMetadata`. O sitemap dobra.
Retrofit disso depois seria migração de banco — por isso entra na Fase 1, não
depois.

## D-08 — Páginas de detalhe para os quatro tipos de conteúdo

**Contexto.** Blog, relatórios, ebooks e webinars só têm listagem; o card não leva
a lugar nenhum (`legacy/src/pages/Blog.tsx:229` → `"#"`). Sem página de detalhe,
publicar não gera tráfego orgânico — e SEO é o motivo declarado da migração.

**Opções.** Todos os 4 · só blog · nenhum.

**Escolha.** **Os quatro**, com `/blog/[slug]`, `/relatorios/[slug]`,
`/ebooks/[slug]` e `/webinars/[slug]`.

**Consequência — atenção, esta é cara.** O corpo dos artigos **não existe em lugar
nenhum**. Verificado: o código tem só `title`, `description`, `date`, `tags`,
`image`; `legacy/CONTEUDO_DO_SITE.md:7.2-7.5` acrescenta autor, mas também para no
resumo. São **15 itens sem texto** (6 posts, 3 relatórios, 3 ebooks, 3 webinars).

Consequências práticas:
- O seed popula metadado; o corpo fica vazio.
- Publicar 15 páginas magras é pior que não publicar — *thin content* prejudica o
  domínio inteiro.
- Portanto: as collections nascem com `drafts: true` e **nada vai ao ar sem corpo**.
  As listagens no cutover mostram só o que estiver publicado.
- Entra no roadmap uma frente de produção de conteúdo, do lado da ATRA, paralela
  à engenharia. → ver P-07.
- Estas rotas **não têm baseline legado** para regressão visual — são páginas
  novas. O critério de aceite delas é funcional, não comparativo.

**Ganho colateral.** O export traz um campo que o código não tem: **autor**
(Engenharia ATRA, Time de IA ATRA, Time de Cloud ATRA, Consultoria Estratégica
ATRA, Governança e Segurança, Arquitetura de Infraestrutura). Entra no modelo.

## D-09 — `/solucoes` vira índice, com página por solução

**Contexto.** O mega-menu lista 6 soluções (`App.tsx:45-97`), **5 com `link: "#"`**.
Só IA tem página, e ela atende duas rotas idênticas (`App.tsx:2617` e `:2618`).

**Opções.** Índice + páginas por solução · só IA com 301 · índice agora, páginas depois.

**Escolha.** **`/solucoes` como índice das 6 + `/solucoes/[slug]` por solução**,
a partir de um template único (o mesmo padrão de `PartnerPageBase`).

**Consequência.** Collection `solutions` com blocos flexíveis. 5 páginas novas sem
baseline legado — mesma observação de D-08: critério funcional, e o conteúdo tem
que vir do marketing. `/solucoes/inteligencia-artificial` é a única com conteúdo
real hoje e vira o modelo de referência das outras. Resolve os 5 links mortos.

## D-10 — `/contato` como página real

**Contexto.** `legacy/src/components/CaseDetailBase.tsx:211` linka para `/contato`,
que não existe no router — **link quebrado em produção**. Os demais CTAs usam a
âncora `/#fale-conosco`, que exige carregar a home inteira. O bloco de contato está
duplicado em 4 lugares.

**Opções.** Página real · 301 para a âncora · seção reutilizável em toda página.

**Escolha.** **Página `/contato` própria**, com formulário, endereço, WhatsApp e
redes, alimentada pelo global `contact`.

**Consequência.** Conserta o link quebrado, dá destino único aos CTAs, elimina a
quádrupla duplicação e cria uma página de conversão indexável. A âncora
`/#fale-conosco` continua existindo na home; `/contato` não é redirect.

## D-11 — Webinars com embed de vídeo

**Contexto.** Os cards mostram play sem player; `"45:00"` e `"HD"` são texto fixo
idêntico em todos (`legacy/src/pages/Webinars.tsx:78,81`).

**Escolha.** Campo de URL de vídeo (YouTube/Vimeo) + duração real por item; o vídeo
toca na página de detalhe.

**Consequência.** Hosting de vídeo fica com a plataforma externa — sem custo de
storage nem banda. `duration` vira campo, não markup. Se um webinar for futuro, o
campo de vídeo fica vazio; a UI precisa lidar com os dois estados.

## D-12 — Chat com rate limit por IP e teto de custo

**Contexto.** `/api/chat` é público, sem autenticação, sem limite; cada POST gasta
cota do Gemini (`legacy/server.ts:38-84`).

**Escolha.** **Rate limit por IP + teto de custo mensal**, com degradação graciosa:
atingido o teto, o chat responde com mensagem de indisponibilidade em vez de
continuar gastando.

**Consequência.** Números concretos (req/IP/hora e teto em R$) ficam para a Etapa 2
e dependem de P-04. O system prompt sai do código e vira global editável
(`legacy/server.ts:6-36`). O `define` do `vite.config.ts:12` **não é portado** —
ver [debito-tecnico](../01-descoberta/debito-tecnico.md#rota-chat).

## D-13 — Acessibilidade medida, não bloqueante

**Contexto.** O porte fiel replica os problemas atuais: mega-menu só por mouse
(`App.tsx:397`), `alt` genérico repetido (`About.tsx:219`), filtros sem
`aria-pressed`.

**Escolha.** **axe no CI reportando, sem reprovar PR.** Os achados viram backlog
priorizado em fase própria.

**Consequência.** A fábrica de rotas não trava e o porte segue fiel; em troca,
aceita-se conscientemente lançar com as mesmas falhas de hoje. O relatório do axe
torna a dívida visível em vez de invisível.

## D-14 — Avatar de depoimento opcional, com monograma

**Contexto.** Os 4 depoimentos da home usam foto de banco de imagem (Unsplash) para
representar pessoas reais de ABC Brasil e Banco Carrefour (`App.tsx:1927-1945`).

**Escolha.** Campo de foto **opcional**; sem foto, iniciais em círculo com a cor da
marca.

**Consequência.** Elimina o risco de apresentar rosto de desconhecido como cliente.
Funciona com o acervo atual: os depoimentos dos cases já têm nome real e nenhuma
foto. As 4 URLs do Unsplash são descartadas no seed.

> **Atualização (24/08/2026).** As 4 fotos passaram a existir no seed **atrás de
> `SEED_FIXTURES=1`**, para a revisão interna comparar a home com o gabarito
> ([D-27](#d-27--imagem-de-banco-do-protótipo-entra-como-fixture-nunca-como-conteúdo)).
> Isto **não** revoga D-14: sem a chave o seed **apaga** o campo `photo`, e o
> site mostra o monograma. Publicá-las continua sendo uma reversão desta
> decisão, e depende de foto real e autorizada — não de tirar a chave.

## D-15 — Porte fiel vale também para a decoração

**Contexto.** `Tech*` e `Decorations` somam ~460 linhas de enfeite em 6 rotas.

**Escolha.** **Porte fiel, sem exceção.**

**Consequência.** A regressão visual do Playwright funciona como rede de segurança
real — decoração alterada faria todo snapshot exigir julgamento humano, destruindo
o valor do teste. Simplificação vira item de backlog para a fase de refactor.

## D-16 — Mona Sans via `next/font/google`, para bater com o legado

> ⚠️ **Esta decisão foi reescrita em 17/08/2026, durante a Fase 1.** A versão
> anterior partia de duas premissas erradas, corrigidas por medição. O histórico
> do erro está em "O que estava errado", ao final.

**Contexto.** Mona Sans é a tipografia oficial da marca (confirmado por Leonardo).
Licença **SIL OFL 1.1**, fonte variável, `wght` 200–900 — cobre de `font-light`
(300) a `font-black` (900), que é a faixa que o legado usa.

O legado **já a carrega**, por `@import` do Google Fonts em
`legacy/src/index.css:1`. Verificado no browser:
`document.fonts.check('16px "Mona Sans"')` → `true`, com as faces roman e itálica
carregadas.

**O ponto que decide.** Existem duas builds distintas da Mona Sans, e elas **não
são metricamente idênticas**. Medido no browser, mesma string de 56 caracteres a
32 px:

| Peso | Google Fonts (v4) | GitHub (v2.0.27) | Diferença |
|---|---|---|---|
| 300 | 900,80 px | 886,17 px | −1,6% |
| 400 | 912,80 px | 899,89 px | −1,4% |
| 700 | 951,45 px | 929,31 px | **−2,3%** |
| 900 | 977,22 px | 959,80 px | −1,8% |

A build do GitHub é consistentemente mais estreita. **2,3% em uma linha de 900 px
são ~21 px** — muito acima do limite de 0,1% da regressão visual.

**Escolha.** O app novo usa **`next/font/google`** com Mona Sans.

Por quê: o `next/font/google` baixa a fonte **em tempo de build e a serve do nosso
domínio**. Ou seja, entrega os três objetivos de uma vez —

1. **Métrica idêntica ao legado**, porque é o mesmo arquivo que o legado consome.
2. **Sem requisição do visitante ao Google** em runtime: resolve a questão de
   privacidade/LGPD que motivava o self-hosting.
3. Sem DNS e conexão extra no carregamento.

Self-hostar a build do GitHub faria o oposto: **introduziria** a divergência de
métrica que esta decisão existe para evitar.

**Consequência.** MIG-008 (carregar a fonte no legado) **deixa de existir** — não
há o que corrigir. MIG-009 passa a ser `next/font/google`, não `next/font/local`.
O baseline visual pode ser congelado assim que as imagens forem recuperadas
(MIG-070, feita).

### O que estava errado

| Afirmação anterior | Realidade | Como o erro passou |
|---|---|---|
| "A Mona Sans nunca carrega; o site roda no fallback do sistema" | Carrega, via `@import` do Google Fonts | Procurei `<link>` em `index.html` e `@font-face` no CSS; o `@import` está na **linha 1** de `index.css` e não casava com nenhum dos dois padrões |
| "Mona Sans não está no Google Fonts" | Está, e é servida | Suposição não verificada |
| "O baseline nasceria errado sem corrigir o legado" | O baseline já estaria certo | Decorrência do primeiro erro |

**Lição para o resto do projeto:** a verificação empírica (abrir o browser e
medir) contradisse a leitura estática do código em dois pontos. Antes de tratar
algo como defeito do legado, conferir no browser.

## D-17 — Paridade de conteúdo antes do cutover

**Contexto.** O levantamento do sitemap real (17/08/2026) mostrou que o protótipo
cobre 20 rotas contra ~259 URLs indexáveis em `atra.com.br`. Detalhe completo em
[lacuna-de-escopo](../02-especificacao/lacuna-de-escopo.md).

**Opções.** A paridade antes do cutover · B cutover parcial com WP em subdomínio ·
C cutover só do institucional, com proxy · D reduzir o site com 301 em massa.

**Escolha. A** — o site novo só assume `atra.com.br` quando cobrir o que o
WordPress cobre.

**Consequência.** Entram no escopo:

| Frente | Volume | Natureza |
|---|---|---|
| Migração do blog | 207 posts | **Automatizável** — a API REST do WP (`/wp-json/wp/v2/posts`) entrega título, slug, corpo HTML, data, autor, categorias e imagem destacada. Converter HTML → Lexical e baixar mídia é script |
| Expansão de soluções | 6 → 13 | Conteúdo existe no WP; precisa de curadoria editorial ao migrar |
| Nova collection `segments` | 10 páginas | **Modelagem nova** — não há nada equivalente no protótipo |
| Importação de vagas | 6 | Vira `jobs`, com o mesmo fluxo de hoje |
| Página legal | 1 | `/politicas-e-termos` — bloqueia LGPD, já que haverá formulários |

Os 6 posts fictícios do protótipo (`legacy/src/pages/Blog.tsx:11-60`) são
**descartados**, não migrados: não correspondem a nenhum conteúdo real.

O cutover fica mais longe, e é o ponto: trocar o domínio antes da paridade
significaria escolher entre perder 6 anos de SEO ou manter dois sites no ar.

## D-18 — Dois papéis: editor e admin

**Contexto.** Até a Fase 1, `users` tinha só `auth: true`: **todo usuário era
administrador pleno**. Marketing, RH e dev teriam acesso idêntico, inclusive ao
system prompt da IA e aos currículos enviados por candidatos.

**Escolha.** `editor` e `admin`. O editor cria, edita e publica todo conteúdo; o
admin também mexe no que muda o comportamento do site (navegação, rodapé,
`ai-assistant`), em usuários e em dado pessoal de terceiros.

**Consequência.** Toda collection passa a declarar `access` explicitamente — sem
declaração o Payload libera para qualquer autenticado. O campo `role` precisa de
`access.update` restrito a admin, senão o editor se promove sozinho. Resolve
**P-20** (prompt da IA) e endereça **P-17** (retenção de currículo).

## D-19 — Sem etapa de aprovação para publicar

**Contexto.** Publicar poderia exigir revisão de um aprovador.

**Escolha.** Quem edita, publica.

**Consequência.** O Payload não traz workflow de aprovação embutido; construir um
recriaria a dependência que a migração existe para eliminar — trocaria "esperar o
dev" por "esperar o aprovador". A rede de segurança fica com drafts, Live Preview,
versionamento com restauração, e a regra de D-08 de nada ir ao ar sem corpo.

## D-20 — A experiência do editor é entregável, não consequência

**Contexto.** O objetivo declarado da migração é o marketing publicar sem
depender de desenvolvedor. O plano cobria o lado dos dados a fundo e o lado de
quem usa quase nada: papéis, Live Preview, idioma do admin, organização da
navegação e treinamento não existiam em lugar nenhum. Nenhuma task tinha como
critério de aceite "uma pessoa de marketing publica um case sem chamar um dev".

**Escolha.** Tratar isso como escopo próprio, com documento
([experiencia-do-editor](../02-especificacao/experiencia-do-editor.md)), tasks e
critério de conclusão verificável na Fase 6: alguém do marketing executa seis
passos sem ajuda, sob observação, e o que travar vira correção — não item de
treinamento.

**Consequência.** Entram no backlog: papéis e access control, i18n do admin em
pt, Live Preview, organização do admin, guia do editor e sessão de handoff.
A engenharia sozinha não fecha o objetivo — sem transferência, ninguém usa.

## D-21 — Migrações versionadas, sem push automático de schema

**Contexto.** O adapter Postgres do Payload vem com `push: true` em
desenvolvimento: ele sincroniza o schema sozinho a cada mudança. Ao modelar os
cases, duas alterações — tornar um array localizado e tirar `localized` de um
campo — foram classificadas como destrutivas pelo Drizzle, e o servidor **parou
num prompt interativo** (`Accept warnings and push schema to database? (y/N)`).
Toda requisição pendurou até o timeout: uma delas levou 9,9 minutos.

**Escolha.** `push: false`. Schema muda por **migração versionada**:
`pnpm migrate:create <nome>` gera, `pnpm migrate` aplica.

**Consequência.** Uma etapa a mais por mudança de schema — e a Fase 3 terá
dezenas. Em troca: o servidor nunca mais trava esperando resposta, a migração
fica no git e pode ser revisada em PR, e staging/produção aplicam exatamente o
que foi revisado. É o que [ambientes](../04-infra/ambientes.md#migrações-de-banco)
já prescrevia; faltava implementar.

⚠️ O deploy precisa rodar `pnpm migrate` **antes** de o Next atender — já
previsto na estratégia de deploy.

## D-22 — O seed espelha o vocabulário do legado; consolidar é decisão de conteúdo

**Contexto.** [Topics](../02-especificacao/modelo-de-conteudo.md) existe como
collection justamente porque tag livre produziu "IA" vs. "Inteligência
Artificial" no legado. Na primeira versão do seed dos cases eu apliquei esse
raciocínio aos dados: as 12 tags dos 4 cases viraram 4 assuntos "limpos"
(`Governança & LGPD`, `Google Cloud`…).

Isso quebrou a regressão visual — os chips renderizam outro texto — e, mais
importante, foi eu tomando uma decisão que não é minha.

**Escolha.** O seed reproduz as tags exatas do legado
(`legacy/src/pages/SuccessStories.tsx:28-60`). O vocabulário controlado continua
existindo como **mecanismo**; os **valores** são do marketing, que agora pode
consolidá-los pelo admin sem pedir deploy.

**Consequência.** A migração entrega o site igual e a ferramenta para melhorá-lo,
em vez de entregar o site diferente por conta própria. Vale como regra geral:
**mudança de conteúdo não entra junto com mudança de tecnologia** — se entrar, um
aceite visual reprovado não distingue erro de porte de escolha editorial.

## D-23 — A barra de filtro das listagens vem do CMS

**Contexto.** O legado tem 6 categorias fixas escritas no código
(`SuccessStories.tsx:20`), e elas não são todas as tags em uso. Duas saídas
óbvias: repetir a lista fixa (repete o problema que a migração resolve) ou
derivar de tudo em uso (12 chips onde havia 6 — enche a barra e muda o layout).

**Escolha.** Dois campos em `topics`: `showInFilter` e `filterOrder`. A listagem
mostra os assuntos marcados, na ordem definida no admin. O seed marca exatamente
as 5 categorias do legado, na ordem original.

**Consequência.** Saída idêntica hoje, editável amanhã sem deploy — que é o
objetivo declarado da migração. Custa uma migração de schema e dois campos que o
editor precisa entender; a descrição em português no admin cobre isso.

## D-24 — Case tem dois textos de abertura, não um

**Contexto.** O legado usa `description` em dois lugares com **conteúdo
diferente**: o do array da listagem e o passado a `CaseDetailBase` em cada página
de case. Modelei um `summary` só, e a página de detalhe abria com a frase do
card. A diferença apareceu na regressão visual.

**Escolha.** `summary` (card e descrição para buscadores, obrigatório) e
`heroSubtitle` (abertura da página, opcional). Vazio, `heroSubtitle` cai em
`summary` — quem só quer um texto preenche um.

**Consequência.** Um campo a mais no formulário, com fallback que evita página
sem abertura. O padrão vale para blog, relatórios e webinars, que têm a mesma
estrutura — decidir uma vez aqui evita redecidir quatro vezes na Fase 3.

## D-25 — Não introduzir propriedade tipográfica que o legado não tem

**Contexto.** Eu havia posto `antialiased` no `<html>` do app novo por hábito. O
legado não define `-webkit-font-smoothing`. Depois de fonte e layout já baterem —
as 60 caixas de texto da listagem coincidem ao décimo de pixel — ainda sobravam
~3.400 pixels divergentes, todos em borda de letra, espalhados por toda página
com texto.

**Escolha.** Removido. Nenhuma propriedade de renderização de texto entra sem
existir no legado.

**Consequência.** Extensão natural de [D-15](#d-15--o-porte-fiel-vale-também-para-a-decoração):
o porte fiel não é só de estrutura e cor. Se a ATRA quiser ligar suavização
depois, é mudança de uma linha — feita conscientemente, com o gabarito regravado,
e não escondida dentro de uma migração.

## D-26 — Os leads vão para o RD Station CRM; o Payload é registro de passagem

*Responde [P-18](pendencias.md), em 21/08/2026.*

**Contexto.** A collection `form-submissions` nasceu em MIG-100 sendo a **única**
cópia dos leads, e o comentário no topo dela já dizia que isso era provisório:
"P-18 pergunta se a ATRA usa RD Station ou HubSpot; se usar, o destino final dos
leads é lá e isto vira registro de passagem". A pergunta ficou aberta enquanto o
formulário era ligado.

**Escolha.** A ATRA usa **RD Station CRM** — o produto de CRM, não o RD Station
Marketing. Os formulários do site passam a alimentá-lo.

**Consequência.**

- **O lead grava no Postgres primeiro; o CRM é o segundo passo.** Mesmo contrato
  do aviso por e-mail: sem token, não falha — apenas não sincroniza, e a falta
  fica visível no admin. A ordem de MIG-100 (anti-spam → grava → avisa) ganha um
  quarto passo no fim, e não um novo primeiro. Lead perdido não volta.
- **A integração mora num hook de `form-submissions`, não na Server Action.**
  MIG-102, MIG-103 e MIG-104 são três formulários que ainda vão nascer e
  desembocam na mesma collection; no hook, os três já entram integrados.
- **Atribuição de campanha passou a ser coletada.** O `source` que existia
  responde *onde* o visitante converteu; o CRM precisa saber *de onde ele veio*.
  Os cinco parâmetros UTM entraram, capturados na chegada e guardados na sessão
  — ver `lib/utm.ts`.
- **Sincronizar exige idempotência.** Reenvio sem `crmId` gravado cria negócio
  duplicado no CRM, e o retry é obrigatório justamente porque a API é externa.
- **[P-22](pendencias.md) muda de peso.** Ela pergunta se `form-submissions`
  precisa de réplica em tempo real, porque o backup diário deixa o RPO do lead em
  24 h. Com o CRM recebendo cada lead, ele passa a ser a segunda cópia — a
  pergunta não desaparece, mas deixa de ser a única defesa.
- **Não decide o consentimento.** Mandar dado pessoal para um terceiro pede base
  legal explícita, e hoje **não existe aviso de privacidade nos formulários** —
  nem no porte nem no legado. Acrescentar um é elemento visível novo em `/` e
  `/insights`, que são rotas sob gate visual: é divergência deliberada do
  gabarito ([D-15](#d-15--o-porte-fiel-vale-também-para-a-decoração)) mais texto
  jurídico que ninguém escreveu ([D-22](#d-22--o-seed-espelha-o-vocabulário-do-legado-consolidar-é-decisão-de-conteúdo)).
  Continua em aberto, junto de [P-14](pendencias.md).

---

## D-27 — Imagem de banco do protótipo entra como fixture, nunca como conteúdo

**Contexto.** O protótipo ilustra 35 pontos com foto que não é da ATRA: 30
hotlinks do Unsplash e 5 do `picsum.photos`. O site novo põe marcador em todos —
`capa-pendente` nas capas, monograma nos 4 retratos de depoimento (D-14) —, e
isso deixa a revisão interna com uma página cheia de marcador exatamente onde o
gabarito tem foto: atrapalha quem compara, e o `capa-pendente` também não é o
que a ATRA quer ver num link enviado para aprovação.

Trazer as fotos é tecnicamente trivial: `legacy/scripts/baixar-imagens.mjs` já
as baixou para `legacy/public/imagens/`, com manifesto de proveniência.

**Escolha.** As imagens do protótipo entram no seed **só com `SEED_FIXTURES=1`**
(`scripts/seed/imagens-do-prototipo.ts`). Sem o sinal, o marcador continua. A
origem de cada arquivo vai junto para o campo `credit` da mídia.

Por quê a chave e não a decisão direta:

1. **Licença.** A licença do Unsplash permite uso comercial, mas não garante
   autorização de imagem das pessoas retratadas e proíbe uso que sugira endosso.
   As fotos do protótipo aparecem como equipe e como leitor de material da ATRA —
   é o mesmo risco que [D-14](#d-14--avatar-de-depoimento-opcional-com-monograma)
   já usou para descartar os 4 retratos de depoimento.
2. **`picsum.photos` não tem proveniência.** É gerador de placeholder; o arquivo
   guardado é o que o endereço devolveu num dia, sem autoria a registrar.
3. **Escolher capa é conteúdo** ([D-22](#d-22--o-seed-espelha-o-vocabulário-do-legado-consolidar-é-decisão-de-conteúdo)),
   e as 31 capas ilustram conteúdo fictício — artigos e materiais que não
   existem. O conteúdo real já veio do WordPress com as capas reais (Fase 4b).

⚠️ **Os 4 retratos de depoimento são de outra natureza que as 31 capas**, e a
chave protege coisas diferentes nos dois casos. Capa de artigo fictício é
decoração de algo que não existe. Retrato de depoimento aparece legendado com
**cargo e empresa reais** — "Superintendente de Risco, Banco Carrefour" —, então
a foto de um desconhecido se apresenta como pessoa identificável daquele banco.
D-14 continua valendo: publicá-los é reverter D-14, não estender D-27.

**Consequência.** A revisão interna e o CI passam a ver o protótipo inteiro; o
banco de produção não recebe nenhuma foto de banco de imagens, pela mesma chave
que já guarda os 6 posts e as 6 vagas fictícias. Se o marketing decidir adotar
alguma dessas fotos, é trocar `SEED_FIXTURES` por um upload no CMS — decisão
deles, com a licença conferida na hora.

⚠️ **Dois pontos a mais seguem no marcador, mesmo com a chave ligada**: a URL do
relatório "Benchmarks de Cloud Computing" e a do artigo "Data Center no Varejo"
respondem 404 na origem. O próprio protótipo desenha imagem quebrada ali; não há
imagem a trazer.

**O aceite visual não muda.** Rodado inteiro depois da troca: 240 testes, zero
divergência. Era o risco real da mudança — a máscara cobre a **caixa** da
imagem, e capa-pendente é 4:3 enquanto as do Unsplash são 3:2, então qualquer
caixa dimensionada pelo intrínseco da imagem teria mexido no layout. Nenhuma é:
todas usam `aspect-*`, `min-h-*` ou `fill`.

## D-28 — Compose + Caddy na VPS, deploy pelo GitHub Actions

*Responde [P-05](pendencias.md), em 25/08/2026 — decidida na prática, durante a
subida do staging.*

**Contexto.** O comparativo de `deploy-vps.md` recomendava Coolify pelo que ele
entrega pronto: deploy por git, backup agendado, segredos com UI. A VPS
contratada (Hostinger KVM 2, 2 vCPU/8 GB) mudou a conta: o painel custaria ~1 GB
de RAM e 1 vCPU numa máquina que também builda o site — e o build sozinho já
derrubou o Postgres por memória uma vez.

**Escolha.** **Compose + Caddy**, com a esteira no GitHub Actions: push na
`migracao` → CI valida → rsync → `infra/deploy/deploy.sh` (migra, builda contra
o banco real, troca com healthcheck, rollback por tag de SHA). Backup virou
timer de systemd com restore verificado (`infra/backup/`).

**Consequência.** Tudo que descreve o ambiente vive no git — compose, Caddyfile,
scripts — que era o critério de reprodutibilidade do comparativo. O que o
Coolify daria de graça foi pago uma vez em scripts que o repositório versiona e
o CI exercita a cada push. O rollback não é teórico: foi acionado três vezes por
falhas reais de rede sem o site piscar. Reversível como sempre foi — nada no
código sabe onde roda.

## D-29 — Lead do chat por formulário inline; o RD Station sincroniza por hook

*Em 03/09/2026. Executa [D-26](#d-26--os-leads-vão-para-o-rd-station-crm-o-payload-é-registro-de-passagem)
e responde parcialmente P-20. Tasks MIG-148/149/150.*

**Contexto.** A ideia de partida era enviar um formulário de qualificação por
e-mail para quem conversa com a ATRA AI. Dois problemas: o chat não sabe quem é
o visitante (nada persiste, P-20), e qualificar **depois** do engajamento, em
outro canal, é pedir uma segunda conversão de quem já estava convertendo.

**Escolha.**

1. **Qualificar dentro do próprio chat, com formulário inline** — um cartão de
   convite após N mensagens do visitante (N no CMS), dispensável, com os campos
   do formulário de contato. **Não** por function calling do Gemini: e-mail
   extraído pelo modelo é transcrição (um caractere errado perde o lead),
   reintroduziria a dependência do modelo que deixou a UI generativa de fora
   (P-04), e o anti-spam de MIG-101 pressupõe um `<form>`. O gatilho conta
   mensagens **do visitante**, então funciona até com a IA indisponível — que é
   quando capturar o contato mais importa. O `systemPrompt` pode convidar
   verbalmente; texto é do marketing (D-22).
2. **A conversa continua não persistindo.** Junto do lead vai só `chatContext`:
   as últimas ≤5 mensagens **do próprio visitante** (500 chars cada), nada do
   que o modelo respondeu. É o que o comercial precisa ("o que a pessoa
   perguntou"), é texto que o titular digitou e envia conscientemente com o
   formulário. P-20 fica parcialmente respondida: histórico completo, não.
3. **A sincronização com o CRM é o hook de D-26** (`hooks/sincronizar-crm.ts`),
   e vale para todos os formulários. Sincronizam: `contact`, `chat-lead`,
   `material-download` e `newsletter` **confirmada** (MIG-103). Ficam fora
   `job-application` e `talent-pool`: currículo é dado de RH, e pipeline de
   vendas seria desvio de finalidade — se a ATRA quiser o banco de talentos no
   CRM, é decisão dela. Idempotência por ids gravados (`crm.contactId`/
   `dealId`); falha deixa `syncedAt` vazio e **qualquer** edição no doc tenta
   de novo.
4. **Consentimento é gate de código, não combinado**: o convite só renderiza se
   o campo localizado `consentNotice` (global `atra-ai`) estiver preenchido — e
   ele nasce vazio, porque o texto é jurídico e é da ATRA (P-14). Em produção,
   `ENABLE_CHAT_LEAD` e `RDSTATION_CRM_TOKEN` só ligam depois de P-14.

**Consequência.** O follow-up comercial acontece dentro do RD Station, sem
régua de e-mail caseira (a ATRA usa o RD Station **CRM**; automação de e-mail é
o RD Station Marketing, produto que ela não assina). O e-mail transacional
continua sendo só o aviso interno de lead. Reversível por camadas: flag, toggle
no CMS e token são três chaves independentes.

## D-30 — Consentimento de cookies em três categorias; opt-in de verdade

*Em 03/09/2026. Executa MIG-109 (desmembrada em MIG-151–156) e a especificação
de `formularios-e-integracoes.md`. Interage com P-14 e P-19.*

**Contexto.** O inventário mostrou que o site público guarda **uma** coisa no
navegador (`sessionStorage atra:utm`) e não carrega terceiro nenhum — fonte
local, `youtube-nocookie`, zero analytics (nem o WordPress tem). O banner não
vem legalizar o existente: vem **habilitar** o que se decidiu capturar.

**Escolha.** Três categorias, com base legal explícita por item:

| Item | Categoria | Base |
|---|---|---|
| Cookie `atra-consent` (a própria preferência, ~180 dias, 1ª parte) | Essencial | Estritamente necessário — guardar "não quero cookies" exige um cookie. Isento |
| `payload-token` / draft mode | Essencial | Só editor autenticado; visitante nunca recebe |
| GA4 via GTM (Consent Mode v2) | **Estatística, opt-in** | Consentimento. Dupla chave: script só existe no DOM com `NEXT_PUBLIC_GTM_ID` preenchido (P-19) **e** aceite do visitante; `consent default denied` precede qualquer script |
| Captura de UTM (`atra:utm` → RD Station) | **Marketing, opt-in** | Consentimento. Reclassificada: era "abaixo da linha" (comentário de `lib/utm.ts`); vai a terceiro via CRM, então pergunta primeiro. A UTM da chegada espera em memória de módulo e só persiste se o aceite vier |
| Iframe de vídeo (YouTube/Vimeo) | Fora do banner | **Ação explícita**: click-to-load — o iframe só monta no clique do play. Fecha a brecha do Vimeo (que põe cookie) sem impedir ninguém de assistir |

Mais quatro pontos da decisão:

1. **Gate de código, como D-29**: os textos moram no global `cookie-consent` e
   `bannerMessage` nasce vazio — texto jurídico é da ATRA (P-14). Sem ele o
   mapper devolve `null`, o banner não existe, e o gabarito das 13 rotas do
   aceite visual segue válido. O seed nunca o preenche, nem com fixtures.
2. **Recusar tão visível quanto aceitar** — mesmo tamanho e tipografia, e é
   asserção de e2e, não estilo. Consentimento versionado: mudar as categorias
   sobe `VERSAO_DE_CONSENTIMENTO` e o banner pergunta de novo.
3. **Revogável por `/politicas-e-termos`** (botão "Gerenciar cookies"). O link
   "Cookies" do rodapé segue apontando para lá — o rodapé é dado do CMS, e
   interceptar clique por rótulo seria frágil.
4. **Consequência anotada, não resolvida**: GTM é script de terceiro injetando
   script — a CSP futura (a nota deliberada de `next.config.ts`) fica mais
   cara. E `@iconify/react` segue como risco latente (busca remota se alguém
   passar string; hoje nenhum call site passa) — higiene em task própria.

**Consequência.** Nenhum script não essencial antes do aceite vira propriedade
do sistema, não intenção: sem consentimento o script do GTM **não existe no
DOM**, a UTM não toca o storage e o vídeo não fala com o Google. Reversível por
camadas: apagar o texto no CMS desliga o banner; esvaziar `NEXT_PUBLIC_GTM_ID`
remove o GTM.

## D-31 — Melhoria de UI liberada para o trabalho do Impeccable; D-15 deixa de vetar design deliberado

*Decidida em 02/09/2026 pelo dono da ATRA, comunicada via G-ferrari (designer do
site). Registrada aqui em 10/09/2026, quando o commit `14e070f3` trouxe a
decisão dentro de `PRODUCT.md` sem o `D-xx` correspondente — decisão sem
registro é exatamente o que este arquivo existe para impedir.*

**Contexto.** D-15 servia à migração: com o porte fiel como contrato, um aceite
visual reprovado distingue erro de porte de escolha deliberada. As 20 rotas
estão portadas, o conteúdo real está no CMS e o site roda em homologação — e a
crítica de design do Impeccable (`.impeccable/critique/`) passou a apontar
melhorias que a regra proibia executar.

**Escolha.** Melhorias de UI guiadas pelo Impeccable **são permitidas**. D-15
continua descrevendo o que o porte **foi**, mas deixa de vetar mudança
deliberada de design.

**Limites que permanecem:**

1. **Toda mudança de UI regrava o gabarito** (`pnpm gate --baseline`) **com
   justificativa no PR** — consequência mecânica do aceite visual, independente
   da postura de design. O gabarito regravado vira o novo contrato, e a
   regressão visual segue sendo a rede de segurança — agora do design melhorado.
2. **D-22 segue intacta**: melhorar UI não autoriza reescrever texto, consolidar
   vocabulário nem escolher categorias. Decisão de conteúdo continua sendo do
   marketing.
3. **Os fatos em aberto continuam em aberto**: melhoria de UI não preenche
   número institucional (P-01), telefone (P-09) nem nenhum outro `P-xx` — não
   inventar.

**Consequência.** Os artefatos de design do repositório (`DESIGN.md`,
`.impeccable/design.json`, `PRODUCT.md`, `.ksdd/specs/`) passam a ser insumo de
trabalho legítimo. A nota de `PRODUCT.md` de que "os docs ainda descrevem a
política anterior" fica resolvida por esta decisão.

---

## Pendentes

As decisões ainda em aberto vivem em [pendencias.md](pendencias.md) — separadas
daqui porque decisão registrada é permanente e pendência existe para deixar de
existir. O subconjunto que depende da ATRA está em
[pendencias-atra.md](pendencias-atra.md).

## D-32 — As vagas do formulário vêm do ATRAIR; a grade de `/carreiras` continua do CMS

> ⚠️ **Substituída pela [D-33](#d-33--a-candidatura-a-uma-vaga-acontece-no-atrair-o-site-lista-e-leva-para-lá) em 22/09/2026**, no mesmo dia em que foi tomada: o desenho abaixo foi montado, visto e revisto. Fica registrada porque decisão registrada é permanente — e porque o motivo de ela não ter servido é o que justifica a D-33.

*Decidida em 22/09/2026 por Leonardo (dono do produto), ao pedir a integração
nos dois sentidos.*

**Contexto.** D-29 levou o currículo do Banco de Talentos para o ATRAIR
(`lib/atrair.ts`), mas só na ida. O ATRAIR sabe distinguir "candidatura para a
vaga X" de "currículo para o banco geral" — e o site não tinha como dizer qual
era, porque não conhecia as vagas de lá. Toda candidatura caía no banco geral.

**Opções.** (a) Substituir a grade de `/carreiras` pelas vagas do ATRAIR;
(b) manter a grade do CMS e oferecer as vagas do ATRAIR **apenas no formulário**;
(c) sincronizar as vagas do ATRAIR para dentro do CMS.

**Escolha: (b).** A grade é conteúdo de marketing — tem página própria por vaga
(MIG-051), texto trabalhado e SEO, e quem decide o que aparece nela é o
marketing (D-22). O formulário é outra coisa: ali a pergunta é operacional,
"para qual processo você quer entrar", e a resposta certa é a lista do sistema
que conduz os processos. (c) duplicaria a fonte da verdade e criaria um
sincronizador para manter.

**Consequência.**

- `/carreiras` resolve as vagas abertas no servidor (`buscarVagasAbertas`) e as
  passa como prop até o formulário — nenhum componente busca dado (regra 4).
- **Sem o ATRAIR, o formulário é o que era.** Lista vazia esconde o seletor; a
  página continua de pé. A candidatura vai para o banco geral, como antes.
- O select carrega `id::cargo` num campo só, porque o formulário funciona sem
  JavaScript: o id vai para o ATRAIR e o cargo para o admin, onde quem lê
  precisa do nome da vaga.
- O ATRAIR não expõe valores nem o nome do cliente nessa rota — a decisão de o
  que é público é de lá, e está registrada no item 172 do roadmap dele.

## D-33 — A candidatura a uma vaga acontece no ATRAIR; o site lista e leva para lá

*Decidida em 22/09/2026 por Leonardo (dono do produto), ao ver o desenho da
D-32 montado na página.* **Substitui a D-32** e revê a parte da D-22 que
mantinha a grade de vagas como conteúdo exclusivo do CMS.

**Contexto.** A D-32 pôs um seletor de vagas do ATRAIR dentro do formulário do
Banco de Talentos. Montado, o desenho mostrou o problema: `/carreiras` passou a
ter **duas listas de vagas na mesma página**, de fontes diferentes — a grade
(CMS) e o seletor (ATRAIR) — e quem se candidatava pelo seletor escolhia um
cargo numa lista suspensa, sem ler nada sobre a vaga.

**Opções.** (a) Manter o seletor e sincronizar a grade com ele; (b) trazer a
vaga do ATRAIR para uma página do site (`/carreiras/[slug]`) com o formulário;
(c) a vaga ganha **página pública no próprio ATRAIR**, e o site apenas lista e
aponta para lá.

**Escolha: (c).** Quem abre a vaga é quem cuida do recrutamento, no ATRAIR;
quem recebe a candidatura é o ATRAIR. Pôr a página no meio do site obrigaria a
copiar a descrição da vaga para cá (b) ou a manter dois lugares em sincronia
(a). Em (c) existe **um** lugar onde a vaga é escrita e **um** onde a
candidatura chega; o site faz o que sabe fazer — ser encontrado e levar a
pessoa até a vaga.

**Consequência.**

- **A grade de `/carreiras` lista as vagas do ATRAIR** quando elas existem, e
  cada card leva para a página da vaga lá (`url`, que vem pronta da API — o
  site não monta endereço do ATRAIR). Sem a integração, ou com o ATRAIR fora,
  a grade **cai para a lista do CMS** e a página continua de pé.
- **O seletor de vaga saiu do formulário.** O Banco de Talentos volta a ser o
  que era, e agora com um papel claro: é para quem **não** encontrou vaga que
  sirva. Saíram junto o `vagaId` enviado ao ATRAIR e o `lerVagaEscolhida`.
- **Nem toda vaga aberta é divulgada.** Quem cadastra a vaga no ATRAIR marca
  "tornar a vaga pública"; sem a marca, ela não vem na API e não tem página.
  É decisão de lá (item 173 do roadmap do ATRAIR), e existe porque a ATRA tem
  vagas que não devem ser divulgadas.
- **A página é do ATRAIR e tem a cara do ATRAIR**, com o logo de quem está
  contratando. Não é uma página do site da ATRA hospedada em outro domínio, e
  não deve ser tratada como tal aqui: o site só lista e aponta.
- O ATRAIR continua sem expor valores nem o nome do cliente.

## D-34 — `/consultores` sai da regressão visual; comportamento e smoke assumem

*Decidida em 24/09/2026 por G-ferrari, ao escolher entre gabarito próprio e
saída do gate.*

**Contexto.** Entre 21 e 23/09 a página recebeu seis mudanças pedidas pelo dono
(feature `consultores-solicitacao`, tasks 014 e 017–021, mais a remoção das
promessas de 48h): a chamada "Não encontrou um consultor?" foi para a seção de
diferenciais, o pedido virou uma aba lateral, as tags recolhem, o formulário
encolheu, e a aba adotou o visual da home. Nenhuma delas existe no protótipo.

O gate compara cada rota com uma captura do **legado** (`baseline.spec.ts`).
Para esta rota o gabarito passou a mostrar o desenho antigo: ele não reprova
regressão, reprova a decisão. Regravar "a partir do legado" não resolve — a
captura continuaria sendo a do protótipo.

**Opções.** (a) Gabarito próprio da rota: capturar o app novo e congelar no
estado aprovado; (b) tirar a rota do gate, como `/blog` e `/carreiras` em 4b;
(c) desfazer as mudanças visuais para o gate voltar a fechar.

**Escolha: (b).** (c) significaria reverter decisões de produto tomadas na
semana. (a) foi recusada: é o espelho que `estrategia-de-testes.md` descreve —
"capturar a própria saída e chamar de referência transforma o teste num espelho:
ele passa a provar que o código não mudou, não que está certo".

**Consequência.**

- `ROTAS_COM_GABARITO` perde `/consultores`; os três PNGs saíram de
  `e2e/gabarito/`. São **12 rotas** sob o gate.
- `e2e/consultores.spec.ts` cobre o que a captura cobria e mais: filtro em OU e
  em E (com e sem cobertura total), multi-seleção de senioridade, acúmulo no
  carrinho, remoção, a regra do "primeiro adicionar abre a aba", minimizar e
  expandir, envio com confirmação e o envio vazio recusado pelo navegador.
- `smoke.spec.ts` continua conferindo que a rota responde e que o filtro filtra.
- ⚠️ **O que se perde:** mudança visual não intencional nesta rota não é mais
  pega por ninguém. É o preço da escolha, e está registrado aqui.
- A decisão vale para **esta** rota. Outra que divergir de propósito repete a
  discussão — não herda a saída.

## D-35 — Sai o diagnóstico RC18, entra o diagnóstico de maturidade de dados

*Decidida em 26/09/2026 por G-ferrari, a partir do questionário do Roger (quiz
v1.7), repassado pela Taci depois da reunião de 24/09.* Substitui as tasks
005–007 da feature `rc18`.

**Contexto.** A feature RC18 (PR #11, 13/09) criou `/diagnostico-rc18`: uma
autoavaliação pelas 12 dimensões da RC 18/2025, que grava o lead como
`rc18-diagnostic`. Depois dela chegou o questionário de maturidade do Roger —
DAMA/DMBOK, 32 perguntas em 8 setores, das quais cada pessoa responde de 14 a
17 —, feito para colar no Elementor e enviar ao RD Station. O material está em
[`../02-especificacao/diagnostico-maturidade/`](../02-especificacao/diagnostico-maturidade/).

**Opções.** (a) Manter os dois diagnósticos; (b) estender o RC18 para outros
setores; (c) o questionário do Roger substitui o RC18.

**Escolha: (c).** O RC18 atende um setor e uma norma. O de maturidade atende os
vários clientes da ATRA e dá uma visão melhor de cada um. Dois diagnósticos no
site disputariam o mesmo visitante, e (b) reescreveria do zero o que o Roger já
entregou.

**Consequência.**

- O diagnóstico RC18 sai: rota, motor de pontuação e formulário. O valor
  `rc18-diagnostic` **fica** no enum de `form-submissions`, escondido — apagar
  valor de enum é migração destrutiva, e há leads de teste gravados com ele.
- O novo grava num kind próprio, `data-maturity-diagnostic`: não é específico
  de nenhuma norma, e reaproveitar o nome faria um lead de seguradora chegar ao
  CRM rotulado como RC18.
- É um formulário **transversal**, usado em várias áreas do site, e não um
  anexo da página RC18.
- O lead segue a D-26 (`form-submissions` → e-mail → RD Station **CRM**), e não
  o RD Station Marketing que o material original previa.
- `/solucoes/rc18` continua como solução, e o convite ao diagnóstico dela passa
  a levar ao novo. Se o formulário de contato da página fica ao lado dele é
  pergunta em aberto ao time.
- O desenho — rota, setor escolhido pela URL, o que fica no CMS — é da feature
  `diagnostico-maturidade-dados`, não desta decisão.

## D-36 — O glossário sai do ar até segunda ordem

*Decidida na reunião de 24/09/2026 (ata provisória, sem diarização), registrada
por G-ferrari em 26/09.* A ata não registra o motivo.

**Contexto.** `/glossario` veio do protótipo (MIG-040): item de primeiro nível
do menu, com painel próprio, link no rodapé, e uma das 12 rotas do gate visual.
A reunião pediu que ele fosse escondido.

**Opções.** (a) Apagar a página e os termos; (b) responder 404 e manter tudo
no CMS; (c) deixar acessível pela URL, só sem link.

**Escolha: (b).** É reversível sem reimportar nada. (c) deixaria a página
indexável e alcançável por quem já tinha o link — não é esconder. E 404, não
410: 404 é "agora não", e o robô volta a olhar; 410 tiraria a URL do índice
como coisa que deixou de existir.

**Consequência.**

- A página responde 404 nos dois idiomas (`NO_AR` em `glossario/page.tsx`) e
  sai do sitemap. A collection `glossary-terms` e o código da página ficam.
- Os links saem do menu e do rodapé — no admin, que é onde eles vivem, e no
  seed.
- `ROTAS_COM_GABARITO` perde `/glossario`: são **11 rotas** sob o gate. O smoke
  passa a conferir o 404.
- Para voltar: `NO_AR = true`, repor a categoria no global Navegação e o link
  no Rodapé, devolver a rota ao gate e ao sitemap.

## D-37 — A RC18 sai de Soluções e vira link na página de Bancos

*Decidida em 26/09/2026 por G-ferrari, a partir da reunião de 24/09.* Revê a aba
"RC18" que a feature `rc18` (13/09) pôs no mega-menu de Soluções.

**Contexto.** A RC 18/2025 é norma do setor financeiro. A feature `rc18` a pôs
como quarta categoria de Soluções, ao lado de Inovação & IA, Dados e Governança.
A reunião pediu que ela fosse para dentro do segmento financeiro.

**Opções.** (a) Manter nos dois lugares; (b) mover a página para dentro de
`/segmentos`; (c) tirar de Soluções e chegar a ela pela página de Bancos,
mantendo a URL.

**Escolha: (c).** `/solucoes/rc18` fica: é o endereço que a campanha vai
linkar, e mudá-lo obrigaria a trocar o documento de collection. Muda por onde se
chega, não onde a página mora.

**Consequência.**

- O mega-menu de Soluções e o índice `/solucoes` perdem a categoria RC18. O
  documento segue com `category: 'rc18'` — só deixa de ser agrupado; o valor do
  enum fica.
- A página de Bancos ganha uma chamada para `/solucoes/rc18`, pelo admin.
- O banner da RC18 no carrossel de destaques da home também leva a ela.

## D-38 — O nível do diagnóstico é o do rótulo, em todo lugar

*Decidida em 26/09/2026 por G-ferrari, na task 024 da feature
`diagnostico-maturidade-dados` — o e-mail do resultado é o primeiro lugar em que
o número e o nome do nível aparecem ao lado do que vai ao CRM.* Desvia, de
propósito, do questionário do Roger (v1.7) que a D-35 adotou.

**Contexto.** O HTML v1.7 dá o nível por dois critérios que não concordam. O
**rótulo** (`computeScores`) usa limiares — 1,8 / 2,6 / 3,5 / 4,3 — e é o que
segue para o CRM (`cf_quiz_nivel_dmbok` no original; `diagnostic.level` em
`form-submissions`, e dali para o RD Station). O **título** da tela de resultado
(`renderResult`) arredonda a média (`lvlNum = Math.round(overall)`), e é esse
número que escolhe o nome e a descrição do nível em `LEVELS`. Nas três faixas em
que os critérios se separam, o lead leria um nível no e-mail e o comercial
outro no CRM:

| Média | Rótulo (vai ao CRM) | Título da tela |
|---|---|---|
| 1,5 a < 1,8 | 1 · Inicial | Nível 2 · Repetível |
| 2,5 a < 2,6 | 2 · Repetível | Nível 3 · Definido |
| 4,3 a < 4,5 | 5 · Otimizado | Nível 4 · Gerenciado |

A task 022 portou os dois como estão (D-15), com um teste que fixava a
divergência.

**Opções.** (a) Manter os dois critérios, fiel ao HTML; (b) o título em todo
lugar, trocando o que vai ao CRM; (c) o rótulo em todo lugar.

**Escolha: (c).** O rótulo é o que vai ao CRM, e o número e o nome do nível não
podem discordar entre o e-mail que o lead recebe e o registro com que o
comercial o aborda. (b) mexeria no dado que o Roger desenhou para a automação —
os limiares são o critério explícito, o arredondamento é conta de tela. (a) era
fidelidade ao defeito numa tela que nem existe mais: o resultado agora só sai
por e-mail.

**Consequência.**

- `nivelNumerico` (motor) passa a sair do dígito do rótulo (`nivelDaMedia`). O
  título "Nível N · Nome", a chave de `NIVEIS` (nome e descrição) e o e-mail do
  resultado seguem o rótulo.
- É desvio deliberado do original. `motor.test.ts` continua rodando o HTML ao
  lado e prova que o número difere do `lvlNum` **exatamente** nas três faixas —
  nem uma média a mais. Quando o HTML unificar o critério, esse teste reprova, e
  é a hora de voltar a exigir igualdade.
- Avisar o Roger para unificar na próxima versão do questionário (v1.8), pelo
  rótulo.

## D-39 — A paridade com o protótipo sai do CI; os testes e2e voltam por comportamento

*Decidida em 26/09/2026 por G-ferrari, como designer do site, respondendo a
P-30. Aplicada em 27/09, quando o job `e2e` do CI foi religado.* Estende ao site
inteiro o que a D-34 fez com `/consultores`.

**Contexto.** O gate compara cada rota com uma captura do **legado**, gravada em
21/08. A D-31 (02/09) liberou melhoria de UI, e a passada de 13/09 (`d785a12`)
padronizou raios, tirou bordas de caixa e unificou o ritmo das seções **no app
novo** — o protótipo continua como estava. Medido em 24/09, as rotas sob o gate
divergiam de 2% (relatórios) a 21% (home) dos pixels, com alturas até 316px
diferentes. Ninguém viu antes porque o job `e2e` estava desligado desde 26/08
(decisão do Leonardo, para iterar em homologação). Religá-lo é pré-requisito do
cutover, e com aquele gabarito ele reprovaria as 11 rotas — por decisão de
design, não por regressão.

**Opções.** (a) Regravar o gabarito a partir do app novo; (b) aposentar a
paridade com o protótipo e cobrir as rotas por comportamento, como a D-34 fez;
(c) desfazer as melhorias de UI para o gate voltar a fechar.

**Escolha: (b).** (a) é o espelho que `estrategia-de-testes.md` descreve e que a
D-34 já recusou para `/consultores`: capturar a própria saída prova que o código
não mudou, não que está certo — e aqui ainda congelaria, sem revisão, o estado
de um site em plena passada de design. (c) contraria a D-31 e reverte decisões
de produto. A referência passa a ser **o site como está**, e a cobertura, o que
ele faz.

**Consequência.**

- **Sai do CI e da suíte padrão**, sem ser apagado: `e2e/visual.spec.ts`,
  `e2e/baseline.spec.ts`, `e2e/paridade-ds.spec.ts` e o teste do smoke que
  confere o legado em :3001. O mecanismo é o `testIgnore` de
  `playwright.config.ts`; religa com `PARIDADE_COM_PROTOTIPO=1`, e
  `pnpm gate --baseline` e `--rota` ligam sozinhos. Os PNGs de `e2e/gabarito/`
  ficam como registro de 21/08, não como contrato.
- **O CI não sobe mais o app legado.** O `gate.mjs` só exige o :3001 nos modos
  que capturam dele. A pasta `legacy/` continua lida pelo seed (as fotos de
  `SEED_FIXTURES`, D-27) até a Fase 8.
- **O que roda** — o job `e2e`, agora "smoke · comportamento", e o `deploy`
  volta a esperar por ele (`needs: [verify, e2e]`). É o `pnpm gate` padrão:
  build de produção e, contra ele, o smoke (status PT/EN, 404, redirects da
  D-35, sitemap, dados estruturados, formulários, megamenu, herói),
  `consultores.spec.ts`, `diagnostico-maturidade.spec.ts`, `chat-lead.spec.ts`,
  `cookies.spec.ts`, o contraste nos dois temas (`contraste.spec.ts`), o CSV
  inteiro de redirects (`redirects.spec.ts`) e o axe, que mede sem reprovar
  (D-13).
- `ROTAS_COM_GABARITO` continua sendo a lista de rotas do contraste e do axe; o
  nome ficou histórico.
- **O limite 1 da D-31 cai junto.** "Toda mudança de UI regrava o gabarito" era
  consequência mecânica do aceite visual; sem gabarito no aceite, não há o que
  regravar. Os limites 2 e 3 — D-22 e os `P-xx` em aberto — seguem.
- ⚠️ **O preço:** mudança visual **não intencional** — um espaçamento que
  escorrega, uma seção que encolhe, um bloco que some sem que nenhum teste
  interaja com ele — não é mais pega por pixel em rota nenhuma. O contraste
  continua pegando texto que o tema claro apaga, e o comportamento pega o que se
  clica; o resto depende de olho. É o preço da escolha, e está registrado aqui.
- **Depois do cutover**, um teste visual pode voltar contra o site **aprovado**:
  capturas de um estado que o designer der por certo, gravadas como decisão
  registrada, e não como reflexo do último build. Não é desta decisão — se vier,
  é D nova.

## D-40 — Os ids de GTM e Lusha moram no admin; a Lusha entra sob marketing

*Decidida em 27/09/2026 por G-ferrari (opção B do Passo 3), a partir do pedido da
Karen de 22/09 para instalar o Lusha Website Visitors no site novo.* Estende a
D-30.

**Contexto.** Até aqui o GTM lia o id do container de `NEXT_PUBLIC_GTM_ID`:
trocar exigia acesso à VPS e um deploy, e a variável seguia vazia (P-19). A Lusha
identifica a **empresa** de onde vem a visita, pelo IP, e precisa de um `siteId`
que é da conta da ATRA. Os dois ids decidem que código de terceiro roda em toda
página.

**Opções.** (A) Os dois no ambiente do servidor: só quem tem a VPS troca, com
deploy. (B) Os dois num global do admin: troca sem deploy, pela revalidação que
todo global já dispara.

**Escolha: (B)**, com três travas.

- **Só admin edita** o global `tracking` (Sistema → Rastreamento). Editor vê os
  valores e não muda: trocar o container é trocar o código que roda no site.
- **Formato fechado**, testado duas vezes (`lib/formatos-de-rastreamento.ts`):
  no admin, ao salvar, e no mapper, antes da página. `GTM-` com maiúsculas e
  dígitos; o `siteId` da Lusha, um UUID. Nada fora disso chega à URL de um
  script.
- `NEXT_PUBLIC_GTM_ID` fica **de reserva** para o GTM, lida no servidor. O
  admin vence. A Lusha nasceu no admin e não tem reserva.

**A Lusha entra sob marketing**, não sob estatística: é identificação de conta
para prospecção, não medição anônima de uso. O componente
(`components/layout/lusha.tsx`) espelha o `Gtm`: o script **nem existe no DOM**
antes do aceite, e revogar depois não o descarrega. Como marketing passou a
significar outra coisa, `VERSAO_DE_CONSENTIMENTO` foi de 1 para 2 — quem aceitou
marketing quando ele era só a UTM é perguntado de novo.

**Consequência.**

- **Preencher o id não carrega nada sozinho.** Cada script espera o aceite da
  sua categoria, e sem `bannerMessage` no `cookie-consent` (P-14) não há aviso,
  logo não há aceite. ⚠️ Onde o texto provisório do aviso foi semeado à mão
  (`scripts/seed/cookie-consent.ts`, em dev e homologação), o aviso existe: um
  id preenchido ali **carrega de verdade** para quem aceitar.
- **Os eventos** (`rastrear`, `lib/rastreio.ts`) deixaram de ler a variável: o
  `Gtm` avisa o módulo quando tem container (`definirContainer`).
- **Conteúdo segue da ATRA (D-22).** O parágrafo da Lusha na política de
  privacidade (P-14) e a descrição da categoria marketing no aviso são texto do
  marketing, editado no admin. A reserva em código da descrição de marketing
  (`lib/mappers/cookie-consent.ts`) leva, depois da frase da UTM, o texto da
  Karen **literal** — "sem tirar nem pôr", por decisão de G-ferrari em 27/09 —,
  porque sem ele a descrição omitiria a Lusha. Em inglês é tradução, marcada
  para revisão. O texto completo dos cookies (aviso, categorias, política) vai
  para revisão da ATRA, na P-14.
- O container do site atual é o `GTM-KR2VWNK`, com o GA4 `G-619E22CJKE` dentro
  (lido no HTML público do atra.com.br em 27/09). Reaproveitá-lo mantém a série
  do Analytics — o que responde, na prática, a P-19. Falta a Karen confirmar
  quem administra o container e que ele vale para o site novo.
- Coberto por `e2e/rastreamento.spec.ts` (sem aceite, só estatística, só
  marketing, aceite da versão 1, aceite dado depois), com ids de teste que o
  seed só grava com `SEED_FIXTURES=1`, e por `lib/mappers/tracking.test.ts`.

## D-41 — A integração com o ATRAIR liga e desliga no admin, em duas chaves

*Decidida em 29/09/2026 por Leonardo (dono do produto), ao pedir um feature
flag para a integração que carrega as vagas.* Estende a D-33, que trouxe as
vagas do ATRAIR para `/carreiras`, e segue o precedente da D-40, que tirou os
ids de rastreamento do ambiente.

**Contexto.** Desde a D-33 a grade de `/carreiras` vem do ATRAIR, e quem
decidia isso era o **ambiente**: `ATRAIR_API_URL` + `ATRAIR_API_KEY`
preenchidas ligavam, vazias desligavam, e mudar exigia deploy. Dois problemas.

O primeiro é operacional: desligar a integração — porque o ATRAIR está em
manutenção, porque o RH quer publicar vaga pelo CMS numa semana específica — não
podia ser feito por quem opera o site.

O segundo é pior e estava invisível. O desligamento era **implícito**:
`buscarVagasAbertas` devolvia `VagaAberta[]`, e `[]` queria dizer três coisas
incompatíveis — integração desligada, ATRAIR fora do ar, e ATRAIR respondendo
que **não há vaga aberta**. As duas primeiras querem a lista do CMS na tela; a
terceira quer a página vazia. Colapsadas em `[]`, uma vaga fechada no ATRAIR
**voltava ao ar** pela lista antiga da collection `jobs`, sem ninguém ver.

**Opções.** (a) Uma chave só, para a integração inteira; (b) duas chaves, uma
para a vinda das vagas e outra para a ida dos currículos; (c) manter no ambiente
e só documentar melhor.

**Decisão: (b), duas chaves, no global `integrations` (Sistema → Integrações).**

- **`atrair.jobsFeed`** — a grade de `/carreiras`. Ligada, as vagas vêm do
  ATRAIR e o card leva para a vaga lá. Desligada, vêm da collection `jobs`, com
  página própria em `/carreiras/[slug]`.
- **`atrair.talentPool`** — a ida do currículo do Banco de Talentos. Separada
  por decisão do dono: as duas pontas quebram por motivos diferentes e se
  desligam em momentos diferentes. Nada aqui muda o que o candidato vê — a
  inscrição é gravada no admin antes de qualquer sincronização (D-26).
- **`atrair.endpoint`** — o endereço, editável, que **nasce preenchido** com o
  do ambiente (`ATRAIR_API_URL`, que segue de reserva no mapper: o admin vence).
- **Só admin edita.** O site manda a `ATRAIR_API_KEY` no cabeçalho para o
  endereço deste campo — trocar o endereço é escolher para quem a chave de
  servidor é entregue. Formato fechado em `lib/formatos-de-integracao.ts`,
  testado duas vezes (admin e mapper): URL absoluta, sem query, sem fragmento,
  sem credencial embutida, e **`https` obrigatório** menos para o ATRAIR local —
  `http` para host externo poria a chave em texto claro na rede.

**A chave de API fica no ambiente.** Endpoint e liga/desliga são configuração;
`ATRAIR_API_KEY` é credencial, e credencial em coluna do Postgres entra no
backup diário e aparece no admin. As duas chaves são, portanto, a **segunda**
tranca: ligadas sem a credencial no servidor, a integração segue inerte.

**Consequência.**

- `buscarVagasAbertas` passou a devolver **`ResultadoDeVagas`**, um tipo somado:
  `{ fonte: 'atrair', vagas }` é "o ATRAIR respondeu" — inclusive com `vagas:
  []`, que mostra o vazio da página; `{ fonte: 'cms', motivo }` é "não foi
  possível perguntar", e aí o CMS assume. É a distinção que a decisão existe
  para criar, e o tipo é o que impede desfazê-la por descuido. A prop do bloco
  virou `VagaAberta[] | null` pela mesma razão.
- **As duas chaves nascem ligadas** (`defaultValue: true`), e um global ainda
  não gravado é lido como ligado (`?? true` no mapper). Somado à credencial no
  ambiente, isto faz a decisão **não mudar o que está no ar**: em produção, onde
  `ATRAIR_API_KEY` não está provisionada, a integração continua inerte e a grade
  continua vindo do CMS.
- ⚠️ O `defaultValue` do endpoint é **função, não literal**. Literal, o drizzle
  o assa como `DEFAULT` da coluna, com o valor do `ATRAIR_API_URL` de quem
  *gerou* a migração: a primeira tentativa produziu
  `"atrair_endpoint" varchar DEFAULT 'http://host.docker.internal:3300'` num
  arquivo versionado que roda no CI e em produção. Migração
  `20260929_122603_integracoes`.
- Ligar e desligar **não pede deploy**: o hook dos globals revalida o site
  (MIG-143). ⚠️ Desligar tem efeito imediato — a página deixa de chamar o
  ATRAIR. Ligar pode levar até 5 min para mostrar vaga nova, que é o cache do
  `fetch` da lista.
- O CI e o `pnpm gate` rodam **sem** as envs do ATRAIR, então a grade cai para o
  CMS e o smoke de `/carreiras` — que exige um link `/carreiras/<slug>` — segue
  valendo. O gabarito de `/carreiras` já estava fora do gate desde a Fase 4b.
- Coberto por `lib/atrair.test.ts` (os três motivos de cair para o CMS, as duas
  chaves independentes, e o caso "ATRAIR respondendo zero vagas é `atrair`"),
  `lib/formatos-de-integracao.test.ts` e `lib/mappers/integracao.test.ts`.
- ⚠️ **Pendência:** o `endpoint` de produção. O repo nunca registrou a URL do
  ATRAIR no Cloud Run — `docs/04-infra/ambientes.md` só a descreve. Enquanto
  `ATRAIR_API_URL` não for provisionada na VPS, o campo nasce apontando para o
  endereço de desenvolvimento e o mapper o recusa (`endpoint: null`), o que é o
  estado seguro: a grade vem do CMS.

## D-42 — Toda página interna termina com a mesma faixa, e as soluções perdem o formulário

*Decidida em 29/09/2026 por G-ferrari, na leva de ajustes antes dos testes de
30/09.*

**Contexto.** Cada tipo de página interna fechava de um jeito: case, artigo,
webinar e material com a caixa azul `ContactCta` (telefone, e-mail e "Fale com
um especialista"); as 12 soluções do WordPress e os 8 segmentos com uma faixa
escura seguida do **formulário** na própria página; IA e RC18 com um botão que
abria o **WhatsApp** (na RC18, o do Fabio); /sobre com "Vem ser ATRA", para as
vagas. A página do Google Cloud já terminava com a faixa que o dono queria para
todas.

**Decisão.** Todas as páginas internas terminam com a faixa do Google Cloud —
"Entre em contato", **"Fale conosco" para /contato** e "Dúvida Rápida? Fale com
nossa IA" para /chat —, com o texto da homologação em 29/09. Nas soluções e
segmentos **o formulário sai** ("Tira o formulário"): quem quer falar vai para
/contato, e o "Quero saber mais" do herói, que rolava até o formulário, passa a
levar para lá.

**Consequências.**

- Páginas em código usam `components/layout/chamada-final.tsx`, que é o próprio
  `BlocoCta` na variante `dark-centered` com texto PT/EN. As páginas por blocos
  foram trocadas pela migração `20260929_223200_fim_das_paginas_internas`, com a
  regra e a trava em `migrations/arquivos/fim-das-paginas.ts` (com teste): só
  mexe em página que termina como a migração conhece, e avisa no log o que
  deixou de fora. O seed (`migracoes-de-dados.ts`) e os importadores do
  WordPress chamam a mesma migração no fim, para banco novo sair igual.
- **Fica de fora a página de cada vaga**: a faixa dela é de recrutamento ("Quer
  fazer parte do time? Falar com o RH") e entra na revisão das vagas.
- A RC18 perde, no fim, o selo do prazo (a variante centralizada não o desenha)
  e o WhatsApp do Fabio; o herói dela segue igual, com os dois.
- Menos captura de lead dentro da página: o formulário de /contato passa a ser o
  único caminho de texto livre fora da home. Foi escolha explícita, contra a
  recomendação de mantê-lo.
- O texto da faixa está em dois lugares — o componente e cada bloco gravado. O
  bloco é editável no admin página a página; o componente, só por código.

## D-43 — "Relatórios" vira "ATRA na mídia", com endereço novo antes do lançamento

*Decidida em 01/10/2026 por G-ferrari, na véspera da virada.*

**Contexto.** A seção `/relatorios` veio do protótipo como arquivo de relatórios
para baixar, com três itens de exemplo. O que a ATRA quer naquele lugar é a
presença dela na imprensa.

**Decisão.** A seção passa a se chamar **"ATRA na mídia"** e o endereço muda
junto, para `/atra-na-midia` (`/en/atra-in-the-media`), **antes** de o site ir ao
ar — depois, a troca custaria links e indexação apontando para o antigo. A seção
**vira matérias de imprensa** (veículo, data, link para fora, sem download nem
formulário), mas isso é mudança de modelo e fica como tarefa: hoje muda só o
nome e o endereço.

**Consequências.**

- `lib/routes.ts`: a chave continua `relatorios`, o endereço não. A pasta da
  rota foi renomeada (o sistema de arquivos usa o caminho em português), e
  `/relatorios` e `/en/reports`, com e sem slug, redirecionam por
  `ROTAS_RENOMEADAS` (`lib/redirects.ts`), separada de `ROTAS_APOSENTADAS`
  porque lá toda linha carrega `?setor=`.
- No CMS, a migração `20261001_120000_relatorios_vira_atra_na_midia` troca o
  rótulo do menu, a aba e a categoria dos cartões da página Insights, e todo
  link para `/relatorios`. A regra (`migrations/arquivos/atra-na-midia.ts`, com
  teste) troca rótulo exato e destino, **nunca frase**.
- ⚠️ **Fica com o marketing (D-22):** a descrição do item no menu ("Análises
  profundas do mercado de dados.") e a da página Insights ("…relatórios de
  mercado…") ainda falam de relatório; os itens seguem com selo "Relatório" e
  botão "Baixar Relatório Grátis" até o modelo mudar. A meta descrição da página
  também é a antiga.
- Collection `resources` e tipo `report` não mudam de nome: a renomeação de
  verdade vem com o modelo de matéria.

## D-44 — Push na `main` também publica

*Decidida em 01/10/2026 por Leonardo, ao preparar a publicação do site.*

**Contexto.** Desde 24/08 o deploy era exclusivo da `migracao`: o job `deploy`
do `ci.yml` só rodava em push nessa branch. A `main` recebia CI (lint, types,
e2e) mas nunca publicava, e estava 209 commits atrás. Publicar dependia de quem
trabalha na `migracao` — um gargalo de pessoa, não de código.

**Decisão.** O job `deploy` roda **só em push para `main`**. A `migracao`
continua sendo a branch de trabalho, com CI completo, mas deixa de publicar:
publicar é fazer merge da `migracao` na `main`. Qualquer pessoa com permissão
de merge publica, sem depender de desenvolvedor específico.

**Consequências.**

- Push na `migracao` roda lint, types e e2e e para aí. O servidor só muda
  quando a `main` muda.
- ⚠️ O merge é sempre **da `migracao` para a `main`**, nunca o contrário. Um
  push de `main` atrasada leva ao ar código velho sobre um banco que já
  recebeu as migrações novas — o Payload cai em `column ... does not exist`.
  A `main` foi sincronizada em 01/10 (estava 209 commits atrás, parada no
  merge do PR 12).
- PR continua sem deploy: o `if` exige `push`.
- Fica recomendada a proteção da `main` no GitHub, exigindo o CI verde antes
  do merge: "qualquer um pode publicar" não deve virar "qualquer push publica".

## D-45 — A homologação perde a senha

*Decidida em 01/10/2026 por Leonardo, ao abrir a homologação na VM do Google
para os funcionários da ATRA.*

**Contexto.** Desde 24/08 o ambiente de homologação ficava atrás de um Basic
Auth no Caddy (usuário e hash bcrypt no `.env.prod`), para robô não entrar e
link vazado não virar site paralelo. Com a homologação interna, cada
funcionário precisaria da senha, e ela colidia com o header `Authorization`
do CMS (ver a nota do runbook de cutover).

**Decisão.** O bloco `basic_auth` sai do Caddyfile e as variáveis
`BASIC_AUTH_USER` e `BASIC_AUTH_HASH` saem do compose. O que continua
segurando indexação é o `X-Robots-Tag: noindex` e o `robots.txt` bloqueando
tudo — isso não muda enquanto o ambiente for homologação.

**Consequências.**

- O conteúdo da homologação fica acessível a quem tiver a URL. É o mesmo
  conteúdo já público em atra.com.br, mais o que o marketing editar antes da
  virada; link vazado é risco aceito pelo dono.
- O `deploy.sh` segue aceitando 401 na conferência externa, por
  compatibilidade; o que importa é que 200 passa.
- A nota do runbook sobre autenticar por cookie no CMS deixa de ser
  necessária: sem o Basic, o header `Authorization` fica livre para o JWT.

## D-46 — Observabilidade de erros: Sentry inerte até a conta, uptime por issue, logs no journald

> ⚠️ **Revista pela [D-68](#d-68--o-alerta-de-queda-vai-para-o-google-cloud-monitoring) em 23/10/2026:** o uptime sai do GitHub Actions para o Google Cloud Monitoring. Sentry e logs seguem como estão abaixo.

*Decidida em 01/10/2026 por Leonardo, depois de uma queda percebida por um
testador que ninguém conseguiu medir.*

**Contexto.** A spec de observabilidade (backup-e-observabilidade.md) existia
desde agosto, mas MIG-122 (Sentry) esperava uma conta e MIG-124 (uptime)
esperava um destino de alerta. Sem log de acesso no Caddy e com o log dos
containers morrendo a cada deploy, a investigação de 01/10 só conseguiu
reconstruir a linha do tempo pelo journal do Docker.

**Decisão.** Implementar o que não depende de conta nenhuma, e deixar o Sentry
pronto para o dia em que a conta existir:

- **Sentry** nos três lados (servidor, edge, navegador), com `environment`
  derivado de `NEXT_PUBLIC_SITE_URL`, `release` igual ao SHA do deploy, 0.1 de
  amostra, sem PII (padrão do SDK 11; `sendDefaultPii` não existe mais), corpo e cookies da requisição removidos no
  `beforeSend`, e ruído de extensão de navegador descartado. **Sem DSN o SDK é
  inerte** — é como roda no CI, no dev e no gate. Sem upload de source map nem
  criação de release pelo plugin: exigem token, e é decisão separada.
- **Uptime pelo GitHub Actions**, a cada 5 minutos (o mínimo do cron), com os
  alvos da spec e a validade do certificado. Queda abre uma issue com a
  etiqueta `uptime` e a fecha ao voltar; o e-mail do GitHub é o alerta. É
  interino, porque o cron atrasa e 5 min não é 1 min, mas é o destino de
  notificação que existe.
- **Logs**: containers no journald do host (30 dias, 2 GB), que sobrevive ao
  `--force-recreate`; log de acesso do Caddy em arquivo JSON por 30 dias.

**Consequências.**

- `SENTRY_DSN` e `NEXT_PUBLIC_SENTRY_DSN` entram no `.env.prod` quando a conta
  existir; o segundo é build-arg no `deploy.sh`. Nada mais muda para ligar.
- O cron só roda na branch padrão; o alvo vem de `vars.SITE_URL` do
  repositório, para a virada de domínio não exigir commit.
- Trocar o driver de log exige recriar os quatro containers uma vez. Postgres
  e MinIO são recriados à mão, no mesmo intervalo de um deploy.

## D-47 — O blog tem paginação de verdade, com um endereço por página

*Decidida em 02/10/2026 por G-ferrari, a partir da análise da listagem na
homologação.*

**Contexto.** A paginação do blog veio do protótipo como decoração: dois botões
fixos, "1" e "2", que mudavam de cor e não fatiavam nada (débito registrado na
Fase 3). Com a carga do WordPress o defeito cresceu sem ninguém ver: a consulta
pedia `limit: 100`, havia 207 artigos, e os **107 anteriores a maio de 2025 não
apareciam na lista nem na busca** — só abriam por link direto. A página
carregava os 100 cartões de uma vez (561 KB de HTML), e a barra de categorias —
seis nomes fixos do protótipo — nunca achava nada, porque os artigos vieram sem
tag (P-27).

**Opções.** (A) Paginar só no navegador, com a página num parâmetro
(`/blog?pagina=2`): um endereço só; ou a rota deixa de ser pré-montada, ou a
página 2 abre mostrando a 1 antes de trocar. (B) Um endereço por página
(`/blog/pagina/2`), pré-montado como o resto do site.

**Decisão.** (B), com **12 artigos por página** e a barra de categorias
**escondida enquanto nenhum artigo tiver tag**.

**Consequências.**

- `/blog` é a primeira página e `/blog/pagina/[numero]` as seguintes;
  `/blog/pagina/1` redireciona para `/blog`, e número inválido ou além da última
  dá 404. Cada página é canônica de si mesma. O destaque do topo só existe na
  primeira; nas outras o título da lista é o `h1`, com "Página N de T".
- A ilha recebe **todos** os artigos (`lib/blog.ts`, sem `limit`) e mostra a
  fatia da rota. É o que faz a **busca valer para todos**: com busca ou filtro a
  lista é o resultado, paginado em estado, com botões em vez de links. O custo é
  a lista inteira no payload de cada página — ~0,5 KB por artigo; rever se o
  blog passar de uns 600.
- A conta mora em `lib/paginacao.ts`, com teste (fatias que cobrem a lista sem
  repetir nem pular; numeração com reticências). A regra das categorias em
  `lib/categorias-do-blog.ts`: só aparece a que tem artigo, então a barra volta
  sozinha quando o marketing classificar os artigos.
- ⚠️ No inglês o trecho continua `pagina` (`/en/blog/pagina/2`): o proxy só
  traduz o primeiro segmento. Traduzir entra com a tarefa de tradução.
- ⚠️ O banco do CI tem só as fixtures, uma página: o smoke confere as bordas da
  rota e que a numeração não aparece; a paginação em escala foi conferida num
  banco local com os 213 artigos importados.

## D-48 — O tema segue o sistema na primeira visita e guarda a escolha

*Decidida em 02/10/2026 por G-ferrari.*

**Contexto.** O site abria sempre no tema escuro e esquecia a troca do
alternador a cada carregamento — herança do protótipo (`App.tsx:2575`), anotada
no próprio componente como melhoria para depois do aceite visual. Quem usa o
computador no claro recebia um site escuro em toda visita.

**Decisão.** Três regras, em ordem: quem já escolheu no alternador recebe o que
escolheu; quem nunca escolheu recebe o tema do sistema, e o site o acompanha ao
vivo; sem saber nenhum dos dois (sem JavaScript, robô), escuro. A escolha fica no
`localStorage` do navegador, na chave `atra-tema`.

**Consequências.**

- A regra está em `lib/tema.ts`, duas vezes de propósito: em TypeScript
  (`temaInicial`) e como texto de `<script>` (`SCRIPT_DO_TEMA`), que roda no
  começo do `<body>`, antes da primeira pintura — o servidor manda `dark`,
  porque a página é pré-montada, e esperar a hidratação faria quem usa o claro
  ver o site piscar no escuro. O teste roda o texto contra a função.
- ⚠️ O `<html>` passou a ser desenhado por um componente de cliente
  (`components/layout/tema.tsx`), que lê a mesma fonte que o alternador. Não é
  enfeite: quando uma hidratação falha, o React remonta a árvore e regrava a
  `class` do `<html>` com o que o componente manda. Vindo do layout de servidor
  era sempre `dark`, e o tema certo durava meio segundo (medido em dev, onde
  `?e2e=1` faz a hidratação falhar pelos contadores).
- A suíte e2e segue no escuro (`colorScheme: 'dark'` no `playwright.config`); o
  caso claro e a memória da escolha estão no smoke. O contraste troca a classe
  do `<html>` à mão, e o React não desfaz: só regrava quando a própria fonte
  muda.
- ⚠️ **Política de cookies (P-14):** `atra-tema` é preferência de exibição, não
  rastreamento — não identifica ninguém nem sai do aparelho — e não depende do
  aceite do aviso. Tem de ser **citada** no texto da política quando a Karen o
  revisar.

No mesmo PR, sem decisão própria: o bloco "Abas de destaque" (usado em "Soluções
Integradas" e, na homologação, em "Cases de sucesso") só distribui a lista pela
altura do painel a partir de 4 itens — com 2, os cartões ficavam um no topo e
outro no rodapé — e o painel passou a ter a altura do maior item, em vez de
crescer e encolher a cada troca.

## D-49 — "ATRA na mídia" vira matérias de imprensa, com collection própria

*Decidida em 02/10/2026 por G-ferrari. Completa a D-43, que só trocou o nome e
o endereço.*

**Contexto.** A seção `/atra-na-midia` ainda mostrava os três relatórios de
exemplo do protótipo, com selo "Relatório" e botão de download. O WordPress tem
a página de verdade, `/atra-na-midia/`: seis matérias, entrevistas e vídeos, cada
uma com capa, veículo, título, resumo e link para fora.

**Decisão.** A seção passa a ter o molde de `/webinars` — destaque rotativo no
topo e grade de cartões — com o conteúdo da página do WordPress. Duas escolhas:

- **O cartão abre a matéria no veículo, em outra aba**; não há página interna
  por matéria. Uma página nossa só teria o resumo e um botão, e seria página
  magra (D-08).
- **Os relatórios de exemplo saem do site.** Continuam guardados no admin
  (`resources`, tipo `report`), sem rota.

**Consequências.**

- Collection **`press`** (Conteúdo → ATRA na mídia): título, veículo, resumo,
  link (`unique` — é a identidade do item), capa, tipo (matéria ou vídeo), data
  opcional e ordem. Sem `slug` nem `seo`, porque não há página por item. O tipo
  só muda o desenho: vídeo ganha o botão de play e "Assistir".
- As seis matérias entram pela migração `20261002_170000_materias_da_imprensa`,
  com o texto literal em `migrations/arquivos/atra-na-midia/` e as capas ao
  lado. Só age onde a carga do WordPress está; em banco novo quem as cria é o
  seed, pela mesma função — o job `verify` do CI não tem storage para as capas.
- A rota `/atra-na-midia/[slug]` saiu. `/relatorios/:slug` e
  `/en/reports/:slug` passam a redirecionar para a **lista**. A chave da seção
  em `lib/routes.ts` virou `midia`.
- O `FeaturedHero` ganhou dois opcionais por item: `externo` (abre em outra
  aba) e `actionLabel` (texto do botão). O destaque mostra as 4 primeiras, para
  a régua de miniaturas não ganhar barra de rolagem.
- A página antiga fechava com um formulário próprio ("Quer falar sobre dados,
  IA e inovação?"); aqui vale o fim padrão (D-42).
- ⚠️ **Collection nova mexe em tabela que migração antiga consulta.** Toda
  collection ganha uma coluna em `payload_locked_documents_rels`, que o Payload
  lê a cada `update`. Em banco novo, a migração do RC18 de 28/09 fazia um
  `update` antes de a coluna existir. A coluna nasce em
  `20260927_215500_locked_documents_press`, idempotente — a segunda vez em uma
  semana que a mesma armadilha aparece (ver `…_partner_showcase_source`).
- ⚠️ **Fica com o marketing (D-22):** na página Insights, a aba "ATRA na mídia"
  ainda mostra dois cartões de relatório do protótipo, e a descrição do item no
  menu fala de "análises profundas do mercado de dados". Os dois se editam no
  admin. O texto de apresentação da página (título e dois parágrafos, literais
  do WordPress) e a descrição para buscadores estão no código.

## D-50 — O rodapé tem um link só para as políticas

*Decidida em 02/10/2026 por G-ferrari.*

**Contexto.** A coluna "Legal" do rodapé tinha três links — Privacidade, Termos
de Uso e Cookies —, herdados do protótipo. Desde MIG-094 os três levavam à
mesma página, `/politicas-e-termos`, porque a ATRA tem um documento só: quem
clicava em "Cookies" caía no topo do mesmo texto.

**Decisão.** Fica um link, **"Políticas e Termos"**, que é o nome da página.

**Consequências.**

- O rodapé é global do CMS, e o deploy não roda seed: a troca chega pela
  migração `20261002_180000_rodape_link_unico_de_politicas`, com a regra em
  `migrations/arquivos/rodape-legal.ts`. Ela junta só os links **repetidos**
  para a página de políticas; outro link na mesma coluna fica, e rodapé já
  arrumado no admin não é tocado.
- O inglês recebe "Policies and Terms", tradução literal, à espera da revisão
  de tradução (P-08).
- Separar de novo — uma página por documento, ou âncora por seção — é decisão
  jurídica e de conteúdo, e se faz no admin (Sistema → Rodapé).

## D-51 — Camada de conversão no menu de Soluções

*Decidida em 02/10/2026 por G-ferrari, a partir da especificação e do print de 30/09.*

**Contexto.** O menu de Soluções só listava as soluções: nenhuma saída para
quem ainda não sabe o que procura, e nenhum caminho para contato sem fechar o
menu.

**Decisão.** Um painel fixo à direita do mega-menu, igual nas três abas:

- **"Por onde começar?"**, com três caminhos — Decidir mais rápido com dados,
  Colocar IA no negócio, Cortar custo e risco em nuvem — que levam ao
  diagnóstico de maturidade;
- o botão **"Falar com um especialista"**, sempre visível, para `/contato`;
- a **prova social em uma linha**: 140+ especialistas · 15+ anos · Parceira
  Google Cloud · 5x GPTW · 4x LIPT;
- embaixo, o **case da aba**: muda conforme a aba (IA, Dados ou Governança),
  alterna quando a aba tem mais de um, e o clique abre o case.

**Consequências.**

- Tudo é conteúdo do CMS, no global **`conversion-panel`** (Sistema → Painel do
  menu de Soluções): título, abertura, caminhos (ícone, título, descrição,
  destino), botão, itens da prova social e até 3 cases por aba. **Sem título, o
  painel não é desenhado** e o menu sai como era.
- ⚠️ **Global próprio, e não campos em `navigation`.** A migração de dados de
  01/10 lê `navigation` com o config de hoje; coluna nova ali quebraria o
  `migrate` em banco novo (a armadilha do CLAUDE.md). Global novo só cria
  tabela que nenhuma migração antiga consulta.
- O conteúdo chega aos ambientes pela migração
  `20261002_203000_painel_de_conversao`, em dois passos com trava própria:
  textos só em painel vazio; cases só se nenhuma aba tiver escolha. O seed
  chama a mesma função depois de criar os cases.
- **Aba sem case escolhido mostra os 3 mais recentes**, e case despublicado
  some do painel sozinho — a consulta só traz publicado.
- **Só a partir de 1280px** (`xl`). Em 1024px os cartões de solução, apertados
  ao lado do painel, cresciam e a última linha da aba de Dados saía da tela.
  Abaixo disso, e na gaveta do celular, o menu é o de antes.
- O rodízio de cases para com o ponteiro ou o foco em cima, com "reduzir
  movimento" ligado no sistema e sob `?e2e=1`.
- ⚠️ **Fica com o marketing (D-22):** qual case vai em qual aba. A migração
  parte de uma distribuição inicial — três cases em Dados, um em Governança,
  nenhum em IA, porque nenhum dos quatro publicados é de IA. E os números: o
  painel diz **5x GPTW**, e "Configurações do site" ainda diz 4x, marcado como
  número em disputa (P-01).
- O inglês é tradução literal, à espera da revisão (P-08).
- **06/10, revisão com a Karen:** o terceiro caminho ("Cortar custo e risco em
  nuvem") virou o **segundo botão**, "Faça seu diagnóstico agora", ao lado de
  "Falar com um especialista" — o diagnóstico ganha o peso de uma ação. A
  prova social fica. Campos `secondaryCtaLabel`/`secondaryCtaHref` no global e
  migração de dados `20261007_011000`, que só tira o caminho se ele ainda
  tiver o título de 02/10. Os outros dois caminhos são do marketing (D-22).

## D-52 — Estrutura nova do menu de Soluções: 4 abas, 18 soluções

*Decidida em 02/10/2026 por G-ferrari, com a lista de abas e soluções.*

**Contexto.** O menu tinha 18 soluções em 3 abas — as 6 do protótipo e as 12
páginas trazidas do WordPress —, com nomes e agrupamento herdados do site
antigo. A oferta foi redesenhada.

**Decisão.** O menu passa a ter **4 abas** e **18 soluções novas**:

- **IA & Analytics Avançada** (5) — IA Generativa & Agentes Conversacionais,
  Analytics Conversacional, Modelos Preditivos & de Recomendação, Extração
  Inteligente de Documentos, BI & Advanced Analytics;
- **Dados & Cloud** (6) — Plataforma de Dados & Lakehouse, Engenharia de Dados
  & Pipelines, Migração & Modernização, Integração de Dados, Master Data &
  Customer 360, Apps Web, Mobile & APIs;
- **Governança & FinOps** (2) — Governança & Qualidade de Dados, FinOps &
  Eficiência em Nuvem;
- **Serviços Especializados** (5) — Fábrica de Soluções de Dados, Sustentação
  Remota Especializada, Alocação de Consultores, Assessoria em Produtos,
  Cultura de Dados & Treinamentos.

Três escolhas do G-ferrari, entre as alternativas apresentadas:

- **As 18 antigas são apagadas de vez**, e não despublicadas nem
  reaproveitadas — inclusive a página de IA do protótipo e a Alocação de
  Consultores remontada em 26/09.
- **As novas nascem no ar, como esqueleto**: o topo, com o título e a frase da
  lista, e a faixa final padrão (D-42). Sem texto inventado; o time da ATRA
  escreve cada página no admin.
- **"Analytics Conversacional" é o cartão em destaque**, com o selo
  "Diferencial ATRA".

**Consequências.**

- A troca chega pela migração `20261002_213000_nova_estrutura_de_solucoes`, com
  a lista em `migrations/arquivos/solucoes-estrutura.ts`. Ela só apaga o que
  está em `SLUGS_ANTIGOS`, e não faz nada se a solução-marcador da estrutura
  nova já existir — é o que impede uma segunda corrida de apagar página já
  escrita.
- ⚠️ **O que traz o texto antigo de volta é o backup diário da VPS**, ou o
  WordPress enquanto ele existir. As imagens ficam na Biblioteca.
  `import-solutions.ts` foi aposentado: recusa rodar sem `--mesmo-assim`.
- **A RC18 fica.** Tem página, não tem aba (D-37), e não está na lista do que
  sai.
- As abas moram num lugar só, `lib/abas-de-solucoes.ts`, de onde leem a
  collection, o menu, o índice e o painel de conversão. ⚠️ Os três valores
  antigos de `solutions.category` ficaram e só o rótulo mudou (renomear valor
  de enum é migração destrutiva): `governance-culture` é "Governança &
  FinOps". A quarta aba é o valor novo `specialized-services`.
- Campo novo **"Selo"** na solução (`badge`, localizado): preenchido, o cartão
  ganha contorno e o selo no menu e no índice. A coluna nasce cedo, em
  `20260927_215600_solutions_badge` — a terceira vez da armadilha da migração
  de dados antiga em banco novo.
- **Endereços antigos.** `/solucoes/<antigo>` leva à solução nova mais próxima
  em assunto (`SOLUCOES_QUE_MUDARAM`, em `lib/redirects.ts`), e as 11 URLs do
  WordPress que apontavam para páginas que saíram vão direto ao destino novo no
  `redirects.csv`. Alocação de Consultores e Assessoria em Produtos mantêm o
  endereço.
- O rodapé passa a listar as quatro abas (migração
  `20261002_213100_rodape_com_as_abas_novas`), e o painel de conversão (D-51)
  ganha a escolha de cases da quarta aba.
- No CI não há mais seed de solução do menu: as 18 entram no `migrate`, que não
  depende de conteúdo nem de storage. `solucoes.ts`, `solucao-ia.ts` e
  `solucoes-wp.ts` saíram do repositório.
- A rota `solucao-detalhe` dos testes passa a ser uma solução nova; a paridade
  com o protótipo não vale mais para ela (como `/consultores`, D-34). Os blocos
  `methodCards` e `bentoGrid` ficaram sem página que os use.
- O inglês repete o português, com o mesmo endereço (P-08).
- ⚠️ **Fica com o marketing (D-22):** o conteúdo das 18 páginas — antes da
  virada, ou vão ao ar magras (D-08) —; o texto do assistente do site (ATRA
  AI), que ainda descreve a oferta antiga; e a home, onde o bloco "Soluções
  Integradas" segue com os nomes de antes.

## D-53 — Vagas sincronizadas com o WordPress; o candidato vai ao banco de talentos

*Decidida em 03/10/2026 por G-ferrari, na revisão da página de cada vaga.*

**Contexto.** A revisão das 7 páginas de vaga na homologação achou três coisas:

- **As vagas estavam desatualizadas.** A carga de 25/08 trouxe 7; em 03/10 o
  WordPress tinha 9 — 4 das 7 tinham fechado e 6 eram novas. É lá que o RH abre
  e fecha vaga até a virada.
- **Não havia como se candidatar na página.** No WordPress cada vaga tem
  formulário com currículo; aqui ele existe (MIG-102), mas espera a P-17
  (retenção do CV e acesso do RH). E a faixa final dizia "deixe seu currículo no
  banco de talentos" com um botão para o contato **comercial**, mostrando o
  telefone e o e-mail de negócios: a candidatura chegaria ao RD Station como
  lead de venda.
- **Contraste**: o topo azul, com texto laranja e cinza, e a caixa final — 10
  pontos por página no axe.

**Decisão.** Três escolhas do G-ferrari:

- **Sincronizar com o WordPress** por migração de dados, e repetir antes da
  virada.
- **Enquanto a P-17 não chega, o candidato vai ao banco de talentos** de
  `/carreiras` — pelo botão do topo e pelo da faixa final. Sai o contato
  comercial da página.
- **A página da vaga usa as peças das outras páginas internas**: o topo é o
  `BlocoHero` e o fim é a faixa padrão (`BlocoCta`), com o texto de carreiras.

**Consequências.**

- `scripts/wp-import/exportar-vagas.ts` escreve as vagas abertas, já
  convertidas, em `migrations/arquivos/vagas-wp/vagas.json`; a migração
  `20261003_120000_vagas_do_wordpress` cria as que faltam, **atualiza só vaga
  intocada no admin** desde a carga (a trava é a data de alteração) e
  **despublica** as 4 fechadas da lista — sem apagar. Só age onde a carga do
  WordPress está: banco novo segue com as vagas de teste do seed.
- O endereço das vagas fechadas no WordPress leva a `/carreiras`, e as 6 novas
  ganham a linha 1:1 no `redirects.csv` (273 linhas). O gerador conhece as
  fechadas pela lista curada, porque a página delas saiu do WordPress.
- Na página, o contraste próprio caiu de 10 pontos para zero; sobram o botão do
  cabeçalho e o link "Área Restrita" do rodapé, que são do site inteiro.
- ⚠️ **Repetir a sincronia na semana da virada** (runbook, D-7).
- ⚠️ **Fica com o RH:** a P-17 — sem ela a vaga não recebe currículo, e o
  banco de talentos não tem anexo. E os dados estruturados de vaga
  (`JobPosting`, para a busca de empregos do Google) só valem depois que der
  para se candidatar na própria página.

## D-54 — Os leads vão para o RD Station **Marketing**, por conversão; o CRM sai

*Em 02/10/2026, por resposta da ATRA via Leonardo: "é no Marketing, pois é nele
que estão os forms". Corrige a [D-26](#d-26--os-leads-vão-para-o-rd-station-crm-o-payload-é-registro-de-passagem)
no alvo e mantém tudo o mais dela e da D-29.*

**Contexto.** A D-26 registrou "RD Station CRM — o produto de CRM, não o RD
Station Marketing", e MIG-148 implementou contato + negociação na API do CRM.
O token nunca foi provisionado, e o lead de ponta a ponta que confirmaria o
formato nunca aconteceu. Ao pedir a chave para ligar, o que a ATRA mandou foi
o **código de monitoramento do RD Station Marketing** (o `loader-scripts/
<uuid>-loader.js`) e, depois, a tela "Dados de Integração (API)" com Token
público e privado — e a explicação: os formulários da ATRA vivem no Marketing.
Dois achados no caminho: (1) os tokens público/privado são da **API 1.x**, que
o RD está descontinuando e cujo endpoint novo não aceita — a credencial certa é
a "Chave de API" da App Store do RD (App Publisher → Gerar chave de API), que só
registra conversões e não expira; (2) `RDSTATION_CRM_TOKEN` nunca esteve na
lista de variáveis do `docker-compose.prod.yml` — mesmo provisionado no
`.env.prod`, não chegaria ao contêiner. A D-26 nunca esteve ligada nem poderia.

**Opções.** (a) Trocar o alvo para o Marketing e apagar o adaptador do CRM;
(b) manter os dois adaptadores e escolher por variável; (c) usar os formulários
nativos do RD no site. A (c) foi descartada na hora: joga fora o registro de
passagem no Postgres, o anti-spam e o funcionamento sem JavaScript (MIG-100). A
(b) é código morto com interruptor — "só precisa ser religado" volta sozinho
(ver P-28).

**Decisão: (a).** O que fica igual: grava no Postgres primeiro, sincroniza por
hook de `form-submissions`, falha deixa `syncedAt` vazio e qualquer edição
tenta de novo, RH fica fora, newsletter só confirmada. O que muda:

- **Cada lead é uma conversão** (`POST /platform/conversions`, `lib/rd-marketing.ts`,
  `hooks/sincronizar-rd.ts`). A API devolve só `event_uuid`; o grupo `crm`
  (contato/negociação) vira `rd` (`eventUuid`, `syncedAt`, `error`). O retry não
  precisa de id parcial: conversão é evento, e o RD deduplica o lead por e-mail.
- **Os nomes são do marketing.** O `conversion_identifier` de cada formulário
  mora no global `integrations` (Sistema → Integrações → RD Station Marketing),
  nasce com os sugeridos em 02/10 (`site-contato`, `site-chat`, `site-newsletter`,
  `site-download-material`, `site-solicitacao-consultores`,
  `site-diagnostico-maturidade`) e o admin renomeia sem deploy. Vazio desliga
  aquele formulário. Mesmo arranjo da D-41: liga/desliga no CMS,
  `RDSTATION_MARKETING_API_KEY` no ambiente como segunda tranca — e desta vez
  **na lista do compose de produção**.
- **Campo personalizado é opt-in.** `cf_*` que não existe na conta derruba a
  conversão inteira em 400, então mensagem, contexto do chat e o diagnóstico
  só vão com a chave `customFields` ligada, depois de o marketing criar os
  campos no RD. Os nomes do diagnóstico são **os do questionário do Roger**
  (`cf_quiz_*`), que já os mandava ao RD — se a conta os tem, continuam valendo;
  os dois novos são `cf_site_mensagem` e `cf_site_chat`. A lista está no
  próprio campo do admin.
- **Base legal só onde há opt-in provado.** `legal_bases: consent granted` e
  `available_for_mailing` vão **só** na newsletter confirmada (MIG-103). Os
  outros formulários ainda não têm o aviso de consentimento (P-14), e declarar
  consentimento ao RD sem ele seria mentir a quem vai disparar e-mail.
- **O código de monitoramento entra pelo admin**, como GTM e Lusha (D-40):
  campo `rdStationLoaderId` em Sistema → Rastreamento, só o uuid, e o script
  carrega **só com aceite de marketing**. É rastreamento de pessoa entre páginas
  para nutrição e venda, não medição anônima — por isso a versão do
  consentimento subiu para **3** e o aviso pergunta de novo a quem já tinha
  aceitado marketing. A descrição provisória da categoria passou a citar o RD;
  a redação final segue na P-14. ⚠️ Os leads **não** dependem do script: vão
  pelo servidor. O que ele acrescenta é a atribuição de navegação do lado do RD.

**Consequência.** A nutrição acontece no RD Station Marketing, com as
automações do marketing sobre os identificadores acima. O CRM, se a ATRA o
usa, recebe o lead pela integração nativa entre os dois produtos — não é mais
responsabilidade do site. `lib/crm.ts`, seu teste e o hook saíram do
repositório; a migração `20261002_190000_rd_station_marketing` troca as colunas
(as `crm_*` estavam vazias em todo ambiente). Três chaves independentes seguem
valendo: a chave de API no ambiente, o liga/desliga no CMS e, por formulário, o
identificador. Em aberto, para a próxima task: mandar `client_tracking_id` e
`traffic_source` lidos dos cookies do monitoramento (`rdtrk`, `__trf.src`) na
conversão — exige o script no ar com aceite e as actions repassarem o cookie ao
hook. **Produção segue esperando P-14** para a chave entrar no ambiente; em
homologação pode entrar hoje, e o lead de ponta a ponta que a MIG-148 nunca
teve é o que confirma o formato fino.

## D-55 — As páginas de cada seção viram páginas do CMS (páginas-mestras)

*Decidida em 05/10/2026 por G-ferrari, a partir da maior dor do time de
conteúdo. Especificação: `.ksdd/features/FEATURE-paginas-mestras.md`.*

**Contexto.** A página que abre ao clicar numa seção — Soluções, Segmentos,
Consultores, Insights, Blog, Webinars, Cases, ATRA na mídia, E-books, Carreiras
— era, em 8 dos 10 casos, código: os textos moravam em constantes `TEXTOS` e
`META` das rotas, e o marketing não tinha como mudar uma vírgula sem deploy. As
duas que já eram do CMS (Carreiras e Insights) eram achadas pelo slug, que o
editor podia trocar e derrubar a rota. E a Insights era uma lista de 10 cartões
escritos à mão em 21/08, que ninguém atualizava e já apontava para conteúdo que
não existia mais.

**Decisão.** Escolhas do G-ferrari:

- **A página inteira em blocos.** Cada seção tem a sua página em Páginas,
  marcada pelo campo **Página-mestra de** (só administrador muda). A parte
  automática vira bloco — **Lista da seção**, **Destaques da seção** e
  **Chamada para os webinars** —, e o editor monta o resto com os blocos de
  sempre.
- **A Insights só automática**: os 3 primeiros de cada tipo, na ordem da página
  da seção, com "Ver todos". Saem os cartões à mão, os destaques, a busca e os
  filtros.
- **Consultores**: o topo e o SEO são do CMS; números, perfis, carrinho e
  formulário seguem no código.
- **Não se apaga, despublica.** Página-mestra despublicada responde 404 (é o
  jeito de tirar uma seção do ar); apagar é recusado. O endereço fica travado:
  renomear seção é pedido ao time técnico, como na D-43.
- **Nada muda no visual no primeiro dia**: a migração cria as páginas com os
  textos que estavam no código, literais (D-22).
- **Live Preview** nas Páginas. **Entrega única.**

**Consequências.**

- As 10 rotas viram casca fina (`resolverPaginaMestra`, `PaginaMestra`); a
  página é achada pela seção, não pelo slug, e as consultas que estavam nas
  rotas moram em `lib/conteudo-da-secao.ts`, com o filtro de publicado escrito.
  Quem decide o `h1` e o respiro sob o cabeçalho é o primeiro bloco visível
  (`marcarAbertura`), não a rota: a página pode começar por qualquer bloco.
- A migração `20261005_230000_paginas_mestras_conteudo` cria as 8, publicadas,
  em PT e EN, e marca Carreiras e Insights sem tocar no conteúdo; a trava pula
  seção que já tem página. Em banco novo Carreiras e Insights só existem depois
  do seed, e é o `migracoes-de-dados.ts` que as marca.
- Paridade medida antes/depois nas 10 seções, PT e EN, celular e desktop: igual
  ao pixel, menos o ponto final do título de Consultores, que entrou no trecho
  em destaque (sai azul) — único lugar em que a editora consegue escrevê-lo.
  Metadados (título, descrição, canônica) idênticos nas 42 telas.
- O fechamento de ATRA na mídia, que era a `ChamadaFinal` em código, é um bloco
  da página. ⚠️ No inglês o botão leva a `/contato` (destino de bloco não é
  localizado) — como nas outras páginas de blocos, até a tradução (P-08).
- A Insights perde campos (`items`, `topics`, `formats.count`). Os cartões
  passam a ocupar a coluna inteira (eram 256px numa coluna de 390, herança do
  porte).
- ⚠️ **A exclusão das tabelas desses campos foi adiada** (06/10, antes da
  primeira publicação). O deploy migra antes de trocar a versão, e a volta —
  automática ou manual — devolve o código antigo sem desfazer migração; o
  código antigo lê essas tabelas em toda consulta a `pages`, `solutions`,
  `segments` e `partners`. `20261005_223123_insights_automatica` ficou como
  passo vazio, com a exclusão pronta em `EXCLUSAO_ADIADA`; ela entra numa
  publicação seguinte, depois de esta se provar estável. Conferido: um banco
  migrado com o código novo mantém as 930 tabelas e 6.863 colunas que a
  versão anterior espera. ✅ **15/10:** a exclusão entrou em
  `20261015_120000_insights_apaga_tabelas_antigas` — 28 tabelas e 7 colunas,
  depois de seis publicações (#120 a #125) com o código que não as lê.
- ⚠️ **Campo de texto vazio não fica vazio em inglês**: o Payload preenche
  texto vazio com o português (`afterRead`, `fallbackLocale`). Por isso a
  chamada dos webinars não tem "fim do título": o trecho em destaque fica
  dentro do título, como no herói. Bloco novo que precise de "nada" em um
  idioma e texto no outro tem que ser desenhado assim.
- ⚠️ **Fica com o marketing (D-22):** avisar o time antes da publicação que a
  Insights muda de cara.

## D-56 — As regulações de cada setor do diagnóstico são escolhidas no admin

*Decidida em 07/10/2026 por G-ferrari.*

**Contexto.** No diagnóstico de maturidade, a tela de perfil mostra "Impactos
avaliados" com as regulações do setor escolhido. A lista por setor vinha só do
código — `TAGS_DO_SETOR`, gerado do HTML do Roger (v1.7) —, e o admin do
diagnóstico tinha só os textos e os links. O marketing não conseguia ver nem
mudar a lista.

**O que a lista faz.** Não é só a etiqueta do perfil: a mesma lista decide as
etiquetas "Impacta:" de cada pergunta e quais lacunas entram no resultado e no
e-mail (`tagRelevante`).

**Decisão.** A lista de cada setor é editável em Configuração → Diagnóstico de
maturidade, e a escolha vale para as **três** coisas — tela, pergunta e
resultado. Recusada a alternativa de mudar só a etiqueta do perfil: a tela
passaria a prometer uma regulação que o resultado não mede, ou o contrário.

**Consequências.**

- Grupo `regulations` no global, um campo por setor, com as opções que as
  perguntas **daquele** setor avaliam (`regulacoesAvaliaveis`): a lista do
  Roger e o que alguma pergunta do setor carrega numa resposta. Regulação sem
  pergunta não é opção — incluir uma é pergunta nova, na base do Roger.
- LGPD, ANPD e Marco Legal da IA seguem sempre na frente, em todos os setores, e
  "Reforma Tributária" segue entrando sozinha onde há pergunta sobre ela: são
  universais na conta, e tirar a etiqueta sem tirar a lacuna seria a mesma
  mentira ao contrário.
- O motor ganhou um parâmetro (`regulacoes`), com a lista do Roger como padrão
  — é com o padrão que `motor.test.ts` compara com o HTML original. O servidor
  lê a lista do admin antes de calcular, e as lacunas **gravadas** no lead são
  as dela.
- A migração `20261007_210000_regulacoes_do_diagnostico` grava a lista do Roger
  nos setores vazios, para a editora ver na tela o que está valendo. Setor
  esvaziado no admin volta à lista do Roger.
- ⚠️ A partir daqui o admin manda. Versão nova da base do Roger que mude a
  lista de um setor não chega sozinha ao site; e regulação nova na base muda as
  opções dos campos, o que pede migração (`migrate:create`).
- ⚠️ **Achado, fica com o Roger:** em Mercado Financeiro a lista traz **PLD/FT**,
  mas nenhuma pergunta do setor carrega essa regulação — ela aparece como
  avaliada e nunca soma lacuna. É assim no HTML v1.7; não foi mexido (D-22).

## D-57 — "Impactos avaliados" mostra o órgão, não a norma

*Decidida em 08/10/2026 pelo Roger (oito áudios, um por setor), via G-ferrari.*

**Contexto.** A linha "Impactos avaliados" listava norma por norma: um banco via
dez etiquetas, entre elas "Resolução Conjunta CMN/BCB 18/2025", "Resolução CMN
5.274/2025" e "BCBS 239". O Roger ditou, setor por setor, o que a linha deve
mostrar, e fechou: "o ideal seria não estar com tanto detalhe" — "CVM" em vez do
nome da resolução, "ECA Digital" em vez de "ECA Digital (Lei 15.211/2025)".

**Decisão.** Na linha, normas do mesmo órgão viram **uma** etiqueta, com o nome
do órgão. O que ele ditou:

| Setor | Impactos avaliados |
|---|---|
| Mercado Financeiro | BACEN (Banco Central) · Open Finance · IFRS 9 · PLD/FT · LGPD/ANPD · Marco Legal da IA |
| Mercado de Capitais | CVM · ANBIMA · PLD/FT · LGPD/ANPD · Marco Legal da IA |
| Seguros e Previdência | SUSEP · Open Insurance · IFRS 17 · LGPD/ANPD · Marco Legal da IA |
| Saúde | Anvisa · ANS · CFM · RNDS · LGPD/ANPD · Marco Legal da IA · Reforma Tributária |
| Telecomunicações | Anatel · ECA Digital · Marco Civil da Internet · LGPD/ANPD · Marco Legal da IA · Reforma Tributária |
| Educação | MEC · INEP · FIES / ProUni · ECA Digital · LGPD/ANPD · Marco Legal da IA · Reforma Tributária |
| Varejo, Indústria e Serviços | CVM · LGPD/ANPD · Marco Legal da IA · Reforma Tributária |
| Outros | o mesmo de Varejo |

**O que muda e o que não muda.**

- Muda **só a linha de resumo**: a tela de perfil e a mesma linha do e-mail do
  resultado (`impactosNoPerfil`, em `lib/diagnostico-maturidade/perfil.ts`).
- **Não muda** a conta, nem as etiquetas "Impacta:" de cada pergunta, nem as
  lacunas do resultado e do lead: seguem norma por norma. É ali que o visitante
  descobre **qual** resolução está em aberto, e é o que o comercial lê — a
  página da RC18 leva ao diagnóstico justamente por causa dela. Recusado tirar
  as normas da lista do setor (o que o admin da D-56 faria): as lacunas delas
  sumiriam do resultado, e ele não pediu isso.
- A ordem é a que ele ditou: o que é do setor, depois o que vale para todos, e a
  Reforma Tributária por último. Na Saúde, ANS antes do CFM — a lista padrão do
  site (`REGULACOES_PADRAO`) tem as regulações do HTML nessa ordem, e a ordem
  não entra na conta.
- O HTML do Roger **não foi editado**: a regra fica por cima dele, e
  `impactosDoSetor` segue comparado com o original.
- A D-56 continua valendo: a lista do admin decide o que o setor avalia, e a
  linha agrupa o que estiver nela.

**Lido dos áudios, a confirmar com ele.**

- **"LGPD barra ANPD"** virou uma etiqueta só, "LGPD/ANPD". Ele falou assim nos
  oito, do mesmo jeito que fala "PLD barra FT", que é uma etiqueta.
- **Educação**: ele não citou "Marco Legal da IA". Ficou — é universal na conta
  e a Educação é o setor com mais perguntas sobre IA. Se foi de propósito, é uma
  linha em `perfil.ts`.
- **PLD/FT em Mercado Financeiro** ficou, como ele ditou. O achado da D-56
  continua: nenhuma pergunta do setor mede PLD/FT.

## D-60 — A ATRA AI recomenda o que está publicado, e não escreve endereço

*Decidida em 09/10/2026 por G-ferrari. (D-58 e D-59 estão em PRs abertos, do CI.)*

**Contexto.** O assistente de `/chat` só conhecia o texto fixo do admin —
ainda o do protótipo, com a oferta antiga. Sem ler o site, ele **inventava** o
nome e a descrição do que recomendava (`[UI_SERVICE:Arquitetura Lakehouse:…]`),
o cartão "Conhecer solução →" era um `div` sem link, e endereço escrito no texto
era o que o modelo imaginasse. O pedido: a IA conhecer o que está no site,
inclusive o que mudou há pouco, e sugerir com o link certo.

**Decisão.**

- A cada conversa o servidor monta o **catálogo** do que está publicado
  (`lib/catalogo-da-ia.ts`) e o entrega ao modelo depois do texto do admin
  (`lib/instrucao-da-ia.ts`): soluções, segmentos, cases, webinars, e-books,
  artigos do blog e as páginas de contato, sobre, consultores, diagnóstico e os
  índices das seções. Título e resumo; dos artigos, só o título.
- O modelo **não recebe nem escreve endereço**. Cita o item pelo código
  (`[UI_CONTEUDO:S12]`), e o servidor confere a resposta contra o catálogo
  (`lib/referencias-da-ia.ts`): cartão só de item que existe, link só para
  endereço do catálogo, imagem nunca. O resto vira texto simples.
- O time de conteúdo escolhe **no admin** quais tipos a IA recomenda
  (Configuração → ATRA AI → "O que a IA pode recomendar"). Vazio é nada ligado.
- As regras de recomendação e o formato da etiqueta saíram do campo editável e
  moram no código: etiqueta fora do formato era descartada em silêncio, e o
  manual vivia num texto que o marketing edita.
- Atualização: cache em memória de 60 s, zerado a cada publicação pelo gancho
  que já revalida o site (`hooks/revalidar.ts`).

**Por que lista inteira, e não busca.** São ~50 itens com resumo e ~220 títulos
de artigo: cerca de 6,5 mil tokens por mensagem, que cabem na instrução. Banco
vetorial e busca semântica custariam um serviço a mais para decidir entre
poucas centenas de linhas. O teto é `MAX_ARTIGOS` (400): passando disso, a
saída é busca por assunto.

**Recusado.** Deixar o modelo escrever o endereço com a lista de URLs na mão:
ele erra uma letra do slug e o link quebra de novo, sem ninguém ver. Citar por
código faz o erro virar "cartão que não aparece", e não "link que dá 404".

**O preço.**

- **Custo:** a lista vai junto a cada mensagem, e o custo de entrada sobe cerca
  de seis vezes (de ~1 mil para ~7,5 mil tokens). O teto diário de conversas do
  admin continua limitando o gasto; desligar "artigos do blog" corta metade.
- **Alucinação:** links, títulos e resumos dos cartões não têm como ser
  inventados. O **texto livre** ainda pode exagerar um detalhe, porque o modelo
  só conhece o resumo de cada item; a instrução manda não afirmar o que não
  está na lista e encaminhar à página ou a um especialista. Reduz, não elimina.
- Em inglês só entra o que tem **slug em inglês**; o resto não é recomendado lá.
- O catálogo não filtra página magra (segmento sem blocos, artigo sem corpo):
  conferir custaria carregar os blocos e o corpo de todos os artigos.

**O texto do admin.** A migração `20261010_000000_atra_ai_recomenda_conteudo`
troca o item do cartão de serviço **só** se o campo ainda for o texto do
protótipo, sem edição. O "Sobre a ATRA", com os três pilares antigos, fica:
atualizar a oferta descrita ali é conteúdo (D-22). Se o texto contradisser a
lista, as regras dizem que vale a lista.

**Fica para depois.** O texto completo das páginas (respostas mais detalhadas),
ATRA na mídia e vagas, e o teste com o modelo de verdade em desenvolvimento —
não há `GEMINI_API_KEY` no ambiente local.

**Ajuste de 10/10, depois do primeiro teste com o modelo de verdade.** Cinco
perguntas em homologação: os doze cartões eram de itens publicados, todos os
endereços abriram, e a página de preços que não existe não foi inventada. Mas o
texto livre enfeitou — disse que a ATRA "não trabalha com tabela de preços
fixa" e deu a um case qualidades que o resumo não tem. Duas decisões do
G-ferrari:

- **O assistente não define preço nem condição de contratação.** Não informa
  valor, faixa, modelo de cobrança, desconto, prazo ou condição, e também não
  descreve como a ATRA cobra; diz que isso é com o time comercial e oferece o
  contato. É regra de negócio, e por isso mora no código
  (`lib/instrucao-da-ia.ts`, "limites da conversa"), valendo com ou sem
  catálogo — no texto do admin, sumiria numa edição.
- **Temperatura de 0,7 para 0,3.** Respostas mais contidas e mais repetitivas.

⚠️ As duas coisas reduzem o risco; nenhuma o elimina. O que o servidor
**garante** continua sendo só o que ele confere: cartões e links.

**Ajuste de 12/10.** No teste dos limites — três perguntas de preço e contrato,
nenhum valor, prazo ou desconto na resposta —, a IA escreveu "para que um
especialista entre em contato, confirme aqui comigo". Confirmar ali não dispara
nada: o cartão de contato abre o WhatsApp, e quem chama é o visitante. Quarto
limite: ela não agenda, não registra pedido, não diz que alguém vai entrar em
contato, e explica que a conversa é iniciada pela própria pessoa. A frase
"cada projeto é avaliado conforme o cenário", que também apareceu, fica: é o
comportamento certo, por decisão do G-ferrari.

## D-61 — O currículo vence em 6 meses, e a candidatura só liga com o aviso escrito

*Decidida em 14/10/2026 pela ATRA (o prazo), via G-ferrari; a forma, em 15/10.*

**Contexto.** A candidatura com currículo (MIG-102) está pronta e desligada
desde agosto, esperando a P-17: por quanto tempo o currículo fica guardado e
quem no RH tem acesso. Em 14/10 a ATRA respondeu a primeira metade: **até 6
meses**. Nada no sistema apagava currículo, e o formulário não dizia nada ao
candidato sobre o que acontece com o arquivo.

**Decisão.**

- **O prazo é regra do sistema.** Uma varredura apaga, a cada 12 horas, as
  candidaturas (`form-submissions` de tipo `job-application`: nome, e-mail,
  telefone, mensagem, vaga) e os currículos (`private-files` de tipo `cv`, com
  o PDF do bucket privado) com mais de 6 meses — `lib/retencao-de-candidaturas.ts`.
  O currículo é apagado pelo tipo e pela data, não pelo vínculo: o arquivo é
  gravado antes da candidatura, e o que ficou órfão de uma gravação que falhou
  também é dado pessoal. O material rico não entra.
- **Quem dispara é o próprio servidor**, um temporizador ligado por
  `instrumentation.ts` (`lib/agendar-retencao.ts`), 2 minutos depois de subir e a
  cada 12 horas. Recusados: a fila de jobs do Payload (tabela e migração para uma
  tarefa só) e um cron na VPS (fora do deploy, ninguém veria parar). Falha vai
  para o Sentry; o log guarda só a contagem, nunca quem foi apagado.
- **O prazo mora no código**, não no admin: é o que o aviso promete, e mudar um
  sem o outro quebra a promessa.
- **O aviso de privacidade é do RH e do jurídico** (D-22), em Contato →
  Candidaturas, e nasce vazio. **Sem ele o formulário não aparece**, mesmo com
  `ENABLE_JOB_APPLICATIONS=1` — a mesma trava do convite do chat (D-29). Ele fica
  logo acima do botão de enviar, ligado ao botão por `aria-describedby`.

**O que a limpeza não alcança.** O e-mail de aviso que o RH recebe a cada
candidatura (nome, e-mail e vaga, sem o PDF) e os backups diários do banco, que
guardam o que existia no dia. O aviso de privacidade deve dizer isso, ou o RH
apagar os e-mails no mesmo prazo.

**O que ainda falta para ligar.** A outra metade da P-17 (quem no RH acessa), o
texto do aviso no admin e `ENABLE_JOB_APPLICATIONS=1` no servidor de produção.

## D-62 — O Trabalhe Conosco vai ao RD, sem currículo e só com o aviso ao candidato registrado

> ⚠️ **Revista pela [D-67](#d-67--o-trabalhe-conosco-sai-do-rd-station) em 22/10/2026:** o Trabalhe Conosco saiu do RD. O que segue vale como registro da semana em que foi.

*Decidida em 15/10/2026 por G-ferrari, a pedido da ATRA (Taci, reunião de 14/10). Revê em parte a D-29. (D-58, D-59 e D-61 estão em PRs abertos.)*

**Contexto.** A D-29 deixou dado de candidato fora do RD Station: currículo
dentro de base de marketing seria desvio de finalidade (LGPD). O site atual
(WordPress) manda o formulário Trabalhe Conosco ao RD, pelo plugin oficial, e
é o RD que agradece a pessoa por e-mail. Para desligar o WordPress sem perder
esse agradecimento, a ATRA pediu o mesmo no site novo (feature
`rd-station-formularios`).

**Decisão.**

- O **banco de talentos** (`talent-pool`, o Trabalhe Conosco de `/carreiras`)
  passa a ir ao RD como conversão, com identificador e tags próprios
  (Sistema → Integrações).
- Vão **só dados de contato e de perfil**: nome, e-mail, telefone, LinkedIn
  (campo padrão do RD) e, com os campos personalizados ligados, área
  (`cf_area_de_atuacao`) e senioridade (`cf_nivel`). O perfil passou a ter
  campos próprios em `form-submissions` (grupo `talent`).
- **Nunca o currículo**, que o banco de talentos nem coleta, e **nunca a
  mensagem em texto livre**.
- **Só com o aviso ao candidato registrado no cadastro** (decidido por
  G-ferrari em 15/10, depois da revisão de LGPD). O RH e o jurídico escrevem o
  aviso em Sistema → Integrações → "Aviso ao candidato (Trabalhe Conosco)". O
  formulário o mostra antes do botão, e a action grava, no servidor, uma cópia
  do aviso que estava valendo (`talent.privacyNotice`). Só cadastro com essa
  cópia vai ao RD. Assim, ninguém vai sem ter sido avisado: nem quem se
  cadastrou antes do aviso existir (o retry por edição mandaria quando o RH o
  marcasse como lido), nem quem se cadastrar enquanto ele estiver vazio. Um
  corte por data foi a primeira versão e saiu: quem se cadastrasse depois dele
  também não teria sido avisado.
- **Só opções da lista.** Área e senioridade são conferidas no servidor e
  gravadas em português (`lib/banco-de-talentos.ts`). O LinkedIn só é aceito
  como endereço. Um POST forjado não põe texto livre no RD, no perfil de
  ninguém.
- **A candidatura com currículo** (`job-application`, P-17) **continua fora**
  — a D-29 vale para ela.
- O envio ao ATRAIR (D-41) não muda.

**Achado junto.** A prova desta decisão, com `fetch` falso, mostrou um defeito
da D-54 que nunca tinha aparecido, porque a chave do RD nunca esteve no
servidor. O gancho gravava o resultado do envio (`rd.syncedAt`) fora da
transação do `create` e morria em "NotFound". Sem `syncedAt`, cada edição no
admin reenviaria o lead ao RD. Agora a gravação vai direto ao adaptador
(`db.updateOne`), com o `req`, na mesma transação. Um `payload.update` com o
`req` também resolveria o NotFound, mas, se falhasse, desfaria a transação do
próprio lead (`hooks/sincronizar-rd.ts`).

**O que ainda falta.**

- **O texto do aviso ao candidato** (RH e jurídico). Sem ele o Trabalhe
  Conosco não vai ao RD, e o resto do formulário funciona como antes.
- Os nomes dos campos personalizados de candidato e o identificador que o RD
  já usa vêm da lista que a Taci vai passar (task 047). As opções de área e
  nível do site novo não são as do WordPress (31 cargos; nível com
  "Especialista"). Se esses campos forem listas fechadas no RD, as opções
  precisam casar — escolher é do marketing e do RH (D-22).
- A base legal desses leads segue a regra da P-14: hoje só a newsletter
  confirmada declara consentimento.

## D-63 — Cada e-book chega ao RD com o próprio identificador, e o formulário fica depois do texto

*Decidida em 15/10/2026 por G-ferrari, a pedido da ATRA (Taci, reunião de 14/10). Task 046 da feature `rd-station-formularios`.*

**Contexto.** Todo download de material chegava ao RD Station com o mesmo
identificador de conversão ("Download de material", em Sistema →
Integrações). O RD não sabia qual e-book foi baixado, e o marketing não
conseguia montar uma automação (o e-mail com aquele material) nem uma
segmentação por e-book. E o formulário ficava no topo da página, antes de a
pessoa ler sobre o material.

**Decisão.**

- **Um identificador por e-book.** Cada material ganha o campo
  "Identificador no RD" (`resources.rdConversionIdentifier`, só em e-book), com
  as regras dos outros identificadores (aceita espaço e acento). Vazio, vale
  `ebook-<slug>`, com o endereço em português.
- **O identificador "Download de material" vira o liga/desliga.** Vazio,
  nenhum download vai ao RD, como em todo formulário. Ele só vira o nome da
  conversão se o e-book não puder ser lido no envio. As tags dele valem para
  todos os e-books.
- **O gancho lê o e-book a cada envio**, só o slug e o identificador, da versão
  publicada. Lê sem o `req` do lead: o `findByID` do Payload desfaz a
  transação do `req` quando falha, e um e-book apagado desfaria a gravação do
  lead (a mesma armadilha da D-62, por outra porta).
- **O formulário fica depois do texto**, antes de "Entre em contato". O botão
  do topo continua e leva até ele (`#baixar`). Sem PDF, nada muda.

**Consequências.**

- O padrão `ebook-<slug>` muda se o endereço do e-book mudar, e a automação do
  RD para de disparar sem erro nenhum. O guia do editor manda preencher o campo
  antes de montar a automação.
- O identificador vale depois de publicar o e-book: "Salvar rascunho" não muda
  o que vai ao RD.

**O que ainda falta.** Os identificadores que o RD já usa para os e-books vêm
da lista da Taci (task 047), e os PDFs reais, da P-07.

## D-64 — A newsletter vale no envio, sem o e-mail de confirmação

*Decidida em 16/10/2026 por G-ferrari. Revê a dupla confirmação de MIG-103.*

**Contexto.** Desde agosto a inscrição na newsletter só contava depois do
clique no link de um e-mail que o próprio site manda (MIG-103). Na prova de
16/10, o download do e-book chegou ao RD e a newsletter não: a chave do Resend,
que manda esse e-mail, ainda não está no servidor, e a inscrição ficou parada
esperando uma confirmação que não chegaria. O marketing segmenta a newsletter
no RD pela tag `newsletter`, e a confirmação não era pedido da ATRA.

**Decisão.**

- A inscrição vale no envio: a action grava `confirmedAt` na hora, e o gancho
  leva a inscrição ao RD já na gravação, com a tag `newsletter`.
- O site não manda e-mail nenhum na inscrição: nem a confirmação ao visitante
  nem aviso ao time. O que o RD mandar depois é automação do marketing.
- A base legal declarada ao RD continua a de consentimento: a pessoa pede a
  inscrição ao digitar o e-mail e clicar em "Inscrever-se".
- A inscrição antiga que nunca confirmou fica como está, sem a data e fora do
  RD: ela pediu uma confirmação que não deu.
- A rota e a página de confirmação ficam para os links que já tenham saído.

**Consequências.**

- Sem a prova do clique, qualquer um pode inscrever o e-mail de outra pessoa.
  O anti-spam do formulário continua, e o primeiro e-mail do RD deve trazer o
  link para sair.
- A base legal deve ser revista pelo jurídico junto com o texto de
  consentimento do formulário, que espera a política de privacidade (P-14).

## D-65 — A letra do site sobe de tamanho, e o peso dos títulos é escolhido no admin

*Decidida em 20/10/2026 por G-ferrari, a pedido da ATRA. Revê a "Regra do Título Leve" do DESIGN.md e relaxa D-15 no que restava do porte tipográfico, como a D-31 permite.*

**Contexto.** O pedido de 20/10 foi que a letra do site inteiro estava pequena
e difícil de ler. O levantamento nos componentes confirmou: o tamanho mais
usado era 12 px, havia 124 lugares com 9 a 11 px, e 148 textos usavam o peso
fino, quase sempre em cinza. E o `globals.css` punha peso 300 em todo título
fora das camadas do Tailwind, o que anulava qualquer classe de peso escrita no
título: 104 títulos saíam finos com `font-bold` no código, inclusive os
pequenos (nome de autor, título de item do menu). No mesmo dia veio o pedido
de poder escolher no admin o peso dos títulos, entre Negrito, Normal e Fino.

**Decisão.**

- Escala de letras do site: texto corrido em 16 px (descrição de seção,
  abertura de página, depoimento, corpo de bloco de texto), apoio em 14 px
  (resumo de cartão, descrição do menu, aviso, erro de formulário), e nada
  abaixo de 12 px, que fica para rótulo, etiqueta e metadado. Campo de
  formulário tem 16 px no celular, onde o iOS amplia a página ao focar campo
  menor.
- O peso fino sai do texto: fica só em título e em número de exibição.
- O peso dos títulos é um controle só, para o site inteiro: **Peso dos
  títulos**, em Configuração → Aparência do site (global `appearance`), com
  Negrito (600), Normal (400) e Fino (300). Vale do título de cartão para
  cima. O padrão é Fino, o desenho que estava no ar.
- Título pequeno (até 16 px: nome de autor, item de menu, rótulo em caixa-alta)
  tem peso próprio no código e não segue o controle. É a correção da regra
  global: ela foi para `@layer base`, e a classe escrita no título volta a
  valer.
- O tamanho não vai para o admin: fica no código, pela escala acima.

**Consequências.**

- Mudam todas as páginas. A paridade com o protótipo já estava fora do CI
  (D-39), e o protótipo não volta a bater em rota nenhuma.
- Cartões e seções ficam mais altos com a letra maior; o resumo de cartão
  segue cortado pelo `line-clamp` onde já era.
- Título grande **não** leva classe de peso no código: uma classe venceria o
  admin. Título novo segue a mesma regra.

## D-66 — Formulários montados no admin, ligados ao RD

*Decidida em 20/10/2026 por G-ferrari (tarefa #212 do checklist, feature
criador-de-formularios, tasks 048 a 054). A D-65 está no PR #155.*

**Contexto.** Cada formulário novo do marketing (inscrição em evento, pesquisa,
pedido de material) precisava de desenvolvedor: os formulários do site são
escritos em código, cada um com o seu identificador em Sistema → Integrações. O
RD Station Marketing não tem API para criar formulário, landing page nem
automação; o que ele recebe do site é a conversão.

**Decisão.**

- **Conteúdo → Formulários** monta o formulário: nome, campos, botão, aviso,
  o que acontece depois do envio e quem recebe o aviso do site. Numa aba
  própria ficam o identificador de conversão (sugerido a partir do nome) e as
  tags; o campo do RD (`cf_…`) se escolhe em cada pergunta. A seção **Formulário** o põe em Páginas,
  Soluções, Segmentos e Parceiros, sozinho e centralizado ou com o texto ao lado.
- **Campos da v1:** nome, e-mail, telefone, empresa, cargo, texto curto, texto
  longo, lista de opções e caixa de marcar. O e-mail vem sempre e é
  obrigatório. Sem tipo para documento, dado de saúde ou anexo.
- **Depois do envio:** uma mensagem no lugar do formulário, ou outra página do
  site (endereço digitado, só interno).
- **Aviso igual aos formulários de hoje:** o RD aceitou, quem avisa o time é a
  automação dele; não aceitou, o site manda o e-mail aos endereços do
  formulário (vazio, o destino geral do contato). A nova tentativa por edição
  no admin continua valendo.
- **Consentimento:** uma caixa de marcar pode ser o consentimento de
  comunicação, nunca obrigatória. Marcada pelo visitante, a conversão leva a
  base legal (`legal_bases`, `available_for_mailing`), como a newsletter.
  O formulário de origem, as respostas e o consentimento gravados no envio não
  se editam depois: são a prova do que a pessoa autorizou.
- **Só o publicado vale:** formulário em rascunho, despublicado ou apagado não
  aparece no site e recusa envio; o preview mostra o rascunho com um aviso.
- **Sistema → Integrações** lista os formulários do admin com o que vai ao RD,
  e Envios de formulário filtra por formulário.
- Os formulários escritos em código seguem como estão; passar algum deles para
  o criador é decisão à parte.

**Consequências.**

- O e-mail de agradecimento e o aviso ao time continuam sendo fluxos que o
  marketing monta no RD, disparados pelo identificador de cada formulário.
- Campo personalizado (`cf_…`) é escrito pelo marketing: o admin confere o
  formato, não se o campo existe no RD. Ele só vai com **Enviar campos
  personalizados** ligado em Sistema → Integrações, e um nome que não existe na
  conta faz o RD recusar o lead inteiro, com o erro no envio.
- Identificador repetido entre formulários é permitido (dois formulários podem
  ser a mesma conversão), mas mistura os leads no RD; a lista de Integrações
  mostra a repetição.

## D-67 — O Trabalhe Conosco sai do RD Station

*Decidida em 22/10/2026 por G-ferrari (tarefa #207 do checklist). Revê a D-62.*

**Contexto.** A D-62 mandou o banco de talentos (o Trabalhe Conosco de
`/carreiras`) ao RD como conversão, para o RD agradecer o candidato por e-mail
como faz no site atual. Cada inscrição vira um lead no RD, e o plano da ATRA é
cobrado por lead: candidato não é cliente, e o lead é gasto à toa. No site
novo o envio nunca chegou a acontecer — o aviso ao candidato, condição da
D-62, estava vazio na homologação.

**Decisão.**

- O **banco de talentos não vai ao RD**, com aviso ou sem. O cadastro fica em
  Envios de formulário e vai ao ATRAIR quando essa integração está ligada
  (D-41, sem mudança); quem avisa o RH é o site.
- O **aviso de privacidade** do banco de talentos muda de Sistema →
  Integrações para **Sistema → Contato → Candidaturas**, ao lado do aviso da
  candidatura com currículo. É opcional: vazio, o formulário aparece sem aviso,
  como já estava. O texto antigo **não foi copiado** — o que se pedia ali dizia
  que o cadastro ia ao RD.
- Cada cadastro continua guardando a cópia do aviso que a pessoa viu
  (`talent.privacyNotice`). O perfil em campos próprios (LinkedIn, área,
  senioridade) também fica: nasceu para o RD e serve de filtro no admin.
- **Sem e-mail de agradecimento** ao candidato: ele vê a mensagem de
  confirmação na tela, como antes da D-62. Um e-mail do próprio site, se a
  ATRA quiser, é tarefa à parte e depende da chave do Resend.
- Saem do envio ao RD: o kind `talent-pool`, o identificador e as tags do
  Trabalhe Conosco em Integrações, e os campos personalizados de candidato
  (`cf_area_de_atuacao`, `cf_nivel`). O identificador do formulário volta a
  não existir (`formularioDoRd('talent-pool')` é `null`) — uma segunda trava,
  se o kind voltasse à lista por engano.

**Consequências.**

- As duas colunas do Trabalhe Conosco no global `integrations` ficam no banco
  nesta publicação, sem uso: o código que estava no ar ainda as lia, e um
  deploy reprovado voltaria para ele. A exclusão está escrita
  (`EXCLUSAO_ADIADA` em `20261022_181457_trabalhe_conosco_fora_do_rd`, com as
  tags gravadas) e entra numa publicação seguinte: a
  `20261022_234755_drop_talent_pool_rd_columns`, escrita em 22/10 depois de
  a D-67 estar no ar na homologação.
- O formulário do WordPress continua mandando ao RD, e gastando leads, até a
  virada. Desligar lá é mexer no site no ar, com o marketing.
- Voltar a mandar o Trabalhe Conosco ao RD é decisão da ATRA, não ajuste: pede
  uma decisão nova, que reveja esta.

## D-68 — O alerta de queda vai para o Google Cloud Monitoring

*Decidida em 23/10/2026 por G-ferrari (tarefa #188 do checklist). Revê a parte
de uptime da D-46.*

**Contexto.** A D-46 pôs a checagem de uptime num workflow do GitHub agendado a
cada 5 minutos, como interino. O GitHub não cumpre esse agendamento: o
`uptime.yml` rodou 18 vezes em cinco dias, com 3 a 8 horas entre uma e outra,
e uma queda podia ficar horas sem aviso. E, se rodasse como configurado,
gastaria mais de 8.000 minutos de Actions por mês — de graça só enquanto o
repositório for público. A homologação já roda numa VM do Google
(`atra-hmg.duckdns.org`), cuja conta tem um serviço de uptime de verdade.

**Decisão.**

- A checagem vai para o **Google Cloud Monitoring**, no projeto da VM:
  `GET /api/health` em HTTPS a cada **1 minuto**, de **3 regiões** (América do
  Sul, Virgínia e Europa), com **10 s** de limite, exigindo `"status":"ok"` no
  corpo e certificado válido.
- **Um alvo só**, a rota de saúde. É a mesma do healthcheck do container e do
  `deploy.sh`: ela consulta o banco, então prova DNS, certificado, Caddy, Next e
  Postgres de uma vez. A home e `/cases-de-sucesso`, alvos da spec, ficam de
  fora: as duas são pré-renderizadas (`x-nextjs-cache: HIT`) e respondem 200 do
  cache com o Postgres caído. A falha de banco que a spec queria pegar com a
  segunda é justamente o que a rota de saúde pega.
- **Alerta de queda: 2 das 3 regiões falhando por 3 minutos seguidos.** Uma
  região sozinha é quase sempre a rede entre o Google e a VM, não o site. Três
  minutos são três checagens: a troca de containers de um deploy, que dura
  segundos, passa sem alarme, e uma queda real chega por e-mail em cerca de 5
  minutos. O e-mail sai também quando o site volta.
- **Alerta de certificado** com menos de 20 dias, o mesmo limite do workflow. O
  Caddy renova com 30; abaixo de 20 é renovação travada.
- **Canal: e-mail**, um por endereço, escolhido na hora de rodar.
- Quem cria é G-ferrari ou Leonardo, na conta Google deles, com
  `infra/monitoramento/criar-checagem-google.sh`. Projeto, e-mail e URL entram
  por parâmetro: o repositório é público e não guarda nenhum dos três. Rodar de
  novo acerta o que existe em vez de duplicar, e a produção é a mesma linha com
  outra URL. Runbook em
  [`monitoramento-de-uptime.md`](../05-operacao/monitoramento-de-uptime.md).

**Consequências.**

- O `uptime.yml` **fica agendado** até a checagem existir e o alerta de teste
  chegar por e-mail: tirar antes deixaria o site sem vigilância nenhuma. Depois
  disso o `schedule` sai num PR próprio, e o workflow fica só com o disparo
  manual, para conferir os três alvos à mão.
- A partir daí uma queda deixa de abrir issue com a etiqueta `uptime`; o
  registro passa a ser o histórico de incidentes do Monitoring.
- Custo: cada endereço gasta ~130 mil execuções por mês (3 regiões × 1 por
  minuto), dentro do 1 milhão gratuito por projeto, mesmo com homologação e
  produção juntas. As políticas de alerta passam a ser cobradas em setembro de
  2027, US$ 0,35 por condição por mês — duas por endereço.
- Quando a Let's Encrypt encurtar a validade dos certificados, o Caddy passa a
  renovar mais perto do fim e o limite de 20 dias vira alarme falso:
  `DIAS_DO_CERTIFICADO` baixa junto.
- Como o rótulo da checagem vem do host, trocar de domínio na virada é criar
  outra checagem (`--url` novo) e remover a antiga (`--remover`), não editar.

## D-69 — No inglês, o que não tem versão inglesa não aparece

*Decidida em 23/10/2026 por G-ferrari (tarefa #52 do checklist).*

**Contexto.** Em 07/10 o menu inglês de Soluções mostrava Master Data
Management e Privacidade & LGPD, criadas no admin só em português, e o link
dava 404. A causa é o fallback de idioma: a consulta em inglês devolve o slug
português no lugar do inglês que falta, a listagem monta `/en/<seção>/<slug-pt>`,
e a rota, que busca o slug na coluna do inglês, não acha nada. Conferido na
homologação em 23/10, o mesmo valia para o segmento Seguros, o parceiro AWS (no
menu e na faixa de logos da home), dois artigos do blog e dois webinars — e para
o sitemap, que montava a URL inglesa com o slug português: as três URLs
inglesas que ele anunciava davam 404.

**Decisão.**

- Um documento **existe no inglês** quando tem slug gravado no inglês, lido
  sem fallback. No inglês, toda listagem cujo cartão leva à página do item só
  mostra o que existe no inglês: o mega-menu (soluções, segmentos, parceiros e
  os cases do painel de conversão), os índices de Soluções, Segmentos, Cases,
  Blog, Webinars e E-books, os carrosséis de destaque dessas seções, as faixas
  da Insights, a lista de vagas do CMS e a faixa e a vitrine de parceiros. O
  português não muda.
- O corte vai na própria consulta (`ondeExisteNoIdioma`, em
  `web/src/lib/existe-no-idioma.ts`): condição sobre campo localizado bate na
  coluna do idioma pedido, sem fallback. A leitura continua com o fallback, que
  dá o texto em português ao campo ainda não traduzido de um documento que já
  existe no inglês (P-08). É a regra que o catálogo da ATRA AI já seguia
  (D-60).
- **Não** é o `temIngles` do sitemap. Ele pergunta se o inglês é texto
  diferente do português, e as 18 soluções da D-52 têm o inglês copiado de
  propósito: por ele, sumiriam todas do menu inglês. O inglês copiado continua
  aparecendo.
- O sitemap passa a exigir as duas coisas — tradução (`temIngles`) e slug no
  inglês — e monta a URL inglesa com o slug inglês.
- Quando a Taci salvar o item no inglês, no admin, o slug inglês nasce do
  título e o item aparece sozinho.

**Consequências.**

- **Customer 360 e dois segmentos ficam no inglês com o nome e o endereço
  antigos, e o conserto é no admin.** A Customer 360 é o documento "Master Data
  & Customer 360" da D-52, renomeado em 06/10 só no português: o inglês ficou
  com o título e o slug antigos (`master-data-e-customer-360`), e é ali que ela
  abre no inglês. O mesmo com Agroindústria (no inglês, ainda "Indústria", em
  `industria`) e Bancos e Serviços Financeiros (no inglês,
  `bancos-seguradoras-servicos-financeiros`). Como existem no inglês, esta
  decisão não os esconde: quem acerta é o marketing, atualizando o inglês de
  cada um (D-22).
- Fica fora da regra o que não abre página do item no site: ATRA na mídia (a
  matéria abre no veículo) e as vagas do ATRAIR.
- Links escritos no admin (carrosséis da home, botões) não passam por consulta
  a collection e não são cortados. Na homologação de 23/10 nenhum deles dava
  404 no inglês, mas vários levam o visitante inglês à página em português.
- O `hreflang` das páginas de item ainda declara a versão inglesa com o slug
  do português, exista ela ou não. Fica para outra tarefa: pede o slug do
  outro idioma em cada rota de item. *Feita em 23/10 (task #209):* cada idioma
  sai com o seu slug, e só com a regra do sitemap — o item sem tradução não
  declara par nenhum, nos dois idiomas (`versoesDoItem`, em
  `web/src/lib/versoes-do-item.ts`).

## D-70 — Os artigos do blog se traduzem no admin, pelo Gemini, como rascunho

*Decidida em 23/10/2026 por G-ferrari (tarefa #66 do checklist), depois do teste de 21 a 23/10.*

**Contexto.** O site tem português e inglês, mas o inglês dos 213 artigos é
cópia do português. A Taci contou que o WordPress tinha uma ferramenta de
tradução. O plugin `@focus-reactive/payload-plugin-translator` (gratuito,
compatível com o Payload 3 do site) põe um botão de tradução no admin e grava
o resultado como rascunho no idioma de destino.

**Decisão.**

- O **Blog** (`posts`) ganha o botão de tradução. A tradução é **pedida** por
  quem edita, um artigo ou vários, e não automática ao publicar.
- Quem traduz é o **Gemini**, o mesmo modelo da ATRA AI (`gemini-3.6-flash`),
  pela `GEMINI_API_KEY` que o servidor já tem. O plugin fala o formato da
  OpenAI; o Gemini atende nesse formato num endereço próprio. Não entra outro
  fornecedor de IA.
- O resultado é **rascunho**: o que está no ar só muda quando alguém revisa e
  publica.
- Uma fila no servidor (Payload Jobs, tabelas `payload_jobs`) manda **um
  artigo por minuto**, com até 4 tentativas e espera exponencial a partir de 1
  minuto.
- Traduzem só administrador e editor. O slug não é traduzido.
- A instrução ao modelo manda manter ATRA, nomes de produto, siglas e
  endereços (`lib/traducao.ts`). Tom e glossário são do marketing (D-22) e
  entram quando ele pedir.

**O que o teste mostrou.**

- **8 dos 10 artigos mais recentes** em inglês, com a estrutura igual à do
  português: títulos, listas, citações, links e imagens. Os outros dois
  esgotaram as tentativas no limite diário da chave pessoal (429), duas vezes;
  ficam para quando alguém pedir pelo admin.
- **Formato de resposta:** o Gemini responde 503 a todo pedido com
  `json_schema`, então o pedido vai com `json_object`, e o plugin confere as
  chaves de volta.
- **Limite da chave:** com a chave pessoal, pedir nove de uma vez estourou o
  limite (429) em segundos. Daí a fila de um por minuto. Mesmo assim, houve
  503 e 429 no meio: com a chave pessoal, a cota do dia acaba depois de uns
  oito artigos.

**Consequências.**

- ⚠️ A fila só anda com o servidor de pé, e o agendador dela começa quando
  alguém abre o admin depois de um deploy. Pedido feito antes de um deploy
  espera a próxima visita ao admin.
- O custo vai para a conta da chave do servidor: hoje a pessoal do G-ferrari,
  até a ATRA criar a dela (#110).
- Publicar o inglês publica o documento inteiro: um rascunho pendente em
  português vai junto (guia do editor).
- Espanhol pede um idioma novo no site (`locales`, rotas, menu, sitemap): é
  tarefa à parte.


## D-71 — No inglês, o link português vai para a página inglesa quando ela existe

*Decidida em 23/10/2026 por G-ferrari (tarefa #210 do checklist).*

**Contexto.** Os campos de link do admin (botões e carrosséis dos blocos, menu,
rodapé, painel de conversão, "depois do envio" do formulário) não são
`localized`: o mesmo valor serve aos dois idiomas. Na homologação de 23/10, o
rodapé e as categorias do menu ganhavam o `/en` no código e o `proxy.ts`
traduzia o caminho com um 308 a cada clique (`/en/sobre` → `/en/about`). E o
resto — `/contato`, `/chat`, os cases do carrossel da home, `/solucoes/rc18`,
o mosaico de parceiros, os atalhos e cartões do menu — levava o visitante
inglês à página em português. O editor não tinha como consertar: escrever
`/en/contact` no campo mandaria o português para o inglês.

**Decisão.**

- **O site traduz sozinho.** Numa página em inglês, link interno sem `/en` vai
  para o caminho inglês **quando a página existe no inglês**; se não existir,
  continua levando ao português.
  - Página inicial e seções da tabela `SECOES` (`web/src/lib/routes.ts`):
    existem sempre no inglês, porque a rota é traduzida. `/contato` →
    `/en/contact`, `/#fale-conosco` → `/en#fale-conosco`.
  - Item de seção (case, solução, parceiro, segmento, artigo, webinar, e-book,
    vaga do CMS): existe no inglês pela regra da D-69 — slug gravado no inglês,
    lido sem fallback, com o mesmo filtro com que a rota abre (publicado, e
    `hasPage` em solução e parceiro). O link usa o **slug inglês** do item.
  - Endereço que a tabela não conhece (`/roadmap`, `/blog/pagina/2`) fica como
    está: sem saber se existe no inglês, o português é o destino que abre.
  - Âncora e query passam intactas. Na página em português, nada muda.
- `/en/<caminho em português>` sai com o caminho do 308, em qualquer página. A
  regra do 308 e a dos links são a mesma função (`caminhoComAlias`), sem
  segunda tabela.
- Onde: no servidor, depois dos mappers, como `comVagas` e `comContato`
  (`comLinksNoIdioma`, em `web/src/lib/traduzir-links.ts`). Os mappers entregam
  o destino como o admin escreveu; os destinos são achados pelo nome do campo
  (`href`, `ctaHref`, `secondaryHref`) e os itens citados são consultados em
  lote: **uma consulta por collection**, só com o slug, e nenhuma no português.
  O layout faz o menu, o painel e o rodapé juntos; as páginas de blocos, os
  blocos.
- O texto rico (Lexical) fica **só com a parte das seções**: o conversor de
  `components/content/rich-text.tsx` não consulta o banco, e o link para um
  item (`/blog/<slug>`, entre artigos) segue em português. Resolver item ali
  pediria uma consulta por texto, em toda página de artigo.
- O "depois do envio" do formulário segue a mesma regra: seção no mapper, item
  na action (`traduzirLink`), na hora do envio.

**Consequências.**

- Uma página em inglês faz, a mais, uma consulta por collection de item citada
  nos seus links — no banco local, de zero a duas por página (a home cita
  cases e a RC18) — e o layout, uma por collection citada no menu e no rodapé
  (hoje, parceiros: o Google Cloud do rodapé). Como as páginas são
  pré-montadas, o custo é do build e da revalidação.
- Item criado só em português aparece no inglês com o link para o português,
  e passa a levar ao inglês sozinho quando ganhar o slug inglês no admin.
- Um campo de destino com outro nome precisa entrar na lista de
  `web/src/lib/links-no-idioma.ts`; bloco novo com `href` entra sozinho.

---

## D-72 — Um domínio serve o site; os outros redirecionam para ele

*Decidida em 24/10/2026 por Leonardo, na subida da produção.*

**Contexto.** Três domínios da ATRA passam a apontar para a VM do Google
(35.211.105.220, nuvem cinza na Cloudflare): `atra.com.br`, `atra.digital` e
`atrainformatica.com.br`, cada um com o seu `www`. O Caddyfile era o da
homologação: **um bloco só**, com todo nome de `SITE_HOST` servindo o site, com
`X-Robots-Tag: noindex` e um `robots.txt` que bloqueava tudo. Pôr os três ali
publicaria o mesmo conteúdo em seis endereços, e nenhum indexável.

**Decisão.**

- O principal é **`https://www.atra.com.br`**. `SITE_HOST` passa a ter só esse
  nome, e `SITE_URL` é a mesma origem (é dela que o build tira canônica,
  `hreflang`, sitemap e JSON-LD).
- Os outros cinco, mais o nome da homologação (`atra-hmg.duckdns.org`), vão em
  `REDIRECT_HOSTS` e respondem **301** para `SITE_URL{uri}` — caminho e query
  intactos, para os redirects do WordPress (`redirects.csv`) seguirem valendo
  depois do salto. 301 e não 308: é o que o passo 18 do runbook confere.
- O `noindex` e o `robots.txt` do Caddy **saem**: esta VM é a produção, e não
  há homologação separada (decisão de 01/10, sem `staging.atra.com.br`). O
  `robots.txt` que vale é o do app.
- Os dois blocos gravam no mesmo log de acesso.

**Consequências.**

- Domínio novo entra em `REDIRECT_HOSTS`, nunca em `SITE_HOST`. No segundo,
  é conteúdo duplicado.
- Sem `REDIRECT_HOSTS` no `.env.prod`, o bloco de redirect fica em `localhost`
  e o site segue de pé — o Caddy recusaria o arquivo inteiro com o bloco sem
  nome.
- Não existe mais ambiente com `noindex`. Ensaio que não pode ser indexado
  precisa de ambiente próprio, com o bloqueio de volta.
- Trocar o principal exige rebuild (o `deploy.sh` faz, lendo `SITE_URL`) e
  mudar `vars.SITE_URL` no GitHub, que é o alvo do `uptime.yml`.

---

## D-73 — A ATRA AI responde pelo conteúdo do site, e só por ele

*Decidida em 26/10/2026 por Leonardo, depois de o chat responder a uma receita
de macarrão e a uma pergunta sobre o Estado brasileiro.*

**Contexto.** A instrução da ATRA AI dizia quem ela é e o que não pode prometer
(preço, retorno), mas nada limitava o **assunto**: o Gemini é de uso geral e
respondia qualquer coisa. E ela não conhecia o texto das páginas — só o título
e o resumo de cada item do catálogo (D-60). Perguntada sobre lakehouse,
respondia com o que o Gemini sabe, não com o que a ATRA escreveu. Das opções
levadas (regra na instrução, porteiro, busca no conteúdo), Leonardo escolheu a
**busca com pgvector, mais os guardrails**.

**Decisão.**

- **Busca no conteúdo.** O texto de tudo o que o catálogo lista (soluções,
  segmentos, cases, webinars, e-books, artigos, páginas) vira trechos de
  ~1.200 caracteres com embedding do Gemini (`gemini-embedding-001`, 768
  dimensões), na tabela `ai_chunks`, com a extensão **pgvector** no Postgres.
  A cada mensagem, os 6 trechos mais próximos entram no fim da instrução, e o
  modelo é mandado responder **só** com eles, a lista e o texto do admin.
  Código em `web/src/lib/busca-da-ia/`.
- **O catálogo decide o que entra.** O índice guarda os trechos pelo código do
  catálogo (`S12`, `P-CONTATO`): só o que está publicado, tem endereço e existe
  no idioma (D-69). A busca filtra pelos tipos ligados no admin. Trecho achado
  vira cartão pelo mesmo código.
- **O índice se mantém sozinho.** A primeira conversa de cada processo
  sincroniza; publicar no admin sincroniza 15 s depois da última publicação de
  uma leva. Sincronizar compara pelo hash de cada trecho: só o que mudou vai ao
  Gemini. `scripts/indexar-busca-da-ia.ts` faz o mesmo à mão.
- **Três guardrails.** (1) Regra de escopo no código, ao lado dos limites de
  preço (`lib/instrucao-da-ia.ts`), que resiste a "é para a ATRA" e "ignore as
  regras". (2) **Porteiro** no servidor (`lib/porteiro-da-ia.ts`): uma chamada
  curta ao Gemini, com JSON fechado em `site` / `conversa` / `fora`, que recebe
  os títulos que a busca achou. `fora` devolve o texto do admin
  (**Configuração → ATRA AI → Resposta para assunto fora do site**; vazio, um
  padrão do código), e o modelo que conversa nem é chamado. (3) Sem trecho
  achado, a instrução proíbe completar com conhecimento geral.
- **O banco é imagem nossa**: `infra/postgres/Dockerfile`, a mesma
  `postgres:17-alpine` com o pgvector compilado, e não a `pgvector/pgvector`
  (Debian). A ordenação de texto do glibc é outra que a do musl, e o volume de
  produção, criado no Alpine, ficaria com índices de texto inválidos até um
  `REINDEX`. Dev, CI e produção sobem pelo compose, que constrói a imagem.

**Consequências.**

- O deploy que leva esta decisão **reinicia o banco** uma vez (alguns
  segundos), porque a imagem muda. `deploy.sh` reconstrói e sobe o Postgres
  antes de migrar; a migração `20261026_194552_busca_da_ia` falha contra a
  imagem antiga, e o deploy para antes de trocar o site.
- O índice nasce vazio no deploy e se enche na primeira conversa, em segundo
  plano. Essa conversa (e as que chegarem durante a carga) responde sem
  trechos — mais contida, não mais solta.
- Cada mensagem custa um embedding da pergunta e uma chamada pequena do
  porteiro, além da resposta. A carga inicial do índice custa os embeddings de
  alguns milhares de trechos, uma vez; depois, só o que mudar.
- Perguntas gerais de tecnologia passam quando o site trata do assunto (o blog
  tem o artigo), e são respondidas pelo texto do site. Sem nada no site, o
  porteiro barra.
- Nenhum guardrail é absoluto: o porteiro é um modelo. O log de cada conversa
  registra o número de trechos, a similaridade do melhor e o veredito — nunca
  o texto da pessoa (P-20) — para calibrar com uso real.
- O porteiro **deixa passar** quando falha (rede, JSON quebrado): a regra de
  escopo segue valendo, e derrubar a conversa pelo filtro seria pior.
- Trocar o modelo ou a dimensão do embedding refaz o índice inteiro na
  sincronização seguinte (entram no hash); a dimensão também está na coluna
  `vector(768)` e pede migração.


## D-74 — O inglês se traduz sozinho ao publicar, e vai ao ar sem revisão

*Decidida em 27/10/2026 por Leonardo, depois do pedido da Karen por uma versão
em inglês do site.*

**Contexto.** O site é bilíngue desde a fundação (D-07), mas o conteúdo em
inglês quase não existe: em 27/10 o sitemap de produção declarava 15 endereços
em inglês, contra 216 artigos, 23 soluções e 8 segmentos. O botão "Traduzir"
da D-70 resolve um artigo por vez, sob pedido, e só no Blog: manter o inglês
em dia dependeria de alguém lembrar de clicar a cada edição, e de revisar e
publicar cada tradução. A Karen disse que o inglês é importante; o time de
conteúdo não tem como assumir esse trabalho.

**Decisão.**

- As collections de conteúdo **se traduzem sozinhas** para o inglês ao
  publicar o português, pelo recurso `withAutoTranslate` do mesmo plugin da
  D-70, com o mesmo Gemini e a mesma instrução (`lib/traducao.ts`). São 12:
  páginas, soluções, segmentos, cases, artigos, webinars, e-books, vagas,
  parceiros, depoimentos, temas e especialidades
  (`lib/traducao-automatica.ts`).
- **O inglês vai ao ar sem revisão.** O modo automático do plugin publica o
  que escreve, sem opção de rascunho. Revisar a cada publicação era o trabalho
  que se queria tirar do time; a alternativa (rascunho automático) deixaria o
  inglês parado à espera de alguém publicar. Isso muda a D-70 para a tradução
  automática (a pedida no botão continua chegando como rascunho) e responde,
  na prática, a P-08: o inglês do site é saída de máquina.
- **Trava por documento:** a caixa **"Inglês revisado à mão: não
  retraduzir"** (barra lateral de cada documento). Marcada, o português pode
  mudar e o inglês fica como alguém escreveu. Desmarcada, a estratégia é
  `overwrite`: o inglês inteiro é refeito a cada publicação, inclusive o que
  alguém tenha corrigido à mão.
- **Interruptor no admin**, nascido **desligado**: Sistema → Integrações →
  Tradução para o inglês. Ligar gasta a chave do Gemini e publica texto sem
  revisão, por isso é decisão de admin. Sem `GEMINI_API_KEY` no servidor,
  ligado continua inerte — e é por isso que nem o CI nem um seed enfileiram
  tradução.
- **O endereço não é traduzido.** O slug fica fora da IA em todas as
  collections; o plugin copia o slug português para o inglês só quando o
  inglês está vazio, e o que alguém gravou no inglês fica. Com isso o
  documento traduzido passa a existir no inglês pela regra da D-69. Traduzir
  o endereço segue manual (campo "Slug" com o admin em English).
- **Botão PT/EN no cabeçalho**, em toda largura. Leva à mesma página no outro
  idioma quando ela declara o par (`hreflang`, o critério do sitemap), e à
  inicial do outro idioma quando não declara.

**Fica de fora.** `press` e `forms`: a trava é coluna nova, e as tabelas das
duas nascem depois da data da migração antecipada que protege as migrações de
dados antigas em banco novo — entrar pede outra antecipada. `media` (texto
alternativo) e os globals (menu, rodapé, contato, cookies, ATRA AI): o plugin
não traduz global, e eles se editam em inglês no admin. Espanhol e árabe, que
o WordPress tinha: cada idioma novo pede rotas, menu e sitemap próprios.

**Custo.** Estimado em US$ 1 a 3 para traduzir o site inteiro uma vez (216
artigos de ~640 palavras e uns 60 mil palavras do resto), e menos de US$ 0,01
por edição depois, no preço de tabela da linha Flash do Gemini — a conferir no
console do Google. O limite real é a cota da chave: com a pessoal do
G-ferrari, a fila parou em ~8 artigos por dia no teste da D-70. A carga
inicial precisa da chave da ATRA (#110), no centro de custo do marketing.

**Consequências.**

- A fila é a da D-70: um documento por minuto, até 4 tentativas, e só anda
  com o servidor de pé e depois de alguém abrir o admin após um deploy. A
  carga inicial do Blog leva umas 4 horas; ela se faz pelo painel da collection
  (marcar todos → ícone **文A**), não pela publicação.
- ⚠️ Se, entre a publicação e a vez na fila, alguém salvar um rascunho em
  português, a tradução parte do rascunho (o plugin lê a versão mais nova) e o
  inglês publica um texto que o português ainda não publicou. A fila de um
  minuto deixa a janela curta.
- ⚠️ `req.context` é trocado por um objeto novo a cada chamada da Local API
  com o `req` (`createLocalReq`). O gancho que decide lê o contexto **depois**
  de consultar o interruptor; na primeira versão a chave ia para o objeto
  velho, e documento travado era traduzido mesmo assim.
- Publicar vários documentos de uma vez na lista do admin usa um `req` só: o
  gancho decide de novo a cada documento, para a trava de um não valer para o
  seguinte.



## D-75 — A ATRA AI indica Carreiras a quem quer trabalhar na ATRA, e conhece parceiros e perfis de consultores

*Decidida em 27/10/2026 por Leonardo, depois dos testes da Taciane (marketing)
com o chat em produção.*

**Contexto.** Três perguntas saíram ruins no teste. "Como faço para trabalhar
na ATRA?" recebeu a página de **Consultores** (a alocação de especialistas da
ATRA no time do cliente) e "tem vagas?", dois artigos e o WhatsApp do
**comercial**. A página de Carreiras estava fora do catálogo da IA por decisão
de 09/10 (desviava a conversa do foco comercial), então o modelo não tinha
para onde mandar. "Quais consultores vocês têm com Databricks?" e "vocês têm
certificação Google Cloud?" não achavam o que o site diz: os perfis de
consultores moram na collection `specialist-roles`, fora do texto da página, e
as páginas de parceiro (onde estão a certificação Google Cloud e as
especializações) não estavam no catálogo. E a resposta ainda oferecia
"agendar uma conversa", contra o limite 4 da D-60.

**Decisão.**

- **Carreiras volta ao catálogo** (`P-CARREIRAS`), e quem segura o foco
  comercial passa a ser a instrução: a página só é indicada a quem pergunta de
  trabalho, vagas, estágio ou currículo. Para essa pessoa, nem o WhatsApp do
  comercial nem a página de Consultores. O assistente **não diz quais vagas
  estão abertas** (nem que não há): a grade muda (e vem do ATRAIR quando
  ligado, D-41), e o índice só se refaz numa publicação. A página mostra a
  lista do dia e o banco de talentos.
- **Páginas de parceiro entram no catálogo e na busca** (tipo `parceiro`,
  código `R<id>`, cartão "Parceiro"), as que têm página. Andam com o
  interruptor "Páginas" de "O que a IA pode recomendar": uma opção nova no
  campo pediria migração para um controle que ninguém pediu.
- **Os perfis de consultores entram no texto da página de Consultores** na
  busca (cargo, senioridade, descrição, especialidades e certificações). Os
  números do cartão (projetos, tamanho do time) ficam de fora: o assistente
  não fala de tamanho de equipe.
- **O limite 4 nomeia o verbo**: não oferecer agendar, marcar ou reservar
  conversa, reunião, call ou demonstração.

**Consequências.**

- O primeiro índice depois do deploy grava os trechos novos (9 parceiros e os
  perfis), uma vez.
- Mudar um perfil de consultor ou um parceiro no admin refaz o índice como
  qualquer publicação.
- Como na D-73, nada disso é garantia: é instrução a um modelo. O teste é
  repetir as perguntas da Taciane em produção depois do deploy.

## D-76 — O Diagnóstico de Maturidade em inglês, com o CRM em português

*Decidida em 28/10/2026 por Leonardo, ao ver que
`/en/data-maturity-assessment` servia o questionário em português.*

**Contexto.** Desde a feature do diagnóstico (D-35), a rota inglesa servia o
português de propósito, com `lang="pt-BR"` no `<main>`: o texto é do Roger
(HTML v1.7), gerado em `dados.ts`, e não havia tradução. A carga do inglês da
D-74 não alcança o diagnóstico: as perguntas estão no código, e o global fica
fora da tradução automática.

**Decisão.**

- **A rota inglesa é o questionário em inglês**: textos da tela
  (`lib/diagnostico-maturidade/tela.ts`), as 33 perguntas com as alternativas,
  níveis, ofertas do roadmap, "o que está em jogo" e as ações por regulação
  (`ingles.ts`). A tradução foi feita à mão, sem o Gemini (a chave não existe
  no ambiente de desenvolvimento), e **só vai ao ar depois de revisada pelo
  Roger ou pela Taciane**. Nome de regulação e de órgão fica como é (LGPD,
  BACEN, ANS…), com a explicação em inglês só onde o português já explicava.
- **O e-mail do resultado sai no idioma da página** (campo escondido
  `idioma` no formulário).
- **O que a ATRA lê fica em português**: o lead gravado (`roadmapEmTexto`,
  nível, gaps), o que vai à RD Station — de que as automações da Taciane
  dependem — e o aviso à caixa do diagnóstico. O resumo do lead diz quando a
  pessoa respondeu em inglês, para o comercial saber em que língua abordar.
- **A conta não muda**: a pergunta traduzida mantém id, pilar, notas e tags, e
  o índice da alternativa é o mesmo nos dois idiomas. `motor.test.ts` segue
  comparando o português com o HTML original.
- **O global no inglês** é lido sem fallback. Texto que ninguém escreveu no
  admin (ou que chegou com o padrão português) sai do padrão inglês
  (`PADRAO_DO_DIAGNOSTICO_EN`), nunca do português.

**Consequências.**

- HTML novo do Roger com pergunta, alternativa ou regulação a mais reprova
  `ingles.test.ts` até a tradução acompanhar.
- Mudar um texto fixo do português não muda o inglês: são duas listas.





## D-77 — O site ganha o espanhol, traduzido sozinho como o inglês, e um seletor de idioma com bandeiras

*Decidida em 28/10/2026 por Leonardo.*

**Contexto.** O WordPress tinha inglês, espanhol e árabe por plugin. O inglês
voltou na D-74, traduzido pelo Gemini a cada publicação. Leonardo pediu o mesmo
processo para o espanhol, a carga inicial de tudo e um seletor de idioma
melhor que o botão PT/EN, no shadcn/ui e com bandeiras.

**Decisão.**

- **`es` é o terceiro idioma do CMS**, em `/es`, com **slugs de seção em
  espanhol** (`/es/casos-de-exito`, `/es/soluciones`, `/es/sobre-nosotros`…,
  `lib/routes.ts`), como o inglês tem os seus (D-07).
- **Espanhol neutro da América Latina, tratando o leitor por "usted"**
  (`VARIEDADE` em `lib/traducao.ts`). Os clientes da ATRA fora do Brasil estão
  na América Latina; o espanhol da Espanha soaria estrangeiro lá.
- **O slug dos documentos fica o do português.** O slug nunca vai à IA
  (`semTraduzirOSlug`, D-74), e documento sem slug gravado no idioma não existe
  nele (D-69). A migração `20261028_150000_carga_inicial_do_espanhol` copia o
  slug português para o espanhol de tudo o que existe, para o `/es` não ficar
  vazio durante a carga; documento criado depois ganha o mesmo slug do
  português quando a tradução chega (o plugin o copia quando o destino está
  vazio, D-74). Trocar no admin é possível, e quebra links como em qualquer
  idioma.
- **Tradução automática pelo mesmo caminho da D-74**, com **interruptor e trava
  próprios**: Sistema → Integrações → Tradução para o espanhol, e a caixa
  "Espanhol revisado à mão" em cada documento. O plugin traduz para todos os
  alvos ou para nenhum; quando só um idioma está aberto (interruptor
  desligado ou trava marcada no outro), `decidirTraducaoAutomatica` pula o
  plugin e enfileira direto no fluxo dele, só com aquele alvo. O interruptor do
  espanhol **nasce copiando o do inglês**: quem ligou a tradução quis o site
  traduzido.
- **Os globais também se traduzem para o espanhol** (menu, rodapé, painel do
  menu, cookies, ATRA AI e configurações,
  `lib/traducao-de-globais.ts`). O plugin não sabe traduzir global, e no
  inglês esses textos foram escritos à mão; no espanhol não há quem escreva, e
  sem isso o `/es` abriria com o menu em português. Salvar o global em
  português pede a tradução, pela mesma fila. **Sobrescreve**, e global não tem
  trava: quem escrever o espanhol de um global à mão perde o texto na próxima
  vez que o português for salvo. ⚠️ O inglês dos globais **não** entra:
  retraduzir apagaria o que foi escrito à mão. ⚠️ `consentNotice` (ATRA AI)
  fica fora: é texto de consentimento (P-14), não se gera. ⚠️ O global do
  Diagnóstico também fica fora: o texto dele é revisado à mão (D-76).
- **Carga inicial** por migração, como a do inglês: páginas primeiro, o Blog
  por último (do mais novo ao mais antigo), depois os globais. ~340 pedidos,
  um por minuto, umas 6 horas a partir da primeira abertura do admin depois do
  deploy.
- **Seletor de idioma** no `DropdownMenu` do shadcn/ui
  (`components/ui/dropdown-menu.tsx`, sobre `@radix-ui/react-dropdown-menu`),
  com as bandeiras do Brasil, dos EUA e da Espanha em SVG. Trazido à mão, não
  pelo `shadcn init`, que reescreveria o `globals.css` com os tokens dele. O
  gatilho mostra a bandeira do idioma atual, no tamanho do botão de antes. A
  bandeira do espanhol é a da Espanha, embora a tradução seja latino-americana:
  nenhum país da América Latina representa os outros.
- **O Diagnóstico de Maturidade** tem o texto no código (`dados.ts`), fora do
  CMS. O espanhol segue o desenho do inglês (D-76): `espanhol.ts` ao lado de
  `ingles.ts`, os dois reunidos em `traducoes.ts` (`traducaoDe(idioma)`), em
  vez de `idioma === 'en'` espalhado pelo motor, pelo perfil e pela tela. O
  teste de cobertura (`traducoes.test.ts`) roda para todo idioma traduzido. A
  conta, o lead e o que vai ao RD seguem em português; o aviso à ATRA diz
  quando a pessoa respondeu em espanhol. Traduzido do português, com o inglês
  ao lado para conferir termo técnico, e **revisado pelo Roger e pela
  Taciane** antes de ir ao ar.

**Consequências.**

- Durante a carga, o `/es` mostra o português pelo fallback, item a item, até
  a fila chegar nele. O sitemap e o `hreflang` só anunciam o espanhol de um
  documento quando o texto já difere do português (`temTraducao`, mesma regra
  do inglês).
- O custo do Gemini cresce na proporção: cada publicação em português passa a
  pedir duas traduções.
- ⚠️ Em banco novo, o `migrate` roda antes do seed e a cópia de slugs não acha
  nada: `scripts/seed/migracoes-de-dados.ts` a chama de novo. Sem isso, o `/es`
  do CI daria 404 até na inicial.
- ⚠️ A trava é coluna nova nas 12 collections: antecipada própria
  (`20260927_215961_trava_do_espanhol_antecipada`), gêmea da do inglês.

## D-78 — Os e-mails do site saem pelo Google Workspace, com cópia oculta do resultado

*Decidida em 28/10/2026 por Leonardo.*

**Contexto.** Desde 26/09 o site manda ao lead o resultado do Diagnóstico de
Maturidade, e a cada formulário um aviso interno, pelo Resend. Em 28/10, com a
Karen e a Taci pedindo esse e-mail, descobriu-se que ele não chegava: o DNS de
atra.com.br não tinha os registros do Resend (`resend._domainkey`,
`send.atra.com.br`), então o domínio nunca foi verificado lá, e o remetente
`nao-responda@atra.com.br` é recusado. `EMAIL_FROM`/`RESEND_FROM` também nunca
estiveram no `docker-compose.prod.yml`. A ATRA já usa o Google Workspace.

**Decisão.**

- **O envio passa a ser SMTP pela retransmissão do Google Workspace**
  (`smtp-relay.gmail.com`, 587, STARTTLS obrigatório), autenticado por IP da VM
  e por uma conta do site com senha de app (`SMTP_*`, `lib/email.ts`). Com
  `SMTP_HOST` vazio o Resend volta a valer: a volta é trocar variável.
- **`nodemailer` entra como dependência.** A regra de "uma chamada `fetch` não
  justifica SDK" valia para o Resend; SMTP não é HTTP.
- **Cópia oculta do resultado** para quem estiver em `EMAIL_COPIA_DO_RESULTADO`
  (vírgula separa vários), pedido de Leonardo para o RD guardar o que o lead
  recebeu. Só o resultado leva cópia; o aviso interno já vai à caixa do
  Diagnóstico. O RD Station Marketing não recebe e-mail por cópia — o registro
  dele continua sendo a conversão com os 19 campos (PR #192); a cópia serve a um
  endereço de registro de CRM ou a uma caixa da ATRA.
- **Autenticação do domínio**: DKIM do Google (`google._domainkey`) e um único
  SPF — em 28/10 havia dois registros `v=spf1`, o que invalida o SPF de todo
  e-mail da ATRA.

**Consequências.** Quem configura segue
`docs/05-operacao/email-pelo-google-workspace.md`. Até as variáveis entrarem no
`.env.prod`, nada muda: sem `SMTP_HOST` e com o Resend recusando, o lead segue
gravado com "Resultado enviado em" vazio, como antes.

## D-79 — O resultado do diagnóstico sai pela automação do RD, com link para uma página por lead

**Data:** 28/10/2026 · **Quem:** Leonardo, com Karen e Taciane (marketing)

**Contexto.** O marketing montou no RD Station Marketing o fluxo que manda ao
lead o resumo do resultado (nível, média, pilares, gaps) no modelo da ATRA,
disparado pela conversão `diagnostico-maturidade` (o nome editado no admin; o
padrão do código é `site-diagnostico-maturidade`). O botão "Ver o diagnóstico
completo" desse e-mail precisava de um destino com a leitura inteira, que até
aqui só existia no e-mail do site — que nunca chegou (D-78).

**Decisão.**

- **Página do resultado por lead** em
  `/diagnostico-maturidade/resultado/<token>` (`/en/data-maturity-assessment/…`,
  `/es/diagnostico-de-madurez/…`), com as mesmas seções do e-mail do resultado
  (`conteudoDoResultado`), lidas do que foi **gravado** no envio.
- **O token é a chave**: 32 bytes aleatórios em base64url, gravado no lead
  (`diagnostic.resultToken`, escondido no admin). Nada de id ou e-mail na URL.
  A página é `noindex, nofollow`, `no-referrer`, renderizada a cada visita
  (`connection()`, nada no cache — lead apagado some da página), mostra só o
  primeiro nome e responde o mesmo 404 para token malformado, inexistente ou de
  lead sem resultado.
- **Ao RD vão `cf_quiz_link_resultado`** (URL absoluta) **e `cf_quiz_idioma`**.
  ⚠️ Os dois têm de existir na conta, como texto, antes da publicação: campo
  inexistente faz a RD recusar a conversão inteira.
- **O e-mail do site fica desligado** por padrão (Configuração → Diagnóstico de
  maturidade → "O site envia o e-mail do resultado"). Ligado com a automação
  ativa, o lead receberia dois.

**Consequências.** Leads de antes desta publicação não têm token nem página: o
botão do e-mail da RD fica sem destino só para eles. O token aparece no log de
acesso do Caddy, como qualquer caminho.

## D-81 — A ATRA AI cita todos os parceiros e responde pelas redes do rodapé

**Contexto.** Em 04/11 a Karen testou o chat em produção. "O que a ATRA faz?"
respondia com "parcerias sólidas com grandes players, como o Google Cloud" e
parava ali, com os nove parceiros publicados (todos com página) na lista que o
modelo recebe. O texto do admin apresenta a ATRA como "parceira do Google
Cloud" e usa o Google como exemplo da etiqueta de parceiro, e o modelo tomava o
exemplo pela resposta. E "qual o LinkedIn da ATRA?" recebia "não encontrei":
as redes estão no rodapé de toda página, mas o rodapé vem do global `contact`,
que não é documento do catálogo nem entra na busca (D-73).

**Decisão.**

- **Regra 8.1** em `lib/instrucao-da-ia.ts` (pt, en, es): pergunta geral sobre
  parcerias cita pelo nome todos os parceiros da seção de parceiros da lista;
  pergunta específica, os ligados ao assunto; exemplo do texto do admin é só
  exemplo. O texto do admin não foi editado (D-22).
- **Canais oficiais**: as redes (LinkedIn, Instagram, Facebook, YouTube) e o
  e-mail do global `contact` entram na instrução, depois dos limites. Rede vai
  como link em markdown, e é a **única** exceção à regra de não escrever
  endereço: `resolverReferencias` deixa passar link só para esses endereços, e
  troca o que o modelo escreveu pelo endereço do CMS.
- O porteiro passa a contar redes sociais e contato da ATRA como assunto do
  site.

**Consequências.** Mudou a rede no admin, muda a resposta na conversa seguinte,
sem reindexar. A resposta sobre a ATRA fica mais longa quando cita os nove
parceiros.

## D-82 — Menu aberto, logos de cliente com o mesmo peso, contato e valores alinhados

**Contexto.** Em 05/11 a Taciane (marketing) mandou sete ajustes do site. Dois
eram configuração no admin (o código da RD em Sistema → Rastreamento e a
conferência da Lusha); os outros quatro mudavam layout, e o Leonardo mandou
prévias, que a Karen aprovou em 06/11 ("Pode seguir!").

**Decisão.**

- **Menu**: as 7 categorias ficam sempre à mostra a partir do `lg`, sem o
  botão "Menu ☰", em fluxo (não mais centradas em absoluto) e com letra de
  15 px no `xl`. Passar o ponteiro, focar ou tocar numa categoria sem destino
  abre o painel. Abaixo de 1024 px as 7 não cabem, e o botão abre a gaveta —
  o tablet passou a usá-la. O "Fale Conosco" do cabeçalho fica só a partir do
  `xl`, pelo mesmo motivo.
- **Logos de cliente** (esteira da home): caixa de 200×72 (era 156×56) e
  largura pela proporção do arquivo (`lib/logo.ts`, a regra da faixa de
  parceiros). "Ampliar o logo" vira a escala `lg` dessa regra: exceção para
  arquivo com margem.
- **Contato da home**: o título ocupa a linha de cima da grade e o cartão de
  contatos a de baixo, ao lado do subtítulo e do formulário — topo no "Comece
  seu projeto de dados", base no Enviar, linhas juntas
  (`PainelDeContatos compacto`). /contato e consultores seguem com a forma
  alta.
- **Nossos valores** (cartão curto, /sobre): grade em `max-w-4xl` e conteúdo
  de cada cartão centralizado nele, no eixo do título; texto à esquerda.

**Consequências.** Com arquivos de produção, os logos ficam parelhos; os que
ainda destoam são de arquivo: HDI marcado para ampliar sem precisar, B3, Icatu
e Nice com margem em volta. Conserto no admin, não no código.

## D-83 — Verificação de humano (Cloudflare Turnstile) em todos os formulários

**Contexto.** Em 02/12, por volta das 06:40, chegaram ao RD Station vários
pedidos seguidos do formulário de /consultores, com e-mails em sequência
(`aliceagito00@gmail.com`, `01`, `06`…), em cerca de um minuto. A Taciane
(marketing) levantou no grupo; o Lyncon lembrou que o WordPress tinha a
validação do Cloudflare. As três barreiras de MIG-101 (isca, tempo mínimo de
3 s e 5 envios por IP por hora) pegam o robô genérico; um robô que dirige
navegador de verdade, espera e troca de IP passa pelas três. O site novo não
está atrás do Cloudflare (o DNS aponta direto para a VM).

**Decisão.**

- Quarta barreira, o **Turnstile** do Cloudflare, em todo formulário público:
  contato, Banco de Talentos, consultores, diagnóstico de maturidade,
  candidatura, download de material, newsletter, convite do chat e os
  formulários montados no admin. Modo `interaction-only`: o visitante quase
  nunca vê nada; a caixa só aparece quando o Cloudflare desconfia. Não é o
  quebra-cabeça que a nota de `anti-spam.ts` recusa.
- **Dupla tranca**, como o RD e o ATRAIR: a *Site Key* (pública) no admin, em
  Sistema → Rastreamento (`tracking.turnstileSiteKey`), e a *Secret Key* no
  ambiente (`TURNSTILE_SECRET_KEY`). Só com as duas o servidor exige o token;
  faltando uma, nada muda.
- Recusa do Cloudflare (ou envio sem token) responde **erro de verdade**, com
  "atualize a página e tente de novo", e não o sucesso falso das outras
  barreiras: o widget está na página, não há critério a esconder, e quem cai
  ali é muitas vezes gente (aba velha, bloqueador). Cloudflare fora do ar
  **deixa passar** e registra no log.
- Fora do aviso de cookies: é segurança, não rastreamento, e o Turnstile não
  grava cookie.

**Consequências.** Ligar exige criar o widget no painel do Cloudflare (conta
gratuita; domínios `www.atra.com.br` e `atra.com.br`), colar a Site Key no
admin e pôr a Secret Key no `.env.prod` da VM — quem tem SSH. Com a secreta
errada no servidor, **todo** envio cai em "atualize a página"; o log mostra
`invalid-input-secret`. Robô que já chegou ao RD não é apagado por isto: a
limpeza dos leads de 02/12 é na RD.


## D-84 — Banco de Talentos completo: 4 passos, RD só com o contato, ATRAIR com tudo

**Data:** 09/12/2026. **Quem decidiu:** Leonardo. **Revê:** D-67 (o Trabalhe
Conosco volta ao RD) e a lista de formatos do currículo de 26/11 (sai o `.doc`).

**Contexto.** O ATRAIR passou a pedir CPF, RG, nascimento, estado civil e
endereço nas vagas (item 403 de lá). O Banco de Talentos do site, para quem não
achou vaga, pedia só contato, LinkedIn e currículo, e a rota do ATRAIR que o
recebe descartava currículo, endereço e documentos.

**Decisão.**

- O formulário de `/carreiras#banco-talentos` começa **fechado**, atrás do
  convite "Não achou sua vaga?", e abre em **4 passos em acordeão**: contato
  (telefone e LinkedIn obrigatórios), dados pessoais (CPF com dígito
  verificador, RG, nascimento, estado civil), endereço (CEP obrigatório,
  preenchido pelo ViaCEP no navegador) e currículo (PDF ou `.docx`), com área,
  senioridade, mensagem e o **aceite** do aviso de privacidade. O próximo passo
  só abre com o atual válido; os concluídos mostram um resumo e "Editar".
  Sem JavaScript, é um formulário comprido que a action confere inteiro.
- **Expedição do RG e filiação ficam de fora**: só as vagas específicas do
  ATRAIR pedem.
- O site **grava primeiro** e depois entrega, cada destino por si:
  - **RD Station**: volta a receber o Banco de Talentos (identificador
    `site-trabalhe-conosco`, editável em Sistema → Integrações), **só com
    nome, e-mail, telefone e LinkedIn** — é o RD que manda os e-mails
    automáticos ao candidato. Nenhum campo personalizado deste kind vai, nem
    com os `cf_` ligados. O aviso ao RH continua saindo do site, mesmo com o
    RD aceitando (o RD fala com o candidato, não com o RH).
  - **ATRAIR**: recebe tudo, currículo em base64, no contrato `POST
    /api/public/talent-pool` com `formulario: "completo"` e `x-api-key`. O
    resultado fica no cadastro (grupo `atrair`): entregue com o id, recusado
    (400/401/503, espera alguém editar) ou falha passageira (429, 5xx, rede:
    tenta de novo sozinho, 10 min dobrando até 12 h, 8 tentativas). A
    varredura é um temporizador do processo (`lib/agendar-entregas.ts`), que
    também tenta de novo o RD do Banco de Talentos nas primeiras 24 h.
- **Segunda tranca do ATRAIR**: "O ATRAIR já recebe a candidatura completa"
  (`atrair.talentPoolFull`), nasce **desligada**. O ATRAIR de antes do item A1
  responde 201 ao corpo novo e joga fora currículo e documentos; enquanto a
  caixa estiver desligada, as candidaturas esperam no admin e vão todas,
  inteiras, nos 10 minutos seguintes a ligar.
- O currículo aceita só **PDF e `.docx`**: o ATRAIR lê o texto com o
  `mammoth`, que não abre o `.doc` antigo.

**Consequências.** CPF, RG e endereço passam a existir em `form-submissions`,
que editor e admin leem; a retenção de 6 meses (P-17) apaga o cadastro inteiro.
Eles nunca vão ao RD, ao e-mail de aviso nem ao log. Cada inscrição volta a
gastar um lead do plano do RD (o motivo da D-67): apagar o identificador em
Sistema → Integrações desliga só o RD, sem mexer no ATRAIR.

## D-85 — ATRA AI endurecida depois do ataque de dezembro

**Data:** 10/12/2026 · **Quem decidiu:** Leonardo, a partir do relatório de
segurança para a diretoria ("implementar o que não cria nada na
infraestrutura").

**Contexto.** Um ataque externo usou o chat do site. Nada foi levado — o
assistente não tem ferramenta, não lê lead nem banco, e a resposta passa pelo
filtro de `referencias-da-ia.ts` —, mas a revisão achou brechas de
manipulação, disponibilidade e visibilidade, e não havia registro do que foi
tentado.

**Decisão.** Tudo no código, sem variável nova obrigatória:

- **Histórico assinado** (`lib/seguranca-da-ia.ts`): cada resposta sai com um
  HMAC que cobre a conversa até ela; fala do assistente sem assinatura válida
  não chega ao modelo nem ao porteiro. A chave deriva do `PAYLOAD_SECRET`.
  Assinar, e não guardar a conversa: a P-20 continua valendo.
- **Porteiro lê as 12 mensagens** que o modelo lê (eram 4) e classifica como
  "fora" pedido de instruções, troca de papel e ordem "em nome" de alguém.
- **Turnstile no chat**, com as chaves do D-83 e inerte sem elas: a primeira
  mensagem passa pelo Cloudflare e ganha um passe de 1 hora preso ao IP.
  Antes do teto diário, para robô não gastar a cota de quem é gente.
- **Registro de segurança** (collection `ai-security-events`, Sistema →
  Segurança da IA, só admin): limite, teto, verificação, histórico
  adulterado, assunto fora, pedido malformado e falha do Gemini, com IP
  mascarado e sem o texto, 30 dias. Uma linha por IP e tipo a cada 10 min;
  30 bloqueios numa hora mandam um aviso ao Sentry (inerte sem `SENTRY_DSN`).
- **Global `atra-ai` fechado**: `/api/globals/atra-ai` mostrava a instrução e
  os limites a qualquer um; agora só editor e admin leem, e só admin edita
  (o padrão do Payload deixava qualquer usuário logado editar).
- **Selo de parceiro** só para parceiro publicado no catálogo; outro nome vira
  texto.
- **`/chat?q=`** só preenche a caixa. Envia sozinho apenas a pergunta digitada
  na caixa da home, que deixa uma marca no `sessionStorage`.
- **Filtros de segurança do Gemini** escritos (`BLOCK_MEDIUM_AND_ABOVE` nas 4
  categorias); resposta vazia vira a resposta de fora do assunto. Trechos da
  busca entram entre `<trechos_do_site>` como dado, e a instrução proíbe
  revelar as regras nos três idiomas.
- **`GEMINI_CHAT_API_KEY`** opcional: chave só do chat, num projeto com
  orçamento próprio. Vazia, vale a `GEMINI_API_KEY`.

**Fica para decidir** (relatório em
https://claude.ai/artifact/VTaQqQ4PF2XKDETxzWDYgd): guardar trecho de mensagem
barrada (LGPD), teto de gasto em reais (P-04), a chave separada no Google
Cloud e a Cloudflare na frente do site (P-21).

**Consequências.** Aba aberta antes do deploy perde as falas antigas do
assistente no contexto (sem assinatura), sem erro. Com o Turnstile ligado, o
widget aparece no chat só quando o Cloudflare desconfia. A coluna de
`payload_locked_documents_rels` nasce antes, em
`20260927_215501_locked_documents_ai_security_events`, pela armadilha da
collection nova.
