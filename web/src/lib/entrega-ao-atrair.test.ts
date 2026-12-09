import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/s3-privado', () => ({ lerDoPrivado: vi.fn() }))

const { MAX_TENTATIVAS, montarCandidatura, registroDaEntrega, versaoDoAviso } = await import('./entrega-ao-atrair')

/* D-84 — o que vai ao ATRAIR e o que fica gravado depois de cada tentativa. */

const cadastro = {
  id: 1,
  kind: 'talent-pool',
  email: 'Maria@Exemplo.com',
  name: 'Maria da Silva',
  phone: '+5511999998888',
  talent: {
    linkedin: 'https://www.linkedin.com/in/maria',
    area: 'Engenharia de Dados',
    seniority: 'Pleno',
    message: 'Olá',
    cpf: '123.456.789-09',
    rg: '12.345.678-9',
    birthDate: '1990-05-17',
    maritalStatus: 'Solteiro(a)',
    privacyNotice: 'Aviso.',
    consentAt: '2026-12-09T21:00:00.000Z',
    address: {
      cep: '01310-100',
      street: 'Avenida Paulista',
      number: '1000',
      complement: null,
      district: 'Bela Vista',
      city: 'São Paulo',
      state: 'SP',
    },
  },
}
const cv = { nome: 'maria.pdf', mimetype: 'application/pdf', conteudo: Buffer.from('%PDF') }

describe('montarCandidatura', () => {
  it('monta o corpo do contrato, com o currículo em base64 e o aceite', () => {
    const r = montarCandidatura(cadastro, cv)
    expect(r).toEqual({
      ok: true,
      candidatura: {
        formulario: 'completo',
        name: 'Maria da Silva',
        email: 'maria@exemplo.com',
        phone: '+5511999998888',
        linkedinUrl: 'https://www.linkedin.com/in/maria',
        area: 'Engenharia de Dados',
        senioridade: 'Pleno',
        source: 'Página de carreiras — Banco de Talentos',
        mensagem: 'Olá',
        cpf: '123.456.789-09',
        rg: '12.345.678-9',
        dataDeNascimento: '1990-05-17',
        estadoCivil: 'Solteiro(a)',
        cep: '01310-100',
        logradouro: 'Avenida Paulista',
        numero: '1000',
        bairro: 'Bela Vista',
        city: 'São Paulo',
        state: 'SP',
        curriculoAnexado: { name: 'maria.pdf', type: 'application/pdf', base64: Buffer.from('%PDF').toString('base64') },
        consentimento: { versao: versaoDoAviso('Aviso.'), aceitoEm: '2026-12-09T21:00:00.000Z' },
      },
    })
  })

  it('cadastro de antes do formulário completo não vai — e diz o que falta', () => {
    const r = montarCandidatura({ ...cadastro, talent: { linkedin: 'x' } }, null)
    expect(r).toMatchObject({ ok: false, motivo: expect.stringContaining('CPF') })
    expect(r.ok || r.motivo).toContain('currículo')
  })
})

describe('registroDaEntrega', () => {
  const agora = new Date('2026-12-09T21:00:00Z')

  it('entregue: guarda o id e para de tentar', () => {
    expect(registroDaEntrega({ estado: 'entregue', id: 'abc' }, 0, agora)).toEqual({
      applicantId: 'abc',
      syncedAt: agora.toISOString(),
      error: null,
      attempts: 1,
      nextAttemptAt: null,
    })
  })

  it('inerte: não conta tentativa e volta na próxima varredura', () => {
    const r = registroDaEntrega({ estado: 'inerte', motivo: 'desligado' }, 2, agora)
    expect(r).toMatchObject({ attempts: 2, error: 'desligado', nextAttemptAt: '2026-12-09T21:10:00.000Z' })
  })

  it('recusada: não repete sozinho', () => {
    expect(registroDaEntrega({ estado: 'recusada', motivo: 'ATRAIR recusou: CPF' }, 0, agora)).toMatchObject({
      nextAttemptAt: null,
      attempts: 1,
      error: expect.stringContaining('edite este envio'),
    })
  })

  it('falhou: espera dobra a cada tentativa, respeita o Retry-After e desiste no limite', () => {
    expect(registroDaEntrega({ estado: 'falhou', motivo: '502' }, 0, agora).nextAttemptAt).toBe('2026-12-09T21:10:00.000Z')
    expect(registroDaEntrega({ estado: 'falhou', motivo: '502' }, 2, agora).nextAttemptAt).toBe('2026-12-09T21:40:00.000Z')
    expect(
      registroDaEntrega({ estado: 'falhou', motivo: '429', esperarSegundos: 3600 }, 0, agora).nextAttemptAt,
    ).toBe('2026-12-09T22:00:00.000Z')
    expect(registroDaEntrega({ estado: 'falhou', motivo: '502' }, MAX_TENTATIVAS - 1, agora)).toMatchObject({
      nextAttemptAt: null,
      error: expect.stringContaining('Desistiu'),
    })
  })
})
