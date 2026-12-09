import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./rastreamento', () => ({ lerRastreamento: vi.fn() }))

const { conferirHumano } = await import('./verificacao-humana')
const { lerRastreamento } = await import('./rastreamento')

/* O que estes testes protegem (D-83): a verificação só existe com as duas
 * chaves — com meia configuração ela derrubaria todo formulário —, e o
 * Cloudflare fora do ar não pode custar um lead de verdade. */

const CHAVES = { segredo: 'segredo-de-teste', chaveDoSite: '1x00000000000000000000AA' }
const responde = (corpo: unknown, status = 200) =>
  vi.fn(async () => new Response(JSON.stringify(corpo), { status })) as unknown as typeof fetch

beforeEach(() => {
  vi.mocked(lerRastreamento).mockReset()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('conferirHumano', () => {
  it('sem a chave secreta não exige nada, nem lê o admin', async () => {
    expect(await conferirHumano(null, '1.2.3.4', { segredo: '' })).toEqual({ ok: true, motivo: 'desligada' })
    expect(lerRastreamento).not.toHaveBeenCalled()
  })

  it('com a secreta e sem a chave do site no admin, também não', async () => {
    vi.mocked(lerRastreamento).mockResolvedValue({
      gtmId: null,
      lushaSiteId: null,
      rdStationLoaderId: null,
      turnstileSiteKey: null,
    })
    expect(await conferirHumano(null, '1.2.3.4', { segredo: 'x' })).toEqual({ ok: true, motivo: 'desligada' })
  })

  it('ligada, envio sem token é recusado sem perguntar ao Cloudflare', async () => {
    const buscar = responde({ success: true })
    expect(await conferirHumano('', '1.2.3.4', { ...CHAVES, buscar })).toEqual({ ok: false, motivo: 'sem-token' })
    expect(await conferirHumano(new File([], 'x'), '1.2.3.4', { ...CHAVES, buscar })).toEqual({
      ok: false,
      motivo: 'sem-token',
    })
    expect(buscar).not.toHaveBeenCalled()
  })

  it('manda segredo, token e IP, e aceita o que o Cloudflare aprovar', async () => {
    const buscar = responde({ success: true })
    expect(await conferirHumano('token-bom', '1.2.3.4', { ...CHAVES, buscar })).toEqual({ ok: true })
    const [, pedido] = vi.mocked(buscar).mock.calls[0]
    const corpo = new URLSearchParams(String(pedido?.body))
    expect(corpo.get('secret')).toBe('segredo-de-teste')
    expect(corpo.get('response')).toBe('token-bom')
    expect(corpo.get('remoteip')).toBe('1.2.3.4')
  })

  it('não manda IP que não se sabe', async () => {
    const buscar = responde({ success: true })
    await conferirHumano('t', 'desconhecido', { ...CHAVES, buscar })
    const corpo = new URLSearchParams(String(vi.mocked(buscar).mock.calls[0][1]?.body))
    expect(corpo.has('remoteip')).toBe(false)
  })

  it('recusa o que o Cloudflare recusar', async () => {
    const buscar = responde({ success: false, 'error-codes': ['invalid-input-response'] })
    expect(await conferirHumano('token-ruim', '1.2.3.4', { ...CHAVES, buscar })).toEqual({
      ok: false,
      motivo: 'recusado',
    })
  })

  it('Cloudflare fora do ar deixa passar, com erro HTTP ou sem rede', async () => {
    expect(await conferirHumano('t', '1.2.3.4', { ...CHAVES, buscar: responde({}, 503) })).toEqual({
      ok: true,
      motivo: 'cloudflare-indisponivel',
    })
    const semRede = vi.fn(async () => {
      throw new TypeError('fetch failed')
    }) as unknown as typeof fetch
    expect(await conferirHumano('t', '1.2.3.4', { ...CHAVES, buscar: semRede })).toEqual({
      ok: true,
      motivo: 'cloudflare-indisponivel',
    })
  })
})
