import { beforeEach, describe, expect, it, vi } from 'vitest'

/* Task 045 — quem avisa o time a cada contato e cadastro no banco de talentos.
 * Decidido em 15/10: quando o RD aceita o lead, quem avisa é a automação do RD
 * (como no site atual); quando não aceita, o site manda o aviso dele. Banco,
 * e-mail, contato, integrações e cabeçalhos são simulados; o anti-spam roda de
 * verdade. O RD em si está no gancho (`hooks/sincronizar-rd.ts`), que aqui
 * aparece só pelo resultado que ele deixou gravado (`rd.syncedAt`). */

const payload = { create: vi.fn(), findByID: vi.fn(), update: vi.fn(), find: vi.fn() }
const enviarAviso = vi.fn()
const getPayload = vi.fn()
const lerContato = vi.fn()
const lerIntegracaoAtrair = vi.fn()

vi.mock('next/headers', () => ({ headers: async () => new Headers({ 'x-real-ip': '203.0.113.7' }) }))
vi.mock('@/lib/payload', () => ({ getPayload: () => getPayload() }))
vi.mock('@/lib/email', () => ({ enviarAviso: (...a: unknown[]) => enviarAviso(...a) }))
vi.mock('@/lib/contato', () => ({ lerContato: () => lerContato() }))
vi.mock('@/lib/integracoes', () => ({ lerIntegracaoAtrair: () => lerIntegracaoAtrair() }))
const entregarCadastroAoAtrair = vi.fn()
vi.mock('@/lib/entrega-ao-atrair', () => ({ entregarCadastroAoAtrair: (...a: unknown[]) => entregarCadastroAoAtrair(...a) }))
vi.mock('@/lib/anti-spam', async (original) => ({
  ...(await original<typeof import('@/lib/anti-spam')>()),
  excedeuPorIp: () => false,
}))

const { enviarFormulario } = await import('./formularios')

const PDF = () => new File([Buffer.from('%PDF-1.4\nxref\ntrailer<<>>\n%%EOF\n')], 'cv.pdf', { type: 'application/pdf' })
const form = (campos: Record<string, string>, cv: File | null = PDF()) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(campos)) f.set(k, v)
  if (campos.kind === 'talent-pool' && cv) f.set('cv', cv)
  return f
}
const contato = () => form({ kind: 'contact', email: 'lead@empresa.com.br', name: 'Maria', message: 'Oi' })
/* D-84: o Banco de Talentos completo, com tudo o que os 4 passos pedem. */
const COMPLETO = {
  phone: '(11) 99999-8888',
  cpf: '123.456.789-09',
  rg: '12.345.678-9',
  birthDate: '1990-05-17',
  maritalStatus: 'Solteiro(a)',
  cep: '01310100',
  street: 'Avenida Paulista',
  number: '1000',
  complement: 'apto 52',
  district: 'Bela Vista',
  city: 'São Paulo',
  state: 'SP',
  message: 'Quero trabalhar com dados.',
  consent: '1',
}
const talento = (extra: Record<string, string> = {}) =>
  form({
    kind: 'talent-pool',
    email: 'cand@exemplo.com',
    name: 'Ana',
    area: 'Data Engineering',
    linkedin: 'linkedin.com/in/ana',
    ...COMPLETO,
    ...extra,
  })

/** Os dados do cadastro gravado em form-submissions (no banco de talentos, o
 *  currículo é gravado antes, em private-files). */
const cadastroGravado = () => payload.create.mock.calls.find((c) => c[0].collection === 'form-submissions')![0].data

/** O que o gancho do RD deixou gravado no documento. */
const rdGravou = (rd: Record<string, unknown> | null) => payload.findByID.mockResolvedValue({ id: 501, rd })

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  getPayload.mockResolvedValue(payload)
  payload.create.mockResolvedValue({ id: 501 })
  payload.update.mockResolvedValue({})
  enviarAviso.mockResolvedValue(true)
  lerContato.mockResolvedValue({
    email: 'negocios@atra.com.br',
    destinos: { contato: null, consultores: null, diagnostico: null, carreiras: 'rh@atra.com.br', chat: null },
    avisoDoBancoDeTalentos: 'Aviso de teste.',
  })
  lerIntegracaoAtrair.mockResolvedValue({ endpoint: null, vagas: false, bancoDeTalentos: false })
  rdGravou(null)
})

describe('aviso ao time (task 045)', () => {
  it('RD aceitou o contato → o site não manda aviso (quem avisa é o RD)', async () => {
    rdGravou({ syncedAt: '2026-10-16T12:00:00Z', eventUuid: 'uuid-1', error: null })
    expect(await enviarFormulario(contato())).toEqual({ ok: true })
    /* Relê o documento que acabou de gravar, e só o `rd`. */
    expect(payload.findByID).toHaveBeenCalledWith(
      expect.objectContaining({ collection: 'form-submissions', id: 501, select: { rd: true } }),
    )
    expect(enviarAviso).not.toHaveBeenCalled()
    expect(payload.update).not.toHaveBeenCalled()
    /* O `find` por e-mail, que podia marcar um envio antigo, saiu. */
    expect(payload.find).not.toHaveBeenCalled()
  })

  it.each([
    ['chave ausente ou integração desligada', null],
    ['RD recusou', { syncedAt: null, error: 'RD Station respondeu 400' }],
    ['rede caiu', { syncedAt: null, error: 'fetch failed' }],
  ])('RD não aceitou (%s) → o site manda um aviso e marca notified pelo id', async (_, rd) => {
    rdGravou(rd)
    expect(await enviarFormulario(contato())).toEqual({ ok: true })
    expect(enviarAviso).toHaveBeenCalledTimes(1)
    expect(enviarAviso).toHaveBeenCalledWith(expect.objectContaining({ para: 'negocios@atra.com.br' }))
    /* ⚠️ Sem o gancho do RD: o site já avisou, e uma nova tentativa que
       passasse faria o RD avisar também. */
    expect(payload.update).toHaveBeenCalledWith({
      collection: 'form-submissions',
      id: 501,
      data: { notified: true },
      context: { skipRdSync: true, skipAtrairSync: true },
    })
  })

  it('falha ao marcar o aviso como enviado não vira erro para o visitante', async () => {
    payload.update.mockRejectedValue(new Error('banco piscou'))
    expect(await enviarFormulario(contato())).toEqual({ ok: true })
    expect(enviarAviso).toHaveBeenCalledTimes(1)
  })

  /* D-84: no Banco de Talentos o RD fala com o candidato, não com o RH — o
     aviso ao RH sai do site mesmo com o RD tendo aceitado. */
  it('banco de talentos: o aviso vai ao RH sempre, aceito pelo RD ou não', async () => {
    await enviarFormulario(talento())
    expect(enviarAviso).toHaveBeenCalledWith(expect.objectContaining({ para: 'rh@atra.com.br' }))

    vi.clearAllMocks()
    getPayload.mockResolvedValue(payload)
    payload.create.mockResolvedValue({ id: 502 })
    payload.update.mockResolvedValue({})
    enviarAviso.mockResolvedValue(true)
    rdGravou({ syncedAt: '2026-10-16T12:00:00Z' })
    await enviarFormulario(talento())
    expect(enviarAviso).toHaveBeenCalledWith(expect.objectContaining({ para: 'rh@atra.com.br' }))
  })

  it('não conseguir reler o resultado do RD conta como "não aceitou": avisa', async () => {
    payload.findByID.mockRejectedValue(new Error('banco fora'))
    expect(await enviarFormulario(contato())).toEqual({ ok: true })
    expect(enviarAviso).toHaveBeenCalledTimes(1)
  })

  it('falha do aviso não derruba o envio e deixa notified falso', async () => {
    enviarAviso.mockResolvedValue(false)
    expect(await enviarFormulario(contato())).toEqual({ ok: true })
    expect(payload.update).not.toHaveBeenCalled()
  })

  /* D-64 (16/10): a inscrição vale no envio. `confirmedAt` carimbado no
     `create` é o que deixa o gancho levá-la ao RD na hora; e-mail nenhum sai,
     nem a confirmação ao visitante nem aviso ao time. */
  it('newsletter: grava já confirmada, sem token, e não manda e-mail nenhum', async () => {
    const antes = Date.now()
    expect(await enviarFormulario(form({ kind: 'newsletter', email: 'leitor@exemplo.com' }))).toEqual({ ok: true })
    const data = cadastroGravado()
    expect(data).toMatchObject({ kind: 'newsletter', email: 'leitor@exemplo.com' })
    expect(Date.parse(data.confirmedAt)).toBeGreaterThanOrEqual(antes)
    expect(data).not.toHaveProperty('confirmationToken')
    expect(enviarAviso).not.toHaveBeenCalled()
    expect(payload.find).not.toHaveBeenCalled()
    expect(payload.findByID).not.toHaveBeenCalled()
    expect(payload.update).not.toHaveBeenCalled()
  })
})

/* Gravado o lead, a resposta é sucesso, aconteça o que acontecer: erro ali faz
 * o visitante reenviar, e o comercial recebe duplicata. */
describe('depois de gravar, é sucesso', () => {
  /* ⚠️ `lerContato` ficava fora de qualquer `try`: o banco falhando aqui
     derrubava a resposta com o lead já salvo. */
  it('falha ao ler o contato depois de gravar: continua sucesso', async () => {
    lerContato.mockRejectedValue(new Error('banco caiu'))
    expect(await enviarFormulario(contato())).toEqual({ ok: true })
    expect(payload.create).toHaveBeenCalledTimes(1)
    expect(enviarAviso).not.toHaveBeenCalled()
    expect(payload.update).not.toHaveBeenCalled()
  })

  /* D-84: a entrega ao ATRAIR é depois de gravar, e falhar nela não cala o
     aviso ao RH nem vira erro para o candidato. */
  it('banco de talentos: entrega ao ATRAIR que lança não impede o aviso', async () => {
    entregarCadastroAoAtrair.mockRejectedValue(new Error('bucket caiu'))
    expect(await enviarFormulario(talento())).toEqual({ ok: true })
    expect(enviarAviso).toHaveBeenCalledWith(expect.objectContaining({ para: 'rh@atra.com.br' }))
  })

  it('banco de talentos: entrega ao ATRAIR com o cadastro gravado e o currículo da memória', async () => {
    payload.create.mockImplementation(async ({ collection }) =>
      collection === 'private-files' ? { id: 77, filename: 'cv-1.pdf' } : { id: 501, kind: 'talent-pool' },
    )
    await enviarFormulario(talento())
    expect(entregarCadastroAoAtrair).toHaveBeenCalledWith(payload, { id: 501, kind: 'talent-pool' }, {
      cv: expect.objectContaining({ nome: expect.stringMatching(/\.pdf$/), mimetype: 'application/pdf' }),
    })
  })

  it('o log da falha depois de gravar não leva o que o visitante digitou', async () => {
    /* O formato do erro do Drizzle: a mensagem carrega os `params` da consulta. */
    lerContato.mockRejectedValue(
      Object.assign(new Error('Failed query: … params: lead@empresa.com.br,Maria'), { cause: { code: '57P01' } }),
    )
    await enviarFormulario(contato())
    expect(console.error).toHaveBeenCalledWith('[formulario] lead 501 gravado, mas o aviso falhou:', '57P01')
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain('lead@empresa.com.br')
  })

  it('falha ao GRAVAR: aí sim é erro — e o log também não leva o e-mail', async () => {
    payload.create.mockRejectedValue(
      Object.assign(new Error('Failed query: insert … params: lead@empresa.com.br,Maria'), { cause: { code: '22021' } }),
    )
    expect(await enviarFormulario(contato())).toEqual({ ok: false, erro: expect.any(String) })
    expect(enviarAviso).not.toHaveBeenCalled()
    expect(console.error).toHaveBeenCalledWith('[formulario] não gravou:', '22021')
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain('lead@empresa.com.br')
  })
})

describe('banco de talentos — o que é gravado (D-62, D-67)', () => {
  it('grava a área em português e a cópia do aviso que estava valendo (Contato → Candidaturas)', async () => {
    await enviarFormulario(talento())
    expect(cadastroGravado().talent).toMatchObject({
      area: 'Engenharia de Dados',
      privacyNotice: 'Aviso de teste.',
    })
  })

  it('valor fora da lista não é gravado no perfil', async () => {
    await enviarFormulario(
      talento({ area: 'texto livre forjado' }),
    )
    expect(cadastroGravado().talent.area).toBeUndefined()
  })

  it('grava o LinkedIn normalizado, e é ele que vai na mensagem do aviso', async () => {
    await enviarFormulario(talento())
    const data = cadastroGravado()
    expect(data.talent.linkedin).toBe('https://linkedin.com/in/ana')
    expect(data.message).toContain('LinkedIn: https://linkedin.com/in/ana')
  })

  /* 26/11, pedido do RH: o perfil do LinkedIn é obrigatório. Quem posta sem o
     nosso JavaScript também esbarra aqui, e nada é gravado. */
  it.each([
    ['sem LinkedIn', undefined],
    ['texto que não é endereço', 'me ache no google'],
    ['endereço que não é do LinkedIn', 'https://github.com/c'],
    ['página de empresa', 'https://www.linkedin.com/company/atra'],
  ])('%s → erro, e nada é gravado', async (_, linkedin) => {
    const campos: Record<string, string> = { kind: 'talent-pool', email: 'c@x.com', name: 'C' }
    if (linkedin) campos.linkedin = linkedin
    expect(await enviarFormulario(form(campos))).toEqual({ ok: false, erro: expect.stringContaining('LinkedIn') })
    expect(payload.create).not.toHaveBeenCalled()
    expect(enviarAviso).not.toHaveBeenCalled()
  })

  it('grava o currículo em Arquivos privados e liga ao cadastro', async () => {
    payload.create.mockImplementation(async ({ collection }) => ({ id: collection === 'private-files' ? 77 : 501 }))
    expect(await enviarFormulario(talento())).toEqual({ ok: true })
    const [arquivo, cadastro] = payload.create.mock.calls.map((c) => c[0])
    expect(arquivo).toMatchObject({ collection: 'private-files', data: { kind: 'cv' }, file: { mimetype: 'application/pdf' } })
    expect(cadastro).toMatchObject({ collection: 'form-submissions', data: { kind: 'talent-pool', cv: 77 } })
    expect(enviarAviso).toHaveBeenCalledWith(expect.objectContaining({ texto: expect.stringContaining('currículo está no admin') }))
  })

  /* 26/11: o currículo também é obrigatório. */
  it.each([
    ['sem currículo', null, 'Anexe'],
    ['imagem no lugar do currículo', new File([new Uint8Array([0x89, 0x50])], 'cv.png'), 'PDF ou um documento do Word'],
    ['executável renomeado', new File([new Uint8Array([0x4d, 0x5a, 0, 0])], 'cv.pdf'), 'PDF ou um documento do Word'],
  ])('%s → erro, e nada é gravado', async (_, cv, mensagem) => {
    const f = form({ kind: 'talent-pool', email: 'c@x.com', name: 'C', linkedin: 'linkedin.com/in/c', ...COMPLETO }, cv)
    expect(await enviarFormulario(f)).toEqual({ ok: false, erro: expect.stringContaining(mensagem) })
    expect(payload.create).not.toHaveBeenCalled()
  })

  /* D-84 (09/12): os dados pessoais e o endereço, gravados no cadastro — e
     nunca na mensagem que vai no e-mail de aviso. */
  it('grava CPF, RG, nascimento, estado civil, endereço e o aceite no cadastro', async () => {
    expect(await enviarFormulario(talento())).toEqual({ ok: true })
    const data = cadastroGravado()
    expect(data.phone).toBe('+5511999998888')
    expect(data.talent).toMatchObject({
      cpf: '123.456.789-09',
      rg: '12.345.678-9',
      birthDate: '1990-05-17',
      maritalStatus: 'Solteiro(a)',
      message: 'Quero trabalhar com dados.',
      address: { cep: '01310-100', street: 'Avenida Paulista', number: '1000', complement: 'apto 52', district: 'Bela Vista', city: 'São Paulo', state: 'SP' },
      consentAt: expect.any(String),
    })
    const aviso = vi.mocked(enviarAviso).mock.calls[0][0].texto as string
    for (const sensivel of ['123.456.789-09', '12.345.678-9', '1990-05-17', 'Paulista', '01310']) {
      expect(data.message).not.toContain(sensivel)
      expect(aviso).not.toContain(sensivel)
    }
    expect(data.message).toContain('Cidade: São Paulo/SP')
  })

  it.each([
    ['CPF com dígito errado', { cpf: '123.456.789-00' }, 'CPF'],
    ['CPF repetido', { cpf: '111.111.111-11' }, 'CPF'],
    ['sem telefone', { phone: '' }, 'telefone'],
    ['sem RG', { rg: '12' }, 'RG'],
    ['menor de 14 anos', { birthDate: '2020-01-01' }, 'nascimento'],
    ['estado civil fora da lista', { maritalStatus: 'Enrolado' }, 'estado civil'],
    ['CEP curto', { cep: '0131' }, 'CEP'],
    ['sem número', { number: '' }, 'número'],
    ['UF inexistente', { state: 'XX' }, 'UF'],
    ['sem o aceite', { consent: '' }, 'aviso de privacidade'],
  ])('%s → erro, e nada é gravado', async (_, extra, mensagem) => {
    const f = talento(extra)
    if (!extra[Object.keys(extra)[0] as keyof typeof extra]) f.delete(Object.keys(extra)[0])
    expect(await enviarFormulario(f)).toEqual({ ok: false, erro: expect.stringContaining(mensagem) })
    expect(payload.create).not.toHaveBeenCalled()
  })

  it('contato não pede LinkedIn nem currículo', async () => {
    expect(await enviarFormulario(contato())).toEqual({ ok: true })
  })
})
