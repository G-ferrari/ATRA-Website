import type { Locale } from './locales'
import { lerRastreamento } from './rastreamento'

export { CAMPO_DA_VERIFICACAO } from './campo-da-verificacao'

/* D-83 — a quarta barreira contra envio automático: o Cloudflare Turnstile.
 *
 * As três de `anti-spam.ts` (isca, tempo e limite por IP) pegam o robô
 * genérico, e foi isso que deixaram passar em 02/12: às 06:40 chegaram ao RD
 * vários pedidos de /consultores com e-mails em sequência
 * (`aliceagito00@`, `01@`, `06@`…), em um minuto. Robô que dirige um navegador
 * de verdade não preenche a isca, espera os 3 s e troca de IP — as três
 * passam. O Turnstile pergunta ao Cloudflare se quem enviou é gente, quase
 * sempre sem pedir nada ao visitante (o widget só aparece quando o Cloudflare
 * desconfia). É a mesma validação que o site em WordPress tinha.
 *
 * ⚠️ Não é CAPTCHA no sentido que `anti-spam.ts` recusa: não há quebra-cabeça
 * para o visitante honesto. A nota de lá segue valendo.
 *
 * Dupla tranca, como RD e ATRAIR: a chave do site no admin (Sistema →
 * Rastreamento) e a secreta no ambiente (`TURNSTILE_SECRET_KEY`). Faltando
 * qualquer uma, esta barreira não existe — e as outras três continuam.
 *
 * ⚠️ Só exige quando há **as duas**. Com a secreta e sem a do site, nenhuma
 * página desenha o widget, nenhum envio traz o token, e exigir derrubaria
 * todos os formulários. */

const ENDERECO = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
/** O Cloudflare costuma responder em menos de 300 ms. */
const ESPERA_MS = 5000

export type VereditoHumano =
  | { ok: true; motivo?: 'desligada' | 'cloudflare-indisponivel' }
  | { ok: false; motivo: 'sem-token' | 'recusado' }

type Dependencias = {
  segredo?: string
  chaveDoSite?: string | null
  buscar?: typeof fetch
}

/** ⚠️ Recebe o valor cru do `FormData`, e não o `texto()` das actions: ele
 *  corta em 200 caracteres, e o token do Cloudflare passa de 1.000. */
export async function conferirHumano(
  token: FormDataEntryValue | string | null | undefined,
  ip: string,
  dependencias: Dependencias = {},
): Promise<VereditoHumano> {
  const segredo = (dependencias.segredo ?? process.env.TURNSTILE_SECRET_KEY)?.trim()
  if (!segredo) return { ok: true, motivo: 'desligada' }
  const chaveDoSite =
    dependencias.chaveDoSite !== undefined ? dependencias.chaveDoSite : (await lerRastreamento()).turnstileSiteKey
  if (!chaveDoSite) return { ok: true, motivo: 'desligada' }

  /* O token tem até 2048 caracteres; mais que isso não é do Cloudflare. */
  const valor = typeof token === 'string' ? token.trim() : ''
  if (!valor || valor.length > 2048) return { ok: false, motivo: 'sem-token' }

  const corpo = new URLSearchParams({ secret: segredo, response: valor })
  if (ip && ip !== 'desconhecido') corpo.set('remoteip', ip)

  try {
    const resposta = await (dependencias.buscar ?? fetch)(ENDERECO, {
      method: 'POST',
      body: corpo,
      signal: AbortSignal.timeout(ESPERA_MS),
      cache: 'no-store',
    })
    /* ⚠️ Cloudflare fora do ar **deixa passar**. Recusar perderia o lead de
     * verdade por uma falha que não é do visitante; as outras três barreiras
     * seguem de pé, e o log registra. É a mesma escolha do carimbo ausente. */
    if (!resposta.ok) {
      console.warn(`[verificacao-humana] Cloudflare respondeu ${resposta.status}; envio aceito sem verificar`)
      return { ok: true, motivo: 'cloudflare-indisponivel' }
    }
    const dados = (await resposta.json()) as { success?: boolean; 'error-codes'?: string[] }
    if (dados.success === true) return { ok: true }
    /* Os códigos de erro não carregam dado do visitante: podem ir para o log.
     * `invalid-input-secret` aqui é chave secreta errada no servidor — e aí
     * todo envio cai, que é o que o log precisa deixar óbvio. */
    console.warn(`[verificacao-humana] recusado: ${(dados['error-codes'] ?? []).join(', ') || 'sem código'}`)
    return { ok: false, motivo: 'recusado' }
  } catch (e) {
    console.warn('[verificacao-humana] Cloudflare inalcançável; envio aceito sem verificar:', (e as Error)?.name)
    return { ok: true, motivo: 'cloudflare-indisponivel' }
  }
}

/** Mensagem para o visitante cujo envio não passou na verificação.
 *
 * ⚠️ Erro **de verdade**, e não o sucesso falso das outras barreiras. Esconder
 * o critério não protege nada aqui — o widget está na página —, e quem cai
 * nesta é, muitas vezes, gente: token vencido numa aba esquecida, bloqueador
 * que barrou o script do Cloudflare. Sucesso falso perderia esse lead em
 * silêncio. */
export const ERRO_DA_VERIFICACAO: Record<Locale, string> = {
  pt: 'Não conseguimos confirmar que o envio foi feito por uma pessoa. Atualize a página e tente de novo, ou fale com a gente pelo WhatsApp.',
  en: 'We could not confirm this was sent by a person. Please reload the page and try again, or reach us on WhatsApp.',
  es: 'No pudimos confirmar que el envío lo hizo una persona. Recarga la página e inténtalo de nuevo, o escríbenos por WhatsApp.',
}
