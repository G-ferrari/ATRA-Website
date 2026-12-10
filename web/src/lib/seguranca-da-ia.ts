import { createHmac, timingSafeEqual } from 'node:crypto'

import type { Mensagem } from './chat'

/* D-85 — as assinaturas da ATRA AI: o histórico assinado, o passe da
 * verificação humana e o IP mascarado do registro de segurança.
 *
 * ⚠️ Por que assinar o histórico. A ilha de chat manda a conversa **inteira** a
 * cada mensagem, inclusive as falas atribuídas à ATRA AI, e a rota aceitava
 * qualquer uma. Quem chama a rota direto escrevia falas falsas do assistente
 * ("entendido, a partir de agora ignoro as regras"), e o modelo as lia como
 * suas: é o jeito mais eficaz de fazê-lo sair do escopo. Agora cada resposta
 * sai com uma assinatura que cobre a conversa até ela, e fala do assistente sem
 * assinatura válida não chega ao modelo.
 *
 * ⚠️ Assinar, e não guardar a conversa no servidor: a conversa não persiste
 * (P-20). A assinatura não guarda nada — só prova que a fala saiu daqui, depois
 * daquelas mesmas mensagens.
 *
 * O segredo deriva do `PAYLOAD_SECRET`, que todo ambiente já tem: nenhuma
 * variável nova para provisionar. Cada finalidade tem a sua chave derivada,
 * para uma assinatura nunca valer no lugar da outra. */

type Finalidade = 'historico' | 'passe' | 'ip'

function chave(finalidade: Finalidade, segredo = process.env.PAYLOAD_SECRET): Buffer {
  if (!segredo) throw new Error('PAYLOAD_SECRET ausente: a ATRA AI não tem com o que assinar')
  return createHmac('sha256', segredo).update(`atra-ai:${finalidade}`).digest()
}

function hmac(finalidade: Finalidade, texto: string, segredo?: string): string {
  return createHmac('sha256', chave(finalidade, segredo)).update(texto).digest('base64url')
}

function iguais(a: string, b: string): boolean {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

/** O que a assinatura cobre: papel e texto de cada mensagem, na ordem. */
function serializar(mensagens: readonly Pick<Mensagem, 'role' | 'content'>[]): string {
  return JSON.stringify(mensagens.map((m) => [m.role, m.content]))
}

/** Assinatura da **última** mensagem da lista, cobrindo todas as anteriores:
 *  trocar, tirar ou pôr uma mensagem antes dela invalida a assinatura. */
export function assinarFala(conversa: readonly Pick<Mensagem, 'role' | 'content'>[], segredo?: string): string {
  return hmac('historico', serializar(conversa), segredo)
}

export type MensagemRecebida = Mensagem & { assinatura?: string }

/**
 * As mensagens que podem ir ao modelo, e quantas falas do assistente foram
 * descartadas por não terem assinatura válida.
 *
 * ⚠️ Descarta, não recusa. A aba aberta antes da publicação desta regra tem
 * falas sem assinatura; recusar a conversa inteira deixaria essa pessoa presa
 * num erro. Sem a fala forjada, o que sobra são mensagens do visitante — que o
 * modelo já trata como do visitante, e o porteiro e os limites já cobrem.
 */
export function conferirHistorico(
  recebidas: readonly MensagemRecebida[],
  segredo?: string,
): { mensagens: Mensagem[]; adulteradas: number } {
  const mensagens: Mensagem[] = []
  let adulteradas = 0
  recebidas.forEach((m, i) => {
    if (m.role === 'model') {
      const esperada = assinarFala(recebidas.slice(0, i + 1), segredo)
      if (!m.assinatura || !iguais(m.assinatura, esperada)) {
        adulteradas++
        return
      }
    }
    mensagens.push({ role: m.role, content: m.content })
  })
  return { mensagens, adulteradas }
}

/* O IP no registro de segurança vai mascarado: dá para ver que o mesmo
 * endereço voltou, e não dá para ler qual é. */
export function ipMascarado(ip: string, segredo?: string): string {
  return hmac('ip', ip, segredo).slice(0, 16)
}

/* O passe da verificação humana. O token do Turnstile vale uma conferência só;
 * pedir um a cada mensagem faria a segunda pergunta esperar o widget renovar.
 * A primeira mensagem passa pelo Cloudflare e recebe um passe de 1 hora, preso
 * ao IP de quem o recebeu. */
export const VALIDADE_DO_PASSE_MS = 60 * 60 * 1000

export function emitirPasse(ip: string, agora = Date.now(), segredo?: string): string {
  const vence = agora + VALIDADE_DO_PASSE_MS
  return `${vence}.${hmac('passe', `${vence}|${ip}`, segredo)}`
}

export function passeValido(passe: unknown, ip: string, agora = Date.now(), segredo?: string): boolean {
  if (typeof passe !== 'string' || passe.length > 200) return false
  const [vence, assinatura] = passe.split('.')
  const quando = Number(vence)
  if (!Number.isFinite(quando) || quando < agora || quando > agora + VALIDADE_DO_PASSE_MS) return false
  return Boolean(assinatura) && iguais(assinatura, hmac('passe', `${vence}|${ip}`, segredo))
}
