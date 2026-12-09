/* MIG-102 / D-33 / D-41 — integração com o ATRAIR (sistema de R&S da ATRA).
 *
 * ⚠️ HTTP puro, sem SDK — a mesma escolha do `rd-marketing.ts`: duas chamadas `fetch`
 * não justificam dependência nova.
 *
 * ⚠️ **Nada aqui lê o ambiente para decidir se roda.** Desde a D-41 quem decide
 * é o CMS: as duas funções recebem a `IntegracaoAtrair` resolvida por
 * `lerIntegracaoAtrair()` (global `integrations`), e o endereço já vem validado
 * e sem barra final. O ambiente guarda **só a credencial** — `ATRAIR_API_KEY`,
 * que é a segunda tranca: chave ligada no CMS sem credencial no servidor segue
 * inerte, e é isso que fez a D-41 não mudar o que estava no ar.
 *
 * ⚠️ `ATRAIR_API_KEY` **sem** `NEXT_PUBLIC_`: chave de servidor (regra 7, o CI
 * reprova o prefixo junto de `KEY`).
 *
 * ⚠️ Currículo é dado de RH, não lead comercial (D-29): o destino é o ATRAIR,
 * não o CRM. O ATRAIR deduplica por e-mail do lado de lá — reenviar o mesmo
 * candidato atualiza o cadastro em vez de duplicar.
 */

import type { IntegracaoAtrair } from '@/types/content'

const TIMEOUT_MS = 8_000

/** O que o endpoint público do ATRAIR (`POST /api/public/talent-pool`) aceita
 *  com `formulario: "completo"` (D-84, contrato em
 *  `atrair-banco-de-talentos/issues-do-atrair.md`, item A1 de lá). Os nomes
 *  são os do ATRAIR, em português e inglês misturados como lá. */
export type CandidaturaParaAtrair = {
  formulario: 'completo'
  name: string
  email: string
  phone: string
  linkedinUrl: string
  /** Rótulo em português (o ATRAIR também normaliza o inglês). */
  area?: string
  senioridade?: string
  source?: string
  /** A mensagem livre do candidato, sem os extras que o admin junta nela. */
  mensagem?: string
  cpf: string
  rg: string
  /** `AAAA-MM-DD`. */
  dataDeNascimento: string
  estadoCivil: string
  cep: string
  logradouro: string
  numero: string
  complemento?: string
  bairro: string
  city: string
  /** UF. */
  state: string
  curriculoAnexado: { name: string; type: string; base64: string }
  consentimento?: { versao: string; aceitoEm: string }
}

/** Uma vaga publicada, como o ATRAIR a entrega. Sem valores e sem o cliente. */
export type VagaAberta = {
  id: number
  cargo: string
  descricao: string
  modeloDeTrabalho: string | null
  tipoDeContrato: string | null
  senioridade: string | null
  tags: string[]
  posicoes: number
  inicioPrevisto: string | null
  publicadaEm: string | null
  /** Endereço da página da vaga NO ATRAIR — é para lá que o card leva. */
  url: string
}

/**
 * De onde a grade de `/carreiras` vai tirar as vagas.
 *
 * ⚠️ É o tipo que a D-41 existe para criar. Antes esta função devolvia
 * `VagaAberta[]`, e `[]` queria dizer **três** coisas incompatíveis:
 * integração desligada, ATRAIR fora do ar, e ATRAIR respondendo que não há
 * vaga aberta. As duas primeiras querem a lista do CMS na tela; a terceira
 * quer a página vazia, porque o ATRAIR é a fonte da verdade quando está
 * ligado — e uma vaga fechada lá reaparecendo pela lista antiga do CMS é pior
 * do que uma página que diz "nenhuma vaga aberta".
 *
 * Logo: `fonte: 'atrair'` com `vagas: []` é resposta legítima e mostra o vazio.
 * `fonte: 'cms'` é "não conseguimos perguntar" — e aí o CMS assume.
 */
export type ResultadoDeVagas =
  | { fonte: 'atrair'; vagas: VagaAberta[] }
  | { fonte: 'cms'; motivo: 'desligado' | 'sem-endereco' | 'sem-credencial' | 'falhou' }

/* Quanto tempo a lista fica em cache. Vaga não abre de minuto em minuto, e a
 * página de carreiras é estática: sem isto, ou o build congela a lista, ou toda
 * visita bate no ATRAIR. */
const CACHE_SEGUNDOS = 300

/**
 * As vagas publicadas no ATRAIR, para a grade da página de carreiras.
 *
 * ⚠️ **Nunca lança e nunca deixa a página cair.** Com o ATRAIR fora do ar, com
 * a chave errada ou com a integração desligada no CMS, devolve `fonte: 'cms'`
 * — e a grade cai para a lista da collection `jobs`. A página de carreiras não
 * pode deixar de existir porque outro sistema está fora.
 */
export async function buscarVagasAbertas(integracao: IntegracaoAtrair): Promise<ResultadoDeVagas> {
  /* A chave do CMS vem primeiro: desligada, o site não chama o ATRAIR nem para
   * saber se ele está de pé. Desligar tem efeito imediato — não espera o cache
   * de 5 min abaixo, porque não há `fetch` a cachear. */
  if (!integracao.vagas) return { fonte: 'cms', motivo: 'desligado' }
  if (!integracao.endpoint) {
    console.warn('[atrair] sem endereço no global `integrations` — grade de vagas cai para o CMS')
    return { fonte: 'cms', motivo: 'sem-endereco' }
  }
  const chave = process.env.ATRAIR_API_KEY
  if (!chave) {
    console.warn('[atrair] ATRAIR_API_KEY ausente — grade de vagas cai para o CMS')
    return { fonte: 'cms', motivo: 'sem-credencial' }
  }

  try {
    /* `integracao.endpoint` já vem sem barra final, aparado pelo mapper — ver o
     * ⚠️ da barra dupla em `mappers/integracao.ts`. */
    const r = await fetch(`${integracao.endpoint}/api/public/vagas`, {
      headers: { 'x-api-key': chave },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      next: { revalidate: CACHE_SEGUNDOS },
    })
    if (!r.ok) {
      console.error('[atrair] não devolveu as vagas:', r.status, await r.text().catch(() => ''))
      return { fonte: 'cms', motivo: 'falhou' }
    }
    const corpo = (await r.json()) as { vagas?: unknown }
    if (!Array.isArray(corpo?.vagas)) {
      console.error('[atrair] resposta de vagas fora do formato esperado')
      return { fonte: 'cms', motivo: 'falhou' }
    }
    /* ⚠️ Só o que tem id, cargo e endereço entra. Card sem cargo não diz ao
     * que a pessoa se candidata, e card sem `url` não leva a lugar nenhum —
     * os dois são pior do que uma vaga a menos na lista.
     *
     * ⚠️ Filtrar até sobrar zero continua sendo `fonte: 'atrair'`: o ATRAIR
     * respondeu. Cair para o CMS aqui esconderia um defeito de formato no
     * outro lado atrás de uma lista que parece certa. */
    const vagas = (corpo.vagas as VagaAberta[]).filter(
      (v) => Number.isInteger(v?.id) && !!v?.cargo?.trim() && !!v?.url?.trim(),
    )
    return { fonte: 'atrair', vagas }
  } catch (e) {
    console.error('[atrair] falhou ao buscar vagas:', e)
    return { fonte: 'cms', motivo: 'falhou' }
  }
}

/**
 * O que aconteceu com uma entrega ao ATRAIR — e, com isso, se vale tentar de
 * novo sozinho. A tabela de respostas é a do contrato (A1).
 *
 * - `inerte`: nada foi chamado, porque falta configuração (chave do admin,
 *   endereço, `ATRAIR_API_KEY`, ou o ATRAIR ainda não recebe o formulário
 *   completo). Não é falha: a candidatura espera, e vai quando ligarem.
 * - `recusada`: o ATRAIR respondeu e não adianta repetir (400 com o campo,
 *   401/503 de configuração). Repetir só depois de alguém mexer.
 * - `falhou`: passageira (429, 5xx, tempo esgotado, rede). Tenta de novo.
 */
export type ResultadoDaEntrega =
  | { estado: 'entregue'; id: string | null }
  | { estado: 'inerte'; motivo: string }
  | { estado: 'recusada'; motivo: string }
  | { estado: 'falhou'; motivo: string; esperarSegundos?: number }

/** Por que a entrega não vai nem ser tentada; `null` quando está tudo
 *  configurado. Separada para quem chama poder perguntar **antes** de ir buscar
 *  o currículo no bucket. */
export function motivoDeInercia(integracao: IntegracaoAtrair): string | null {
  /* Chave própria, separada da das vagas (D-41): a ida do currículo e a vinda
   * das vagas quebram por motivos diferentes e se desligam em momentos
   * diferentes. */
  if (!integracao.bancoDeTalentos) return 'envio ao ATRAIR desligado no admin'
  /* D-84: o ATRAIR de antes do item A1 responde 201 a este corpo e descarta o
   * currículo, o endereço e os documentos. Até alguém confirmar no admin que
   * a rota nova está no ar, a candidatura espera aqui em vez de chegar pela
   * metade — e vai inteira quando ligarem. */
  if (!integracao.formularioCompleto) return 'aguardando "O ATRAIR já recebe a candidatura completa" ser ligado no admin'
  if (!integracao.endpoint) return 'sem endereço do ATRAIR em Sistema → Integrações'
  if (!process.env.ATRAIR_API_KEY?.trim()) return 'ATRAIR_API_KEY ausente no servidor'
  return null
}

/* O currículo vai junto, em base64 (até 5 MB → ~6,7 MB de corpo): 8 s não
   bastam numa conexão ruim do lado do ATRAIR. */
const TIMEOUT_DA_ENTREGA_MS = 30_000

/**
 * Entrega ao ATRAIR uma candidatura do Banco de Talentos.
 *
 * ⚠️ **Nunca lança.** A candidatura já está no Postgres quando isto roda
 * (grava primeiro, entrega depois), e quem chama grava o resultado no
 * cadastro (`lib/entrega-ao-atrair.ts`). Reenviar é seguro: o ATRAIR deriva o
 * id do currículo do e-mail, e a segunda entrega vira atualização.
 *
 * ⚠️ O motivo devolvido vai para o admin e para o log: nunca leva CPF, RG ou
 * endereço. O corpo de erro do ATRAIR é `{ error, campo }` com a mensagem
 * dele, que diz o que falta, não o valor.
 */
export async function entregarAoAtrair(
  candidatura: CandidaturaParaAtrair,
  integracao: IntegracaoAtrair,
): Promise<ResultadoDaEntrega> {
  const inerte = motivoDeInercia(integracao)
  if (inerte) return { estado: 'inerte', motivo: inerte }
  const chave = process.env.ATRAIR_API_KEY!.trim()

  let r: Response
  try {
    r = await fetch(`${integracao.endpoint}/api/public/talent-pool`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': chave },
      body: JSON.stringify(candidatura),
      signal: AbortSignal.timeout(TIMEOUT_DA_ENTREGA_MS),
    })
  } catch (e) {
    const nome = e instanceof Error ? e.name : 'erro'
    return { estado: 'falhou', motivo: nome === 'TimeoutError' ? 'tempo esgotado' : `rede (${nome})` }
  }

  const corpo = (await r.json().catch(() => null)) as { id?: unknown; error?: unknown; campo?: unknown } | null
  const mensagem = typeof corpo?.error === 'string' ? corpo.error.slice(0, 300) : ''

  if (r.ok) {
    return { estado: 'entregue', id: typeof corpo?.id === 'string' || typeof corpo?.id === 'number' ? String(corpo.id) : null }
  }
  if (r.status === 400) {
    const campo = typeof corpo?.campo === 'string' ? ` (campo: ${corpo.campo.slice(0, 50)})` : ''
    return { estado: 'recusada', motivo: `ATRAIR recusou: ${mensagem || 'dados inválidos'}${campo}` }
  }
  if (r.status === 401 || r.status === 503) {
    return {
      estado: 'recusada',
      motivo: `ATRAIR ${r.status}: ${mensagem || 'confira a chave e a integração no ATRAIR'} — configuração, não repete sozinho`,
    }
  }
  if (r.status === 429) {
    const depois = Number(r.headers.get('retry-after'))
    return {
      estado: 'falhou',
      motivo: 'ATRAIR 429: limite de envios',
      ...(Number.isFinite(depois) && depois > 0 ? { esperarSegundos: depois } : {}),
    }
  }
  if (r.status >= 500) return { estado: 'falhou', motivo: `ATRAIR ${r.status}${mensagem ? `: ${mensagem}` : ''}` }
  /* 404, 413 e o resto: o endereço ou o tamanho estão errados — repetir não
     muda nada. */
  return { estado: 'recusada', motivo: `ATRAIR ${r.status}${mensagem ? `: ${mensagem}` : ''}` }
}
