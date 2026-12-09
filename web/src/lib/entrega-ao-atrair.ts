import { createHash } from 'node:crypto'

import type { Payload, PayloadRequest } from 'payload'

import { entregarAoAtrair, motivoDeInercia, type CandidaturaParaAtrair, type ResultadoDaEntrega } from '@/lib/atrair'
import { toIntegracaoAtrair } from '@/lib/mappers/integracao'
import { lerDoPrivado } from '@/lib/s3-privado'
import { telefoneE164 } from '@/lib/telefone'

/* D-84 (09/12) — a entrega de uma candidatura do Banco de Talentos ao ATRAIR,
 * com o resultado gravado no próprio cadastro (grupo `atrair` de
 * `form-submissions`).
 *
 * O site grava primeiro e entrega depois, e a entrega é independente da do RD:
 * um fora do ar não segura o outro, e o candidato nunca vê erro por isso. Três
 * portas chamam a mesma função:
 *
 * 1. a action, logo depois de gravar (com o currículo ainda na memória);
 * 2. a varredura a cada 10 minutos (`lib/agendar-entregas.ts`), para falha
 *    passageira e para o que esperava a integração ser ligada;
 * 3. a edição do cadastro no admin (`hooks/entregar-ao-atrair.ts`), para o que
 *    o ATRAIR recusou e alguém corrigiu.
 *
 * ⚠️ O resultado é gravado com `db.updateOne`, direto no adaptador: sem
 * ganchos (o do RD não dispara de novo, nem o da edição) e, com o `req`, na
 * mesma transação de quem chamou — o mesmo achado da D-62 no gancho do RD. */

/** Quantas vezes tentar sozinho antes de desistir e esperar alguém. */
export const MAX_TENTATIVAS = 8
/** O ritmo da varredura; também a espera de quem está "inerte". */
export const INTERVALO_DA_VARREDURA_MS = 10 * 60 * 1000
/** Mais velho que isto, a varredura não olha: um mês de espera é configuração
 *  esquecida, e então quem destrava é a edição no admin. */
export const JANELA_DA_VARREDURA_DIAS = 30

/** O recorte do cadastro que a entrega lê. Estrutural, para os testes. */
export type CadastroParaAtrair = {
  id: number | string
  kind: string
  email: string
  name?: string | null
  phone?: string | null
  source?: string | null
  cv?: unknown
  talent?: {
    linkedin?: string | null
    area?: string | null
    seniority?: string | null
    message?: string | null
    cpf?: string | null
    rg?: string | null
    birthDate?: string | null
    maritalStatus?: string | null
    privacyNotice?: string | null
    consentAt?: string | null
    address?: {
      cep?: string | null
      street?: string | null
      number?: string | null
      complement?: string | null
      district?: string | null
      city?: string | null
      state?: string | null
    } | null
  } | null
  atrair?: { syncedAt?: string | null; attempts?: number | null } | null
}

export type ArquivoDoCurriculo = { nome: string; mimetype: string; conteudo: Buffer }

/** A versão do aviso que a pessoa aceitou: os 8 primeiros caracteres do hash
 *  do texto que ela leu (copiado no cadastro). Muda quando o RH reescreve o
 *  aviso, e o ATRAIR consegue separar quem aceitou qual. */
export function versaoDoAviso(aviso: string | null | undefined): string {
  const texto = aviso?.trim()
  return texto ? `site-${createHash('sha256').update(texto).digest('hex').slice(0, 8)}` : 'site-sem-aviso'
}

/**
 * O corpo do contrato a partir do cadastro. Pura. `null` com o motivo quando
 * falta algo obrigatório — cadastro de antes de 09/12, ou editado à mão —, e
 * então não adianta chamar o ATRAIR para ouvir o mesmo 400.
 */
export function montarCandidatura(
  doc: CadastroParaAtrair,
  cv: ArquivoDoCurriculo | null,
): { ok: true; candidatura: CandidaturaParaAtrair } | { ok: false; motivo: string } {
  const t = doc.talent ?? {}
  const e = t.address ?? {}
  const v = (x: string | null | undefined) => x?.trim() ?? ''
  const faltando = (
    [
      ['nome', v(doc.name)],
      ['telefone', v(doc.phone)],
      ['LinkedIn', v(t.linkedin)],
      ['CPF', v(t.cpf)],
      ['RG', v(t.rg)],
      ['data de nascimento', v(t.birthDate)],
      ['estado civil', v(t.maritalStatus)],
      ['CEP', v(e.cep)],
      ['logradouro', v(e.street)],
      ['número', v(e.number)],
      ['bairro', v(e.district)],
      ['cidade', v(e.city)],
      ['UF', v(e.state)],
    ] as const
  )
    .filter(([, valor]) => !valor)
    .map(([nome]) => nome)
  if (!cv) (faltando as string[]).push('currículo')
  if (faltando.length) return { ok: false, motivo: `cadastro sem ${faltando.join(', ')}: não vai ao ATRAIR` }

  return {
    ok: true,
    candidatura: {
      formulario: 'completo',
      name: v(doc.name),
      email: doc.email.trim().toLowerCase(),
      /* O contrato pede `+55DDDNUMERO` (PR #206). */
      phone: telefoneE164(v(doc.phone)),
      linkedinUrl: v(t.linkedin),
      ...(v(t.area) && { area: v(t.area) }),
      ...(v(t.seniority) && { senioridade: v(t.seniority) }),
      source: 'Página de carreiras — Banco de Talentos',
      ...(v(t.message) && { mensagem: v(t.message) }),
      cpf: v(t.cpf),
      rg: v(t.rg),
      dataDeNascimento: v(t.birthDate),
      estadoCivil: v(t.maritalStatus),
      cep: v(e.cep),
      logradouro: v(e.street),
      numero: v(e.number),
      ...(v(e.complement) && { complemento: v(e.complement) }),
      bairro: v(e.district),
      city: v(e.city),
      state: v(e.state),
      curriculoAnexado: { name: cv!.nome, type: cv!.mimetype, base64: cv!.conteudo.toString('base64') },
      ...(t.consentAt && { consentimento: { versao: versaoDoAviso(t.privacyNotice), aceitoEm: t.consentAt } }),
    },
  }
}

/** O que gravar no grupo `atrair` depois de uma tentativa. Pura. */
export function registroDaEntrega(
  resultado: ResultadoDaEntrega,
  tentativasAntes: number,
  agora: Date,
): { applicantId?: string | null; syncedAt: string | null; error: string | null; attempts: number; nextAttemptAt: string | null } {
  const depois = (ms: number) => new Date(agora.getTime() + ms).toISOString()
  switch (resultado.estado) {
    case 'entregue':
      return { applicantId: resultado.id, syncedAt: agora.toISOString(), error: null, attempts: tentativasAntes + 1, nextAttemptAt: null }
    case 'inerte':
      /* Nada foi chamado: não conta como tentativa, e a varredura volta a olhar
         no ritmo dela — é assim que ligar a integração destrava a fila. */
      return { syncedAt: null, error: resultado.motivo, attempts: tentativasAntes, nextAttemptAt: depois(INTERVALO_DA_VARREDURA_MS) }
    case 'recusada':
      return {
        syncedAt: null,
        error: `${resultado.motivo}. Corrija e edite este envio para tentar de novo.`,
        attempts: tentativasAntes + 1,
        nextAttemptAt: null,
      }
    case 'falhou': {
      const tentativas = tentativasAntes + 1
      if (tentativas >= MAX_TENTATIVAS) {
        return {
          syncedAt: null,
          error: `${resultado.motivo}. Desistiu depois de ${tentativas} tentativas; edite este envio para tentar de novo.`,
          attempts: tentativas,
          nextAttemptAt: null,
        }
      }
      /* 10 min, 20, 40… até 12 h, ou o `Retry-After` do ATRAIR, o maior. */
      const espera = Math.min(INTERVALO_DA_VARREDURA_MS * 2 ** (tentativas - 1), 12 * 60 * 60 * 1000)
      return {
        syncedAt: null,
        error: resultado.motivo,
        attempts: tentativas,
        nextAttemptAt: depois(Math.max(espera, (resultado.esperarSegundos ?? 0) * 1000)),
      }
    }
  }
}

/** O currículo do cadastro, lido do bucket privado. `null` se não há ou não
 *  deu para ler — e então a entrega fica como falha passageira. */
async function curriculoDoCadastro(payload: Payload, cv: unknown): Promise<ArquivoDoCurriculo | null> {
  const id = typeof cv === 'object' && cv !== null ? (cv as { id?: unknown }).id : cv
  if (typeof id !== 'number' && typeof id !== 'string') return null
  /* Sem o `req` de quem chamou: um `findByID` que falha chama
     `killTransaction(req)`, e desfaria a gravação do cadastro (ver
     `comMaterial` em `hooks/sincronizar-rd.ts`). */
  const arquivo = await payload.findByID({
    collection: 'private-files',
    id,
    depth: 0,
    disableErrors: true,
    select: { filename: true, mimeType: true },
  })
  if (!arquivo?.filename) return null
  return { nome: arquivo.filename, mimetype: arquivo.mimeType ?? 'application/pdf', conteudo: await lerDoPrivado(arquivo.filename) }
}

/**
 * Tenta entregar um cadastro ao ATRAIR e grava o resultado nele. Nunca lança:
 * quem chama já gravou a candidatura, e o pior caso é o admin mostrar a falha.
 *
 * `cv`: o arquivo, quando quem chama ainda o tem na memória (a action) — poupa
 * a ida ao bucket. `req`: a transação de quem chamou (o gancho da edição).
 */
export async function entregarCadastroAoAtrair(
  payload: Payload,
  doc: CadastroParaAtrair,
  opcoes: { cv?: ArquivoDoCurriculo | null; req?: PayloadRequest } = {},
): Promise<ResultadoDaEntrega['estado'] | 'sem-dados'> {
  if (doc.kind !== 'talent-pool' || doc.atrair?.syncedAt) return 'entregue'
  const tentativasAntes = doc.atrair?.attempts ?? 0
  let resultado: ResultadoDaEntrega
  let semDados = false
  try {
    const integracao = toIntegracaoAtrair(await payload.findGlobal({ slug: 'integrations', depth: 0 }), {
      endpoint: process.env.ATRAIR_API_URL,
    })
    /* A configuração antes do currículo: inerte não precisa ir ao bucket. */
    const inerte = motivoDeInercia(integracao)
    if (inerte) {
      resultado = { estado: 'inerte', motivo: inerte }
    } else {
      const cv = opcoes.cv ?? (await curriculoDoCadastro(payload, doc.cv))
      const montada = montarCandidatura(doc, cv)
      if (montada.ok) {
        resultado = await entregarAoAtrair(montada.candidatura, integracao)
      } else {
        semDados = true
        resultado = { estado: 'recusada', motivo: montada.motivo }
      }
    }
  } catch (e) {
    resultado = { estado: 'falhou', motivo: `erro ao preparar a entrega (${e instanceof Error ? e.name : 'erro'})` }
  }

  try {
    await payload.db.updateOne({
      collection: 'form-submissions',
      id: doc.id,
      ...(opcoes.req && { req: opcoes.req }),
      returning: false,
      data: { atrair: registroDaEntrega(resultado, tentativasAntes, new Date()) },
    })
  } catch (e) {
    console.error(`[atrair] cadastro ${doc.id}: não gravou o resultado da entrega:`, e instanceof Error ? e.name : 'erro')
  }
  if (resultado.estado !== 'entregue' && resultado.estado !== 'inerte') {
    /* Só o motivo, que é nosso ou a mensagem do ATRAIR — nunca o corpo. */
    console.warn(`[atrair] cadastro ${doc.id} não entregue: ${resultado.motivo}`)
  }
  return semDados ? 'sem-dados' : resultado.estado
}
