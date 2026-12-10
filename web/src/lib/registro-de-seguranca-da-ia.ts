/* D-85 — quem grava o registro de segurança da ATRA AI
 * (`collections/AiSecurityEvents.ts`) e avisa o Sentry quando o volume sobe.
 *
 * ⚠️ Nada aqui derruba a conversa: falha ao gravar só vai para o log. E nada
 * aqui recebe o texto do visitante — só o tipo, o IP mascarado e números. */

import type { TipoDeEvento } from './tipos-de-evento-da-ia'

export { TIPOS_DE_EVENTO, type TipoDeEvento } from './tipos-de-evento-da-ia'

export type Evento = {
  tipo: TipoDeEvento
  ipMascarado: string
  detalhe?: string
  mensagens?: number
  tamanho?: number
  locale?: string
}

/* Um robô em laço batendo no limite geraria uma linha por pedido. Basta saber
 * que aquele IP fez aquilo: no máximo uma linha por IP e tipo a cada 10 min. */
const JANELA_DE_REPETICAO_MS = 10 * 60 * 1000
/* Quantos eventos numa hora merecem um aviso no Sentry. O dia normal tem
 * poucos: alguns "fora do assunto", raramente um limite. */
export const LIMIAR_DO_AVISO_POR_HORA = 30
const HORA_MS = 60 * 60 * 1000
const RETENCAO_MS = 30 * 24 * HORA_MS

type Estado = { ultimos: Map<string, number>; horas: number[]; avisadoEm: number }

const estado: Estado = { ultimos: new Map(), horas: [], avisadoEm: 0 }

/** Se o evento entra no registro (não repetido na janela) e se a hora pede
 *  aviso. Separado da gravação para poder ser testado sem banco. */
export function triar(evento: Pick<Evento, 'tipo' | 'ipMascarado'>, agora = Date.now(), s: Estado = estado) {
  const chave = `${evento.tipo}|${evento.ipMascarado}`
  const ultimo = s.ultimos.get(chave)
  const gravar = ultimo === undefined || agora - ultimo >= JANELA_DE_REPETICAO_MS
  if (gravar) s.ultimos.set(chave, agora)
  if (s.ultimos.size > 5000) {
    for (const [k, t] of s.ultimos) if (agora - t >= JANELA_DE_REPETICAO_MS) s.ultimos.delete(k)
  }

  s.horas = s.horas.filter((t) => agora - t < HORA_MS)
  s.horas.push(agora)
  const avisar = s.horas.length >= LIMIAR_DO_AVISO_POR_HORA && agora - s.avisadoEm >= HORA_MS
  if (avisar) s.avisadoEm = agora
  return { gravar, avisar, naUltimaHora: s.horas.length }
}

export function novoEstado(): Estado {
  return { ultimos: new Map(), horas: [], avisadoEm: 0 }
}

/** Grava o evento sem segurar a resposta: quem chama não espera. */
export function registrarEvento(evento: Evento): void {
  const { gravar, avisar, naUltimaHora } = triar(evento)
  console.warn(`ATRA AI: bloqueio ${evento.tipo} (ip ${evento.ipMascarado})${evento.detalhe ? `: ${evento.detalhe}` : ''}`)
  if (!gravar && !avisar) return
  void gravarEAvisar(evento, gravar, avisar, naUltimaHora)
}

async function gravarEAvisar(evento: Evento, gravar: boolean, avisar: boolean, naUltimaHora: number) {
  try {
    if (avisar) {
      const Sentry = await import('@sentry/nextjs')
      Sentry.captureMessage(`ATRA AI: ${naUltimaHora} pedidos barrados na última hora (último: ${evento.tipo})`, 'warning')
    }
    if (!gravar) return
    const { getPayload } = await import('@/lib/payload')
    const payload = await getPayload()
    await payload.create({
      collection: 'ai-security-events',
      data: {
        kind: evento.tipo,
        ipHash: evento.ipMascarado,
        detail: evento.detalhe?.slice(0, 200),
        messages: evento.mensagens,
        length: evento.tamanho,
        locale: evento.locale,
      },
    })
    /* Limpeza de 30 dias de vez em quando, no próprio caminho de gravação:
       sem temporizador novo nem cron na VM. */
    if (Math.random() < 0.05) {
      await payload.delete({
        collection: 'ai-security-events',
        where: { createdAt: { less_than: new Date(Date.now() - RETENCAO_MS).toISOString() } },
      })
    }
  } catch (e) {
    console.error('ATRA AI: registro de segurança indisponível:', e)
  }
}
