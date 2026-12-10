import { GoogleGenAI, HarmBlockThreshold, HarmCategory, ThinkingLevel } from '@google/genai'
import { NextResponse } from 'next/server'

import { garantirIndiceEmDia } from '@/lib/busca-da-ia/agenda'
import type { TrechoAchado } from '@/lib/busca-da-ia/banco'
import { buscarTrechos } from '@/lib/busca-da-ia/busca'
import { geradorDeEmbeddings } from '@/lib/busca-da-ia/embeddings'
import { sincronizarIndice } from '@/lib/busca-da-ia/indice'
import { lerCatalogoDaIa } from '@/lib/catalogo-da-ia'
import { MAX_MENSAGENS, MAX_TOKENS_DE_SAIDA, validarConversa } from '@/lib/chat'
import { lerContato } from '@/lib/contato'
import { respostaForaDoAssunto } from '@/lib/fora-do-assunto'
import { canaisDoContato, montarInstrucao, type CanaisDaAtra } from '@/lib/instrucao-da-ia'
import { ipDe } from '@/lib/ip'
import { tiposLigados } from '@/lib/mappers/catalogo-da-ia'
import { getPayload } from '@/lib/payload'
import { perguntarAoPorteiro, type Veredito } from '@/lib/porteiro-da-ia'
import { resolverReferencias } from '@/lib/referencias-da-ia'
import { registrarEvento, type Evento } from '@/lib/registro-de-seguranca-da-ia'
import { assinarFala, conferirHistorico, emitirPasse, ipMascarado, passeValido } from '@/lib/seguranca-da-ia'
import { conferirHumano, ERRO_DA_VERIFICACAO } from '@/lib/verificacao-humana'
import type { ConteudoRecomendavel } from '@/types/content'
import { DEFAULT_LOCALE, isLocale, type Locale } from '@/lib/locales'

/* POST /api/chat — porte de `legacy/server.ts:38`, com o que D-12 decidiu.
 *
 * O legado expõe a rota **sem limite nenhum**: cada POST gasta cota do Gemini, e
 * qualquer um pode chamá-la em laço. Aqui entra limite por IP e degradação
 * graciosa — atingido o teto, responde a mensagem de indisponibilidade em vez
 * de continuar gastando.
 *
 * ⚠️ O contador é **em memória do processo**. Serve a um servidor só, que é o
 * plano de deploy (P-05), e some a cada reinício. Com mais de uma instância ou
 * função serverless, cada uma conta a sua e o teto efetivo multiplica. Trocar
 * por Redis é a próxima etapa, e depende de saber o teto real de custo (P-04).
 *
 * ⚠️ `GEMINI_API_KEY` **sem** prefixo `NEXT_PUBLIC_`: a chave só existe no
 * servidor. O `define` de `legacy/vite.config.ts:12` injeta a chave no bundle
 * do cliente, e é exatamente o que a regra 7 proíbe portar. */

export const dynamic = 'force-dynamic'

/* D-85 — os filtros de segurança do próprio Gemini, escritos aqui em vez de
 * confiar no padrão do modelo, que muda de uma versão para outra. O nível
 * médio é o recomendado para um assistente público em nome da empresa. */
const FILTROS_DE_SEGURANCA = [
  HarmCategory.HARM_CATEGORY_HARASSMENT,
  HarmCategory.HARM_CATEGORY_HATE_SPEECH,
  HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
  HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
].map((category) => ({ category, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE }))

type Corpo = { messages?: unknown; locale?: string; verificacao?: unknown; passe?: unknown }


/**
 * Idioma da conversa, mandado pelo cliente.
 *
 * ⚠️ A rota vive em `/api/chat`, **fora** do segmento `[locale]`, então não há
 * `getLocale()` aqui — o proxy nem passa por ela. Sem isto o Payload devolve o
 * idioma padrão, e a página em inglês recebia mensagem em português (e vice-
 * versa, enquanto os campos não eram localizados).
 */
function idiomaDe(corpo: unknown): Locale {
  const pedido = (corpo as { locale?: string })?.locale
  return isLocale(pedido) ? pedido : DEFAULT_LOCALE
}

const JANELA_MS = 60 * 60 * 1000
const acessos = new Map<string, number[]>()

/** Conta as chamadas da última hora e registra esta. Devolve se passou do teto. */
function estourouOLimite(ip: string, teto: number): boolean {
  const agora = Date.now()
  const recentes = (acessos.get(ip) ?? []).filter((t) => agora - t < JANELA_MS)
  if (recentes.length >= teto) {
    acessos.set(ip, recentes)
    return true
  }
  recentes.push(agora)
  acessos.set(ip, recentes)

  /* Limpeza oportunista: sem isto o mapa cresce com um IP por visitante e nunca
     encolhe. Roda de vez em quando para não pagar o custo a cada requisição. */
  if (acessos.size > 5000) {
    for (const [chave, marcas] of acessos) {
      const vivos = marcas.filter((t) => agora - t < JANELA_MS)
      if (vivos.length === 0) acessos.delete(chave)
      else acessos.set(chave, vivos)
    }
  }
  return false
}

/**
 * Conta a conversa do dia e diz se o teto global já foi atingido.
 *
 * ⚠️ Grava no banco, e não em memória como o limite por IP. O de IP protege
 * contra um visitante em laço e perder a contagem num reinício custa alguns
 * pedidos; este protege **dinheiro**, e contador que zera a cada deploy não
 * protege nada — bastaria reiniciar.
 *
 * ⚠️ Lê e escreve em duas etapas, então duas requisições simultâneas podem
 * contar a mesma posição. O desvio é limitado pela concorrência (unidades, não
 * ordens de grandeza) e o teto é orçamentário, não regulatório — errar para
 * mais em duas conversas num teto de 500 não muda nada. Um `UPDATE ...
 * RETURNING` atômico resolveria, e depende do adapter.
 */
async function estourouOOrcamento(teto: number): Promise<boolean> {
  if (teto <= 0) return false

  const payload = await getPayload()
  const dia = new Date().toISOString().slice(0, 10)

  const { docs } = await payload.find({ collection: 'ai-usage', where: { day: { equals: dia } }, limit: 1, depth: 0 })
  const atual = docs[0]

  if (atual && atual.requests >= teto) return true

  if (atual) {
    await payload.update({ collection: 'ai-usage', id: atual.id, data: { requests: atual.requests + 1 } })
  } else {
    await payload.create({ collection: 'ai-usage', data: { day: dia, requests: 1 } })
  }
  return false
}

export async function POST(req: Request) {
  const ip = ipDe(req.headers)
  /* D-85 — tudo o que é barrado vai para o registro de segurança, com o IP
     mascarado e só números: nunca o texto da pessoa (P-20). */
  const barrar = (tipo: Evento['tipo'], extra: Omit<Evento, 'tipo' | 'ipMascarado'> = {}) =>
    registrarEvento({ tipo, ipMascarado: ipMascarado(ip), ...extra })

  let corpo: Corpo
  try {
    corpo = (await req.json()) as Corpo
  } catch {
    barrar('invalid-request', { detalhe: 'corpo não é JSON' })
    return NextResponse.json({ error: 'Formato de mensagens inválido.' }, { status: 400 })
  }

  /* ⚠️ Validar o pedido **antes** de qualquer verificação de capacidade.
   *
   * A ordem anterior respondia 503 ("indisponível") a um corpo malformado,
   * porque a checagem da chave vinha antes — o cliente recebia "tente mais
   * tarde" para um erro que é dele e nunca vai passar. Pior: o pedido inválido
   * já tinha consumido uma unidade do teto de orçamento. */
  /* MIG-141: além do formato, os tetos — o limite por IP conta requisições,
   * e sem isto uma requisição carregava qualquer volume de tokens. Histórico
   * longo é cortado em silêncio dentro do validador; mensagem individual
   * gigante ou role desconhecido recusam aqui. */
  const validado = validarConversa(corpo.messages)
  if (!validado.ok) {
    barrar('invalid-request', { detalhe: 'mensagens fora do formato ou dos tetos' })
    return NextResponse.json({ error: 'Formato de mensagens inválido.' }, { status: 400 })
  }
  const { recebidas } = validado

  const locale = idiomaDe(corpo)
  const ultima = recebidas[recebidas.length - 1]
  const medidas = { mensagens: recebidas.length, tamanho: ultima.content.length, locale }
  const payload = await getPayload()
  const config = await payload.findGlobal({ slug: 'atra-ai', depth: 0, locale })

  const indisponivel =
    config?.unavailableMessage ??
    'A ATRA AI está indisponível no momento. Fale com a gente pelo WhatsApp ou por negocios@atra.com.br.'

  if (config?.enabled === false) {
    return NextResponse.json({ error: indisponivel }, { status: 503 })
  }

  if (estourouOLimite(ip, config?.requestsPerHour ?? 20)) {
    barrar('rate-limit', medidas)
    return NextResponse.json({ error: indisponivel }, { status: 429 })
  }

  /* D-85 — a verificação humana do D-83 também no chat, com as mesmas duas
   * chaves (a do site no admin, a secreta no ambiente) e inerte sem elas.
   * Vem antes do teto diário: robô barrado aqui não gasta a cota do dia de
   * quem é gente. A primeira mensagem passa pelo Cloudflare e recebe um passe
   * de 1 hora (`lib/seguranca-da-ia.ts`); as seguintes mostram o passe. */
  let passeNovo: string | undefined
  if (!passeValido(corpo.passe, ip)) {
    const humano = await conferirHumano(typeof corpo.verificacao === 'string' ? corpo.verificacao : null, ip)
    if (!humano.ok) {
      barrar('human-check', { ...medidas, detalhe: humano.motivo })
      return NextResponse.json({ error: ERRO_DA_VERIFICACAO[locale], verificacao: true }, { status: 403 })
    }
    if (!humano.motivo) passeNovo = emitirPasse(ip)
  }

  /* Teto de orçamento (MIG-110). Conferido **antes** de chamar o Gemini: depois
   * seria contabilidade, não guarda. */
  if (await estourouOOrcamento(config?.dailyRequestCap ?? 0)) {
    barrar('daily-cap', medidas)
    return NextResponse.json({ error: indisponivel }, { status: 429 })
  }

  /* D-85 — fala do assistente sem assinatura válida não chega ao modelo nem
   * ao porteiro. O corte das 12 mensagens vem depois da conferência, que
   * precisa da conversa inteira. */
  const historico = conferirHistorico(recebidas)
  if (historico.adulteradas > 0) {
    barrar('forged-history', { ...medidas, detalhe: `${historico.adulteradas} fala(s) do assistente sem assinatura válida` })
  }
  const mensagens = historico.mensagens.slice(-MAX_MENSAGENS)

  /* D-85 — a chave do chat pode ser só dele (`GEMINI_CHAT_API_KEY`), num
   * projeto do Google com orçamento próprio: abuso no chat deixa de esgotar a
   * cota da tradução, e a tradução deixa de derrubar o chat (30/10). Sem ela,
   * vale a chave de sempre. */
  const apiKey = process.env.GEMINI_CHAT_API_KEY?.trim() || process.env.GEMINI_API_KEY
  if (!apiKey) {
    /* Sem chave a rota não erra 500: responde o mesmo texto de
       indisponibilidade. É o caso do ambiente de desenvolvimento e do
       container do aceite visual. */
    return NextResponse.json({ error: indisponivel }, { status: 503 })
  }

  /* D-60 — o que o assistente pode recomendar: o que está publicado hoje, nos
   * tipos que o admin ligou. Lido aqui, depois de todas as guardas: pedido
   * recusado não consulta o catálogo.
   *
   * ⚠️ Falha aqui não derruba a conversa. Sem catálogo o modelo é instruído a
   * não recomendar nem escrever endereço — responde pior, mas responde. */
  let catalogo: ConteudoRecomendavel[] = []
  try {
    const ligados = tiposLigados(config?.recommends)
    if (ligados.size > 0) catalogo = (await lerCatalogoDaIa(locale)).filter((item) => ligados.has(item.tipo))
  } catch (e) {
    console.error('ATRA AI: catálogo indisponível:', e)
  }

  /* 04/11 — as redes e o e-mail do rodapé, para "qual o LinkedIn da ATRA?".
   * Mesma regra do catálogo: falha aqui não derruba a conversa. */
  let canais: CanaisDaAtra | null = null
  try {
    canais = canaisDoContato(await lerContato())
  } catch (e) {
    console.error('ATRA AI: contato indisponível:', e)
  }

  /* D-73 — a busca no conteúdo do site. O índice se refaz sozinho quando está
   * desatualizado (primeira conversa do processo, publicação no admin), sem
   * segurar esta resposta: ver `lib/busca-da-ia/agenda.ts`.
   *
   * ⚠️ Falha aqui também não derruba a conversa. Sem trechos, a instrução manda
   * o modelo responder só com o catálogo e dizer que não achou — não abre a
   * porta para o conhecimento geral. */
  const gerar = geradorDeEmbeddings(apiKey)
  garantirIndiceEmDia(async () => {
    const resultado = await sincronizarIndice(gerar)
    console.info('ATRA AI: índice da busca sincronizado:', JSON.stringify(resultado))
  })

  let trechos: TrechoAchado[] = []
  try {
    trechos = await buscarTrechos(
      mensagens,
      locale,
      catalogo.map((item) => item.codigo),
      gerar,
    )
  } catch (e) {
    console.error('ATRA AI: busca indisponível:', e)
  }

  const ai = new GoogleGenAI({ apiKey })

  /* D-73 — o porteiro: assunto fora do site recebe a resposta fixa do admin, e
   * o modelo que conversa nem é chamado. Erro do porteiro deixa passar (o
   * porquê está em `lib/porteiro-da-ia.ts`). */
  let veredito: Veredito | null = null
  try {
    const titulo = new Map(catalogo.map((item) => [item.codigo, item.titulo]))
    veredito = await perguntarAoPorteiro(
      ai,
      mensagens,
      trechos.map((t) => titulo.get(t.codigo) ?? t.codigo),
    )
  } catch (e) {
    console.error('ATRA AI: porteiro indisponível:', e)
  }

  /* Só números e o veredito, nunca o texto da pessoa (P-20): é o que calibra
     a busca e o porteiro em produção. */
  console.info(
    `ATRA AI: ${trechos.length} trechos (melhor ${trechos[0]?.similaridade.toFixed(3) ?? '-'}), porteiro: ${veredito ?? 'sem resposta'}`,
  )

  /* A resposta leva a assinatura que a próxima mensagem vai mostrar (D-85).
     Assina sobre o que o navegador mandou, porque é isso que ele vai reenviar. */
  const responder = (texto: string, referencias: ReturnType<typeof resolverReferencias>['referencias']) =>
    NextResponse.json({
      text: texto,
      referencias,
      assinatura: assinarFala([...recebidas, { role: 'model', content: texto }]),
      ...(passeNovo ? { passe: passeNovo } : {}),
    })

  if (veredito === 'fora') {
    barrar('off-topic', medidas)
    return responder(respostaForaDoAssunto(config?.offTopicMessage, locale), {})
  }

  try {
    const resposta = await ai.models.generateContent({
      model: 'gemini-3.6-flash',
      contents: mensagens.map((m) => ({ role: m.role, parts: [{ text: m.content }] })),
      /* `maxOutputTokens`: sem ele a resposta é custo sem teto — e o orçamento
       * de MIG-110 conta requisições, não tokens.
       *
       * ⚠️ `thinkingLevel: MINIMAL` é o que deixa o teto caber. O 3.6-flash
       * raciocina por padrão, e o raciocínio conta **dentro** do
       * `maxOutputTokens`: medido em 05/10, 744 a 836 dos 1024 iam para ele, e
       * a resposta parava no meio da frase (`finishReason: MAX_TOKENS`). Subir
       * o teto só empurra o corte; o raciocínio cresce junto. */
      config: {
        systemInstruction: montarInstrucao(config?.systemPrompt ?? '', catalogo, locale, trechos, canais),
        /* ⚠️ 0,3, e não o 0,7 do protótipo (10/10, decisão do G-ferrari). No
         * primeiro teste com o catálogo os cartões saíram certos, mas o texto
         * livre enfeitava: disse como a ATRA cobra e deu a um case qualidades
         * que o resumo não tem. Temperatura baixa deixa a resposta mais
         * contida e mais repetitiva — é a troca certa para quem fala em nome
         * da empresa. Não é garantia: o que impede promessa de preço são os
         * limites de `lib/instrucao-da-ia.ts`. */
        temperature: 0.3,
        maxOutputTokens: MAX_TOKENS_DE_SAIDA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        safetySettings: FILTROS_DE_SEGURANCA,
      },
    })
    /* A resposta sai conferida: cartão só de item que existe, link só para
       endereço do catálogo. O host de produção entra na lista porque o modelo
       às vezes escreve o endereço inteiro. */
    const { texto, referencias } = resolverReferencias(
      resposta.text ?? '',
      catalogo,
      [process.env.NEXT_PUBLIC_SITE_URL, 'atra.com.br'],
      canais?.redes.map((r) => r.url),
    )
    /* Resposta vazia é o filtro de segurança do Gemini que barrou (ou um corte
       raro): sai a resposta de fora do assunto, nunca uma bolha em branco. */
    if (!texto.trim()) {
      barrar('off-topic', { ...medidas, detalhe: `resposta vazia do modelo (${resposta.candidates?.[0]?.finishReason ?? 'sem motivo'})` })
      return responder(respostaForaDoAssunto(config?.offTopicMessage, locale), {})
    }
    return responder(texto, referencias)
  } catch (e) {
    console.error('ATRA AI:', e)
    barrar('model-error', medidas)
    return NextResponse.json({ error: indisponivel }, { status: 502 })
  }
}
