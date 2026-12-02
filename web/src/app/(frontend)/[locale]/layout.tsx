import type { Metadata } from 'next'
import type { CSSProperties } from 'react'
import { Mona_Sans } from 'next/font/google'
import { locale as getLocale } from 'next/root-params'
import { notFound } from 'next/navigation'

import { AvisoDeCookies } from '@/components/layout/aviso-de-cookies'
import { ProvedorDaVerificacao } from '@/components/forms/verificacao-humana'
import { Casca } from '@/components/layout/casca'
import { Gtm } from '@/components/layout/gtm'
import { Lusha } from '@/components/layout/lusha'
import { NormalizadorDeTelefone } from '@/components/layout/normalizador-de-telefone'
import { RdStation } from '@/components/layout/rd-station'
import { RastreioDeSaida } from '@/components/layout/rastreio-de-saida'
import { CapturaDeUtm } from '@/components/layout/captura-de-utm'
import { DadosEstruturados } from '@/components/layout/dados-estruturados'
import { SiteFooter } from '@/components/layout/site-footer'
import { SiteHeader } from '@/components/layout/site-header'
import { HtmlComTema } from '@/components/layout/tema'
import { ThemeToggle } from '@/components/layout/theme-toggle'
import { lerAparencia } from '@/lib/aparencia'
import { ORIGEM } from '@/lib/seo'
import { SCRIPT_DO_TEMA } from '@/lib/tema'
import { lerAvisoDeCookies } from '@/lib/aviso-de-cookies'
import { lerContato } from '@/lib/contato'
import { organizacao } from '@/lib/jsonld'
import { buscarListasDoMenu } from '@/lib/listas-do-menu'
import { ETIQUETA_DO_IDIOMA, LOCALES, isLocale } from '@/lib/locales'
import { toPainelDeConversao } from '@/lib/mappers/conversion-panel'
import { toNavegacao } from '@/lib/mappers/navigation'
import { toImageOpcional } from '@/lib/mappers/shared'
import { toRodape } from '@/lib/mappers/site'
import { getPayload } from '@/lib/payload'
import { lerRastreamento } from '@/lib/rastreamento'
import { hrefDe } from '@/lib/routes'
import { comLinksNoIdioma } from '@/lib/traduzir-links'
import '../globals.css'

/* D-16: Mona Sans pela MESMA build que o legado consome.
 *
 * next/font/google baixa em tempo de build e serve do nosso domínio: métrica
 * idêntica à do legado, sem requisição do visitante ao Google (LGPD) e sem DNS
 * extra no carregamento.
 *
 * Não trocar por next/font/local com a build do GitHub: medido, ela é de 1,4% a
 * 2,3% mais estreita, o que estouraria o limite de 0,1% da regressão visual em
 * toda captura com texto.
 *
 * ⚠️ Não adicionar `axes: ['wdth']`. O site não usa largura condensada nem
 * expandida, e pedir o eixo faz o Google servir um corte diferente: os pesos
 * romanos continuam batendo, mas o itálico fica 3,2% mais largo que o do legado.
 * Sem o eixo, os 8 pesos e o itálico batem em 0,0000%. */
const monaSans = Mona_Sans({
  subsets: ['latin', 'latin-ext'],
  style: ['normal', 'italic'],
  display: 'swap',
  variable: '--font-mona-sans',
})

export const metadata: Metadata = {
  /* ⚠️ Sem isto o Next completa todo endereço relativo de metatag com
   * `http://localhost:3000`. `metadataDe` já manda a imagem de compartilhamento
   * absoluta; esta linha cobre o que mais vier relativo, hoje e depois. */
  metadataBase: new URL(ORIGEM),
  title: { default: 'ATRA', template: '%s | ATRA' },
  description: 'Consultoria de Dados e IA.',
}

/* Pré-renderiza os dois idiomas. O proxy reescreve a raiz para /pt, então
 * este é o layout raiz de fato do site público. */
export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }))
}

export default async function LocaleLayout({ children }: LayoutProps<'/[locale]'>) {
  // next/root-params (Next 16): dá o locale em qualquer Server Component,
  // sem passar por props até o fim da árvore.
  const locale = await getLocale()
  if (!isLocale(locale)) notFound()

  /* O menu é ilha cliente e não busca dado (blocos.md, regra 1): o layout
   * resolve as fontes e entrega pronto. As listas de collection — e o corte
   * do idioma que elas pedem (D-69) — estão em `lib/listas-do-menu.ts`. */
  const payload = await getPayload()
  const [navGlobal, rodapeGlobal, institucional, contato, listas, painelGlobal] = await Promise.all([
    payload.findGlobal({ slug: 'navigation', locale, depth: 0 }),
    payload.findGlobal({ slug: 'footer', locale, depth: 0 }),
    /* `depth: 1` só pelo logo: o `site-settings` também carrega selos e
       métricas, que o cabeçalho não usa. */
    payload.findGlobal({ slug: 'site-settings', locale, depth: 1 }),
    lerContato(),
    buscarListasDoMenu(locale),
    /* D-51: o painel de conversão do menu de Soluções. `depth: 0` porque os
       cases de cada aba chegam só como id — quem os resolve é a lista de
       cases do menu, que já filtra o que está publicado. */
    payload.findGlobal({ slug: 'conversion-panel', locale, depth: 0 }),
  ])

  const logo = toImageOpcional(institucional.logo, 'site-settings.logo')
  const rodape = toRodape(rodapeGlobal)
  /* D-30: `null` enquanto `bannerMessage` estiver vazio no idioma (P-14) — e
     aí o DOM fica idêntico ao de antes da feature, que é o que o gate compara. */
  const avisoDeCookies = await lerAvisoDeCookies(locale)
  /* D-40: os ids do GTM e da Lusha, do admin. */
  const rastreamento = await lerRastreamento()
  /* #215 (D-65): o peso dos títulos, do admin. */
  const aparencia = await lerAparencia()

  const navegacao = toNavegacao({
    global: navGlobal,
    solucoes: listas.solucoes,
    parceiros: listas.parceiros,
    segmentos: listas.segmentos,
    conversao: toPainelDeConversao({
      global: painelGlobal,
      cases: listas.cases,
      hrefDoCase: (slug) => hrefDe('cases', locale, slug),
    }),
    locale,
    hrefDaSolucao: (slug) => hrefDe('solucoes', locale, slug),
  })
  /* D-71: os destinos que o admin escreve no menu, no painel e no rodapé
     (`/sobre`, `/parceiros/google-cloud`) vão para o inglês quando a página
     existe no inglês — com o caminho traduzido, sem o 308 do `proxy.ts`.
     Juntos, para o item citado nos dois sair numa consulta só. */
  await comLinksNoIdioma({ navegacao, rodape }, locale)

  return (
    /* O `<html>` é desenhado por `HtmlComTema`, de cliente, que lhe dá a classe
     * do tema (D-48). No servidor ela é `dark` — o legado inicia no escuro
     * (App.tsx:2571), e a página é pré-montada, sem saber o tema de ninguém.
     * Quem acerta antes da primeira pintura é o `SCRIPT_DO_TEMA`, no começo do
     * `<body>`; quem mantém certo depois é o próprio `HtmlComTema`.
     *
     * Sem `antialiased` na classe: o legado não define `-webkit-font-smoothing`,
     * e ligá-lo muda a rasterização de todo glifo do site. Era a diferença que
     * sobrava na regressão visual depois de layout e fonte já baterem — as
     * 60 caixas de texto da listagem coincidem ao décimo de pixel, e ainda
     * assim as bordas divergiam. Porte fiel vale para isso também (D-15). */
    <HtmlComTema lang={ETIQUETA_DO_IDIOMA[locale]} classeBase={`${monaSans.variable} h-full`}>
      {/* A árvore reproduz a do legado (`App.tsx:2597`): o `<body>` fica limpo,
        * como no `index.html` dele, e as classes de casca vivem no wrapper.
        * A única coisa nele é a variável do peso dos títulos (#215), que a
        * regra de `h1`–`h6` do `globals.css` lê: variável, e não classe, porque
        * o valor vem do admin e uma classe montada em tempo de execução o
        * Tailwind não gera. */}
      <body style={{ '--peso-dos-titulos': aparencia.pesoDosTitulos } as CSSProperties}>
        {/* Primeiro filho do `<body>`, de propósito: roda antes de qualquer
            conteúdo ser pintado. Ver `lib/tema.ts`. */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_DO_TEMA }} />
        {/* Uma vez por página, no layout: a organização é a mesma em todas, e
            repetir o nó em cada rota só multiplicaria bytes. */}
        <DadosEstruturados
          dados={organizacao({ contato, logo, fundadaEm: institucional.foundedYear })}
        />
        {/* Não desenha nada: guarda a campanha da URL de chegada para o
            formulário mandar junto no envio (D-26). */}
        <CapturaDeUtm />
        {/* MIG-152 (D-30): direto no body, não como prop da Casca — a armadilha
            do `_store.validated` logo abaixo vale para qualquer elemento que
            atravesse a fronteira do RSC como prop. */}
        {avisoDeCookies && <AvisoDeCookies textos={avisoDeCookies} locale={locale} />}
        {/* MIG-153: nulo inerte sem id; com id, só põe o `consent default
            denied` no dataLayer — o script em si espera o aceite de
            estatística. O id vem do admin desde a D-40. */}
        <Gtm id={rastreamento.gtmId} />
        {/* D-40: a Lusha espera o aceite de marketing, não de estatística. */}
        <Lusha siteId={rastreamento.lushaSiteId} />
        {/* D-54: o monitoramento do RD Station Marketing, também atrás de marketing. */}
        <RdStation loaderId={rastreamento.rdStationLoaderId} />
        {/* 01/12: telefone em `+5511999998888` antes de o RD ler o formulário.
            Fica fora do `RdStation` porque vale também sem o aceite — o envio
            pelo servidor manda o mesmo campo. */}
        <NormalizadorDeTelefone />
        {/* MIG-156: outbound_click por listener delegado — inerte sem GTM ou
            sem consentimento, e não desenha nada. */}
        <RastreioDeSaida />

        {/* ⚠️ As três chaves não são decoração, e sem elas o overlay de
            desenvolvimento fica **permanentemente vermelho** em toda rota:
            "Each child in a list should have a unique key prop. Check the
            render method of `Casca`".

            Não há lista nenhuma. `Casca` é componente de cliente e recebe os
            três como **prop**, não como filho; quem os cria é este Server
            Component. Elemento que atravessa a fronteira do RSC chega ao
            cliente com o `_store.validated` travado em 0, então a marcação que
            o `jsxs` faz ("estes filhos são estáticos, não cobre chave") não
            gruda, e o reconciliador acusa como se fosse lista dinâmica. React
            avisa uma vez por componente pai — por isso só um dos três aparecia
            de cada vez, e keyar só ele mudava o aviso de alvo em vez de calar.

            É aviso de desenvolvimento: a build de produção não emite, e o
            aceite visual sempre passou. O custo era outro — overlay sempre
            vermelho treina quem revisa a ignorar erro de verdade. Chave
            constante em posição fixa não muda reconciliação nenhuma. */}
        {/* D-83: a chave do Turnstile chega aos formulários por contexto. O
            provedor não desenha nada — o DOM é o mesmo de antes. */}
        <ProvedorDaVerificacao chave={rastreamento.turnstileSiteKey}>
        <Casca
          cabecalho={
            <SiteHeader
              key="cabecalho"
              locale={locale}
              navegacao={navegacao}
              logo={logo}
              whatsapp={contato.whatsapp || null}
            />
          }
          rodape={<SiteFooter key="rodape" locale={locale} rodape={rodape} contato={contato} logo={logo} />}
          alternadorDeTema={<ThemeToggle key="tema" locale={locale} />}
        >
          {children}
        </Casca>
        </ProvedorDaVerificacao>
      </body>
    </HtmlComTema>
  )
}
