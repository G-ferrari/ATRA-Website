import { describe, expect, it } from 'vitest'

import { LIMIAR_DO_AVISO_POR_HORA, novoEstado, triar } from './registro-de-seguranca-da-ia'

describe('triagem do registro de segurança (D-85)', () => {
  it('grava uma linha por IP e tipo a cada 10 minutos', () => {
    const s = novoEstado()
    const t0 = 1_800_000_000_000
    expect(triar({ tipo: 'rate-limit', ipMascarado: 'a' }, t0, s).gravar).toBe(true)
    expect(triar({ tipo: 'rate-limit', ipMascarado: 'a' }, t0 + 60_000, s).gravar).toBe(false)
    expect(triar({ tipo: 'off-topic', ipMascarado: 'a' }, t0 + 60_000, s).gravar).toBe(true)
    expect(triar({ tipo: 'rate-limit', ipMascarado: 'b' }, t0 + 60_000, s).gravar).toBe(true)
    expect(triar({ tipo: 'rate-limit', ipMascarado: 'a' }, t0 + 10 * 60_000, s).gravar).toBe(true)
  })

  it('avisa uma vez por hora quando os bloqueios passam do limiar', () => {
    const s = novoEstado()
    const t0 = 1_800_000_000_000
    const avisos = Array.from({ length: LIMIAR_DO_AVISO_POR_HORA * 2 }, (_, i) =>
      triar({ tipo: 'rate-limit', ipMascarado: `ip${i}` }, t0 + i * 1000, s).avisar,
    )
    expect(avisos.filter(Boolean)).toHaveLength(1)
    expect(avisos.indexOf(true)).toBe(LIMIAR_DO_AVISO_POR_HORA - 1)
  })
})
