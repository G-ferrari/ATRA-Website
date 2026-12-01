import { describe, expect, it } from 'vitest'

import { telefoneE164 } from './telefone'

describe('telefoneE164', () => {
  it.each([
    ['(11) 99999-8888', '+5511999998888'],
    ['11 99999 8888', '+5511999998888'],
    ['11999998888', '+5511999998888'],
    ['(11) 3333-4444', '+551133334444'],
    ['011 99999-8888', '+5511999998888'],
    ['55 11 99999-8888', '+5511999998888'],
    ['+55 (11) 99999-8888', '+5511999998888'],
    ['+5511999998888', '+5511999998888'],
    ['0055 11 99999-8888', '+5511999998888'],
    ['+1 (212) 555-1234', '+12125551234'],
    ['+351 912 345 678', '+351912345678'],
  ])('%s → %s', (digitado, esperado) => {
    expect(telefoneE164(digitado)).toBe(esperado)
  })

  it('devolve vazio para campo vazio', () => {
    expect(telefoneE164('   ')).toBe('')
  })

  /* Sem DDD não há como saber de onde é: inventar seria gravar o telefone de
   * outra pessoa. */
  it.each(['99999-8888', '3333-4444', 'não tenho', '+12', '1234567890123456'])('deixa %s como veio', (digitado) => {
    expect(telefoneE164(digitado)).toBe(digitado)
  })
})
