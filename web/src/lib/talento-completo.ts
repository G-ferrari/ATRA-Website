/* D-84 (09/12) — a leitura do Banco de Talentos completo: o que o formulário
 * de 4 passos manda além de nome, e-mail e LinkedIn. Uma função para a action
 * (a regra que vale) e as mensagens nos três idiomas para os passos do
 * formulário dizerem o mesmo no navegador.
 *
 * Os `name` dos campos moram aqui (`CAMPOS_DO_TALENTO`): o formulário e a
 * action leem a mesma lista, e renomear um campo de um lado só seria o envio
 * sem JavaScript recusando tudo. */

import {
  cepValido,
  cpfValido,
  ehEstadoCivil,
  nascimentoValido,
  rgValido,
  ufValida,
} from './dados-pessoais'
import type { Locale } from './locales'
import { telefoneE164 } from './telefone'

export const CAMPOS_DO_TALENTO = {
  telefone: 'phone',
  cpf: 'cpf',
  rg: 'rg',
  nascimento: 'birthDate',
  estadoCivil: 'maritalStatus',
  cep: 'cep',
  logradouro: 'street',
  numero: 'number',
  complemento: 'complement',
  bairro: 'district',
  cidade: 'city',
  uf: 'state',
  mensagem: 'message',
  aceite: 'consent',
} as const

export type ProblemaDoTalento =
  | 'telefone'
  | 'cpf'
  | 'rg'
  | 'nascimento'
  | 'estadoCivil'
  | 'cep'
  | 'logradouro'
  | 'numero'
  | 'bairro'
  | 'cidade'
  | 'uf'
  | 'aceite'

export const MENSAGENS_DO_TALENTO: Record<Locale, Record<ProblemaDoTalento, string>> = {
  pt: {
    telefone: 'Informe um telefone com DDD.',
    cpf: 'Confira o CPF: os dígitos não batem.',
    rg: 'Informe o seu RG.',
    nascimento: 'Confira a data de nascimento.',
    estadoCivil: 'Escolha o estado civil.',
    cep: 'Informe um CEP com 8 dígitos.',
    logradouro: 'Informe a rua.',
    numero: 'Informe o número (ou "s/n").',
    bairro: 'Informe o bairro.',
    cidade: 'Informe a cidade.',
    uf: 'Escolha o estado (UF).',
    aceite: 'Para enviar, marque que leu o aviso de privacidade.',
  },
  en: {
    telefone: 'Please enter a phone number with area code.',
    cpf: 'Please check the CPF: the digits do not match.',
    rg: 'Please enter your RG.',
    nascimento: 'Please check the date of birth.',
    estadoCivil: 'Please choose a marital status.',
    cep: 'Please enter an 8-digit CEP.',
    logradouro: 'Please enter the street.',
    numero: 'Please enter the number (or "s/n").',
    bairro: 'Please enter the district.',
    cidade: 'Please enter the city.',
    uf: 'Please choose the state (UF).',
    aceite: 'To send, please confirm you have read the privacy notice.',
  },
  es: {
    telefone: 'Ingrese un teléfono con código de área.',
    cpf: 'Revise el CPF: los dígitos no coinciden.',
    rg: 'Ingrese su RG.',
    nascimento: 'Revise la fecha de nacimiento.',
    estadoCivil: 'Elija el estado civil.',
    cep: 'Ingrese un CEP de 8 dígitos.',
    logradouro: 'Ingrese la calle.',
    numero: 'Ingrese el número (o "s/n").',
    bairro: 'Ingrese el barrio.',
    cidade: 'Ingrese la ciudad.',
    uf: 'Elija el estado (UF).',
    aceite: 'Para enviar, confirme que leyó el aviso de privacidad.',
  },
}

export type DadosDoTalento = {
  telefone: string
  cpf: string
  rg: string
  /** `AAAA-MM-DD`. */
  nascimento: string
  estadoCivil: string
  endereco: {
    cep: string
    logradouro: string
    numero: string
    complemento: string
    bairro: string
    cidade: string
    uf: string
  }
  mensagem: string
}

/** O telefone em `+55DDDNUMERO`, se dá para ler um (o ATRAIR exige). */
export function telefoneDoTalento(valor: string): string | undefined {
  const e164 = telefoneE164(valor)
  return /^\+\d{10,15}$/.test(e164) ? e164 : undefined
}

const MAX = 200
const MAX_MENSAGEM = 2000

/** Lê e confere o que o formulário mandou. A primeira falha volta com a
 *  mensagem em português (a action responde em português, como as outras). */
export function lerDadosDoTalento(
  dados: FormData,
  hoje = new Date(),
): { ok: true; dados: DadosDoTalento } | { ok: false; problema: ProblemaDoTalento; erro: string } {
  const c = CAMPOS_DO_TALENTO
  const ler = (campo: string, max = MAX) => String(dados.get(campo) ?? '').trim().slice(0, max)
  const falha = (problema: ProblemaDoTalento) => ({ ok: false as const, problema, erro: MENSAGENS_DO_TALENTO.pt[problema] })

  const telefone = telefoneDoTalento(ler(c.telefone))
  if (!telefone) return falha('telefone')
  const cpf = cpfValido(ler(c.cpf))
  if (!cpf) return falha('cpf')
  const rg = rgValido(ler(c.rg))
  if (!rg) return falha('rg')
  const nascimento = nascimentoValido(ler(c.nascimento), hoje)
  if (!nascimento) return falha('nascimento')
  const estadoCivil = ler(c.estadoCivil)
  if (!ehEstadoCivil(estadoCivil)) return falha('estadoCivil')
  const cep = cepValido(ler(c.cep))
  if (!cep) return falha('cep')
  const logradouro = ler(c.logradouro)
  if (!logradouro) return falha('logradouro')
  const numero = ler(c.numero, 20)
  if (!numero) return falha('numero')
  const bairro = ler(c.bairro)
  if (!bairro) return falha('bairro')
  const cidade = ler(c.cidade)
  if (!cidade) return falha('cidade')
  const uf = ufValida(ler(c.uf))
  if (!uf) return falha('uf')
  /* O aceite é um checkbox: marcado manda o `value`, desmarcado não manda
     nada. Qualquer valor conta — quem forja o POST forja o valor também. */
  if (!dados.get(c.aceite)) return falha('aceite')

  return {
    ok: true,
    dados: {
      telefone,
      cpf,
      rg,
      nascimento,
      estadoCivil,
      endereco: { cep, logradouro, numero, complemento: ler(c.complemento, 100), bairro, cidade, uf },
      mensagem: ler(c.mensagem, MAX_MENSAGEM),
    },
  }
}
