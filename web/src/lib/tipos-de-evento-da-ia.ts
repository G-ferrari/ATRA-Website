/* D-85 — os tipos do registro de segurança da ATRA AI. Arquivo à parte porque
 * a collection os importa, e o config do Payload não deve puxar o código que
 * grava (Sentry, Local API). */

export const TIPOS_DE_EVENTO = [
  { valor: 'rate-limit', rotulo: { pt: 'Limite por IP atingido', en: 'Per-IP limit reached' } },
  { valor: 'daily-cap', rotulo: { pt: 'Teto diário atingido', en: 'Daily cap reached' } },
  { valor: 'human-check', rotulo: { pt: 'Verificação humana recusada', en: 'Human check refused' } },
  { valor: 'forged-history', rotulo: { pt: 'Histórico adulterado', en: 'Forged history' } },
  { valor: 'off-topic', rotulo: { pt: 'Assunto fora do site', en: 'Off-topic' } },
  { valor: 'invalid-request', rotulo: { pt: 'Pedido malformado', en: 'Malformed request' } },
  { valor: 'model-error', rotulo: { pt: 'Falha do Gemini', en: 'Gemini failure' } },
] as const

export type TipoDeEvento = (typeof TIPOS_DE_EVENTO)[number]['valor']
