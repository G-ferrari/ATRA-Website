import { describe, expect, it } from 'vitest'

import { cepValido, cpfValido, lerRespostaDoViaCep, mascaraDoCpf, nascimentoValido, rgValido } from './dados-pessoais'

/* D-84 — as regras do ATRAIR, repetidas aqui para o candidato ver o erro no
   passo certo em vez de o envio ficar preso no admin com um 400. */

describe('cpfValido', () => {
  it('aceita com ou sem pontuação, e devolve formatado', () => {
    expect(cpfValido('12345678909')).toBe('123.456.789-09')
    expect(cpfValido(' 123.456.789-09 ')).toBe('123.456.789-09')
  })
  it('recusa dígito errado, tamanho errado e os repetidos', () => {
    expect(cpfValido('123.456.789-00')).toBeUndefined()
    expect(cpfValido('1234567890')).toBeUndefined()
    expect(cpfValido('000.000.000-00')).toBeUndefined()
    expect(cpfValido('111.111.111-11')).toBeUndefined()
  })
  it('a máscara pontua até onde há dígitos', () => {
    expect(mascaraDoCpf('1234')).toBe('123.4')
    expect(mascaraDoCpf('123456789091234')).toBe('123.456.789-09')
  })
})

describe('rgValido', () => {
  it('pede ao menos 4 letras ou números, sem formato por estado', () => {
    expect(rgValido('12.345.678-X')).toBe('12.345.678-X')
    expect(rgValido('MG-12.345')).toBe('MG-12.345')
    expect(rgValido('1-2.3')).toBeUndefined()
  })
})

describe('nascimentoValido', () => {
  const hoje = new Date('2026-12-09T12:00:00Z')
  it('aceita AAAA-MM-DD e DD/MM/AAAA', () => {
    expect(nascimentoValido('1990-05-17', hoje)).toBe('1990-05-17')
    expect(nascimentoValido('17/05/1990', hoje)).toBe('1990-05-17')
  })
  it('recusa data que não existe', () => {
    expect(nascimentoValido('1990-02-31', hoje)).toBeUndefined()
  })
  it('entre 14 e 100 anos, contando o aniversário', () => {
    expect(nascimentoValido('2012-12-09', hoje)).toBe('2012-12-09')
    expect(nascimentoValido('2012-12-10', hoje)).toBeUndefined()
    expect(nascimentoValido('1926-12-09', hoje)).toBe('1926-12-09')
    expect(nascimentoValido('1925-12-09', hoje)).toBeUndefined()
  })
})

describe('CEP e ViaCEP', () => {
  it('cepValido pede 8 dígitos e formata', () => {
    expect(cepValido('01310100')).toBe('01310-100')
    expect(cepValido('0131010')).toBeUndefined()
  })
  it('lê a resposta do ViaCEP e recusa o "erro"', () => {
    expect(
      lerRespostaDoViaCep({ logradouro: 'Avenida Paulista', bairro: 'Bela Vista', localidade: 'São Paulo', uf: 'SP' }),
    ).toEqual({ logradouro: 'Avenida Paulista', bairro: 'Bela Vista', cidade: 'São Paulo', uf: 'SP' })
    expect(lerRespostaDoViaCep({ erro: true })).toBeNull()
    expect(lerRespostaDoViaCep({ localidade: 'X', uf: 'ZZ' })).toBeNull()
  })
})
