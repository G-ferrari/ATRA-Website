import * as Sentry from '@sentry/nextjs'
import type { Payload } from 'payload'

import { sincronizarLeadComRd } from '@/hooks/sincronizar-rd'
import {
  entregarCadastroAoAtrair,
  INTERVALO_DA_VARREDURA_MS,
  JANELA_DA_VARREDURA_DIAS,
  type CadastroParaAtrair,
} from '@/lib/entrega-ao-atrair'
import { getPayload } from '@/lib/payload'
import { chaveDoRdConfigurada, type LeadParaRd } from '@/lib/rd-marketing'

/* D-84 — a nova tentativa sozinha das duas entregas do Banco de Talentos.
 *
 * Um temporizador no próprio servidor, como a limpeza de candidaturas
 * (`agendar-retencao.ts`, a mesma justificativa: processo de longa duração, e
 * nem a fila do Payload — que só começa a rodar quando alguém abre o admin —
 * nem cron na VPS, fora do deploy). Ligado por `instrumentation.ts`.
 *
 * - **ATRAIR**: o que tem `atrair.nextAttemptAt` vencido. Quem marca a data é
 *   `registroDaEntrega`: falha passageira com espera crescente, e "inerte"
 *   (integração ainda desligada) a cada volta.
 * - **RD**: o Banco de Talentos com `rd.error` nas últimas 24 h. Os outros
 *   formulários continuam tentando de novo só pela edição no admin: neles o
 *   RD é quem avisa o time (task 045), e uma nova tentativa sozinha que desse
 *   certo depois do aviso do site daria dois avisos. Aqui o aviso ao RH sai
 *   sempre do site, e o RD só fala com o candidato.
 *
 * ⚠️ Em série, um cadastro por vez: cada entrega leva um currículo de até
 * 5 MB, e a fila inteira de uma vez disputaria a memória com as páginas. */

const LOTE = 20
const PRIMEIRA_CORRIDA_MS = 90 * 1000
const JANELA_DO_RD_MS = 24 * 60 * 60 * 1000

export async function varrerEntregasPendentes(payload: Payload, agora = new Date()) {
  const desde = new Date(agora.getTime() - JANELA_DA_VARREDURA_DIAS * 24 * 60 * 60 * 1000).toISOString()
  const atrair = await payload.find({
    collection: 'form-submissions',
    depth: 0,
    limit: LOTE,
    pagination: false,
    sort: 'atrair.nextAttemptAt',
    where: {
      kind: { equals: 'talent-pool' },
      createdAt: { greater_than: desde },
      'atrair.syncedAt': { exists: false },
      'atrair.nextAttemptAt': { less_than_equal: agora.toISOString() },
    },
  })
  const contagem: Record<string, number> = {}
  for (const doc of atrair.docs) {
    const estado = await entregarCadastroAoAtrair(payload, doc as unknown as CadastroParaAtrair)
    contagem[estado] = (contagem[estado] ?? 0) + 1
  }

  let rd = 0
  if (chaveDoRdConfigurada()) {
    const pendentes = await payload.find({
      collection: 'form-submissions',
      depth: 0,
      limit: LOTE,
      pagination: false,
      where: {
        kind: { equals: 'talent-pool' },
        createdAt: { greater_than: new Date(agora.getTime() - JANELA_DO_RD_MS).toISOString() },
        'rd.syncedAt': { exists: false },
        'rd.error': { exists: true },
      },
    })
    for (const doc of pendentes.docs) {
      await sincronizarLeadComRd(payload, doc as unknown as LeadParaRd & { id: number | string })
      rd++
    }
  }
  return { atrair: contagem, rd }
}

async function rodar() {
  try {
    const payload = await getPayload()
    const r = await varrerEntregasPendentes(payload)
    const atrair = Object.entries(r.atrair)
      .filter(([estado]) => estado !== 'inerte')
      .map(([estado, n]) => `${estado}: ${n}`)
    if (atrair.length || r.rd) {
      payload.logger.info(`[entregas] ATRAIR — ${atrair.join(', ') || 'nada'}; RD — ${r.rd} nova(s) tentativa(s)`)
    }
  } catch (e) {
    console.error('[entregas] a varredura não rodou:', e instanceof Error ? e.name : 'erro')
    Sentry.captureException(e)
  }
}

export function agendarEntregasPendentes() {
  /* Mesma marca no `globalThis` da limpeza: o dev reavalia a instrumentação a
     cada recarga, e cada uma somaria um temporizador. */
  const marca = globalThis as { __entregasAgendadas?: boolean }
  if (marca.__entregasAgendadas) return
  marca.__entregasAgendadas = true
  setTimeout(rodar, PRIMEIRA_CORRIDA_MS).unref()
  setInterval(rodar, INTERVALO_DA_VARREDURA_MS).unref()
}
