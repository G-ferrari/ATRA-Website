/* Os dados pessoais do Banco de Talentos completo (09/12, D-84): CPF, RG,
 * nascimento, estado civil e endereço. Uma regra só, que o formulário confere
 * no navegador (para dizer o erro no passo certo) e a action confere de novo
 * (a regra que vale).
 *
 * ⚠️ As regras são as **do ATRAIR**, não as nossas, e é de propósito: quem
 * recusa a candidatura completa é ele (`lerDadosPessoais` e `lerLocalizacao`, do
 * lado de lá), e uma regra mais frouxa aqui deixaria o candidato ver "recebido"
 * enquanto o envio ficava preso no admin com um 400. Mudou lá, muda aqui.
 *
 * ⚠️ CPF e RG são dado sensível no sentido do RH (LGPD): nunca vão para log,
 * para o e-mail de aviso nem para o RD. Ficam no cadastro do admin e seguem
 * para o ATRAIR. */

import type { Locale } from './locales'

/** Os valores que o ATRAIR aceita (`ESTADOS_CIVIS`, lado de lá). Gravados e
 *  enviados sempre em português; o rótulo muda com o idioma da página. */
export const ESTADOS_CIVIS = ['Solteiro(a)', 'Casado(a)', 'União estável', 'Separado(a)', 'Divorciado(a)', 'Viúvo(a)'] as const
export type EstadoCivil = (typeof ESTADOS_CIVIS)[number]

export const ROTULOS_DO_ESTADO_CIVIL: Record<Locale, Record<EstadoCivil, string>> = {
  pt: {
    'Solteiro(a)': 'Solteiro(a)',
    'Casado(a)': 'Casado(a)',
    'União estável': 'União estável',
    'Separado(a)': 'Separado(a)',
    'Divorciado(a)': 'Divorciado(a)',
    'Viúvo(a)': 'Viúvo(a)',
  },
  en: {
    'Solteiro(a)': 'Single',
    'Casado(a)': 'Married',
    'União estável': 'Domestic partnership',
    'Separado(a)': 'Separated',
    'Divorciado(a)': 'Divorced',
    'Viúvo(a)': 'Widowed',
  },
  es: {
    'Solteiro(a)': 'Soltero(a)',
    'Casado(a)': 'Casado(a)',
    'União estável': 'Unión estable',
    'Separado(a)': 'Separado(a)',
    'Divorciado(a)': 'Divorciado(a)',
    'Viúvo(a)': 'Viudo(a)',
  },
}

export const ehEstadoCivil = (valor: string): valor is EstadoCivil => (ESTADOS_CIVIS as readonly string[]).includes(valor)

const digitos = (valor: string) => valor.replace(/\D/g, '')

/** O CPF formatado (`123.456.789-09`) se os dígitos verificadores batem;
 *  `undefined` para o resto — inclusive os onze dígitos repetidos, que passam
 *  na conta e não são de ninguém. */
export function cpfValido(valor: string): string | undefined {
  const d = digitos(valor)
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return undefined
  const verificador = (n: number) => {
    let soma = 0
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i)
    const resto = (soma * 10) % 11
    return resto === 10 ? 0 : resto
  }
  if (verificador(9) !== Number(d[9]) || verificador(10) !== Number(d[10])) return undefined
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`
}

/** A máscara enquanto a pessoa digita: só dígitos, pontuados até onde houver. */
export function mascaraDoCpf(valor: string): string {
  const d = digitos(valor).slice(0, 11)
  if (d.length <= 3) return d
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`
}

/** O RG como foi digitado, aparado, se tem ao menos 4 letras ou números (a
 *  regra do ATRAIR). Sem validar formato por estado: cada UF tem o seu, e o
 *  dígito pode ser `X`. */
export function rgValido(valor: string): string | undefined {
  const aparado = valor.trim().replace(/\s+/g, ' ')
  if (aparado.length > 30) return undefined
  return (aparado.match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= 4 ? aparado : undefined
}

/** A data de nascimento em `AAAA-MM-DD`, se existe no calendário e dá entre 14
 *  e 100 anos em `hoje` (a regra do ATRAIR). Aceita `AAAA-MM-DD` (o
 *  `<input type="date">`) e `DD/MM/AAAA` (envio sem o seletor). */
export function nascimentoValido(valor: string, hoje = new Date()): string | undefined {
  const v = valor.trim()
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v) ?? /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v)
  if (!m) return undefined
  const [ano, mes, dia] = v.includes('/') ? [m[3], m[2], m[1]] : [m[1], m[2], m[3]]
  const data = new Date(Date.UTC(Number(ano), Number(mes) - 1, Number(dia)))
  /* 31/02 vira 03/03 no `Date`: só vale a data que volta igual. */
  if (data.getUTCFullYear() !== Number(ano) || data.getUTCMonth() !== Number(mes) - 1 || data.getUTCDate() !== Number(dia)) {
    return undefined
  }
  let idade = hoje.getUTCFullYear() - data.getUTCFullYear()
  const fezAniversario =
    hoje.getUTCMonth() > data.getUTCMonth() ||
    (hoje.getUTCMonth() === data.getUTCMonth() && hoje.getUTCDate() >= data.getUTCDate())
  if (!fezAniversario) idade--
  if (idade < 14 || idade > 100) return undefined
  return `${ano}-${mes}-${dia}`
}

/** O CEP formatado (`01310-100`) se tem oito dígitos. */
export function cepValido(valor: string): string | undefined {
  const d = digitos(valor)
  return d.length === 8 ? `${d.slice(0, 5)}-${d.slice(5)}` : undefined
}

export function mascaraDoCep(valor: string): string {
  const d = digitos(valor).slice(0, 8)
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d
}

export const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
] as const

export const ufValida = (valor: string): string | undefined => {
  const uf = valor.trim().toUpperCase()
  return (UFS as readonly string[]).includes(uf) ? uf : undefined
}

/** O endereço que o ViaCEP devolve, no formato dos nossos campos; `null` para
 *  CEP inexistente (`{ "erro": true }`) ou resposta fora do formato. */
export type EnderecoDoCep = { logradouro: string; bairro: string; cidade: string; uf: string }

export function lerRespostaDoViaCep(corpo: unknown): EnderecoDoCep | null {
  if (!corpo || typeof corpo !== 'object') return null
  const c = corpo as Record<string, unknown>
  if (c.erro) return null
  const texto = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
  const uf = ufValida(texto(c.uf))
  const cidade = texto(c.localidade)
  if (!uf || !cidade) return null
  return { logradouro: texto(c.logradouro), bairro: texto(c.bairro), cidade, uf }
}
