'use server'

import { headers } from 'next/headers'

import { ipDe } from '@/lib/ip'
import { CAMPO_DA_VERIFICACAO, conferirHumano, ERRO_DA_VERIFICACAO } from '@/lib/verificacao-humana'
import { areaEmPortugues, perfilDoLinkedin, senioridadeEmPortugues } from '@/lib/banco-de-talentos'
import { conferirCurriculo, MENSAGENS_DO_CURRICULO } from '@/lib/curriculo'
import { lerDadosDoTalento, type DadosDoTalento } from '@/lib/talento-completo'
import { entregarCadastroAoAtrair } from '@/lib/entrega-ao-atrair'
import { conferir, excedeuPorIp, CAMPO_ISCA } from '@/lib/anti-spam'
import { lerContato } from '@/lib/contato'
import { destinoDoAviso } from '@/lib/destino-do-aviso'
import { enviarAviso } from '@/lib/email'
import { getPayload } from '@/lib/payload'
import { rdAceitou } from '@/lib/rd-marketing'
import { MAX_POR_VALOR } from '@/lib/utm'

/* MIG-100 — o envio dos formulários do site.
 *
 * Server Action e não rota de API: o formulário é um `<form action={...}>`, e
 * com isso ele **funciona sem JavaScript** — o que importa num formulário de
 * contato, que é a única forma de um visitante falar com a empresa.
 *
 * ⚠️ A ordem importa: anti-spam → grava → avisa. Gravar antes de avisar é o que
 * garante que um problema no e-mail não perca o lead. É o inverso do que parece
 * natural (avisar e só então persistir), e é o que P-22 questiona por outro
 * ângulo — lead perdido não volta.
 */

export type Resultado = { ok: true } | { ok: false; erro: string }

const ERRO_GENERICO = 'Não foi possível enviar agora. Tente pelo WhatsApp ou por negocios@atra.com.br.'

/* MIG-142: todo campo entra cortado. O cliente já limita, mas quem posta não é
 * obrigado a ser o nosso JavaScript — era a nota dos parâmetros de campanha, e
 * vale igual para uma "mensagem" de megabytes indo parar no banco e no e-mail
 * de aviso. 200 cobre qualquer nome/empresa/telefone reais; a mensagem tem teto
 * próprio, folgado para texto humano. */
const MAX_CAMPO = 200
const MAX_MENSAGEM = 5000
const texto = (dados: FormData, campo: string, max = MAX_CAMPO): string =>
  String(dados.get(campo) ?? '').trim().slice(0, max)

/** Um parâmetro de campanha, cortado no teto. `undefined` quando vazio: coluna nula diz "sem campanha", string vazia não diz nada. */
const campanha = (dados: FormData, campo: string): string | undefined =>
  texto(dados, campo).slice(0, MAX_POR_VALOR) || undefined

/** Aceita o que parece e-mail. Validação de verdade é o e-mail chegar. */
const pareceEmail = (v: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)

/** O que um erro pode deixar no log: o código do Postgres ou o nome.
 *
 * ⚠️ **Nunca `console.error(..., e)`.** A mensagem do erro do Drizzle leva
 * `params:`, e o que o visitante digitou — e-mail, nome, telefone, mensagem —
 * iria inteiro para o log do servidor (ver `consultores.ts`). */
const semDadoPessoal = (e: unknown): string => {
  const erro = e as { cause?: { code?: unknown }; code?: unknown; name?: unknown } | null
  return String(erro?.cause?.code ?? erro?.code ?? erro?.name ?? 'erro desconhecido')
}

export async function enviarFormulario(dados: FormData): Promise<Resultado> {
  const kind = texto(dados, 'kind')
  if (kind !== 'contact' && kind !== 'newsletter' && kind !== 'talent-pool') {
    return { ok: false, erro: ERRO_GENERICO }
  }

  const email = texto(dados, 'email')
  if (!pareceEmail(email)) return { ok: false, erro: 'Confira o e-mail informado.' }

  /* O LinkedIn é obrigatório no Banco de Talentos (26/11, pedido do RH): é por
   * ele que o RH avalia o candidato. O campo já cobra no navegador; aqui é a
   * regra que vale, para quem posta sem o nosso JavaScript. */
  const linkedin = kind === 'talent-pool' ? perfilDoLinkedin(texto(dados, 'linkedin', 300)) : undefined
  if (kind === 'talent-pool' && !linkedin) {
    return { ok: false, erro: 'Informe o link do seu perfil no LinkedIn (linkedin.com/in/seu-perfil).' }
  }

  /* D-84 (09/12): o Banco de Talentos completo — telefone, CPF, RG,
   * nascimento, estado civil, endereço com CEP e o aceite. O formulário confere
   * passo a passo no navegador; aqui é a regra que vale, a mesma do ATRAIR
   * (`lib/talento-completo.ts`). */
  let talento: DadosDoTalento | undefined
  if (kind === 'talent-pool') {
    const lido = lerDadosDoTalento(dados)
    if (!lido.ok) return { ok: false, erro: lido.erro }
    talento = lido.dados
  }

  const veredito = conferir({ isca: texto(dados, CAMPO_ISCA), carimbo: texto(dados, 'carimbo') })
  if (!veredito.ok) {
    /* ⚠️ Responde **sucesso** ao robô, de propósito. Dizer "você foi barrado"
     * entrega o critério de graça: o autor ajusta o script e volta. O envio
     * simplesmente não acontece. */
    console.warn(`[formulario] barrado por ${veredito.motivo}`)
    return { ok: true }
  }

  const cabecalhos = await headers()
  if (excedeuPorIp(ipDe(cabecalhos))) return { ok: true }

  /* D-83: o Turnstile, depois das barreiras baratas e antes do banco. Inerte
   * sem as duas chaves. Recusa com erro de verdade (ver `verificacao-humana.ts`). */
  if (!(await conferirHumano(dados.get(CAMPO_DA_VERIFICACAO), ipDe(cabecalhos))).ok) {
    return { ok: false, erro: ERRO_DA_VERIFICACAO.pt }
  }

  /* O currículo é obrigatório no Banco de Talentos (26/11), junto com o
   * LinkedIn. Conferido **depois** do anti-spam: ler o arquivo de um robô
   * barrado seria trabalho à toa. E **antes** de gravar qualquer coisa: sem
   * currículo, não há cadastro. */
  const curriculo = kind === 'talent-pool' ? await conferirCurriculo(dados.get('cv')) : null
  if (curriculo && !curriculo.ok) return { ok: false, erro: MENSAGENS_DO_CURRICULO.pt[curriculo.motivo] }

  const payload = await getPayload()

  /* MIG-102: o Banco de Talentos tem campos sem coluna própria em
   * form-submissions (LinkedIn, área, senioridade) — entram serializados na
   * mensagem, visíveis no admin e no e-mail de aviso, sem migração. */
  /* ⚠️ Sem vaga: este formulário é o banco de talentos geral (D-33). Quem se
   * candidata A UMA VAGA o faz na página da vaga, no ATRAIR. */
  const extrasDeTalento =
    kind === 'talent-pool'
      ? [
          `LinkedIn: ${linkedin}`,
          texto(dados, 'area') && `Área: ${texto(dados, 'area')}`,
          texto(dados, 'senioridade') && `Senioridade: ${texto(dados, 'senioridade')}`,
          /* ⚠️ Só cidade e UF do endereço, e nada de CPF ou RG: esta mensagem
             vai no e-mail de aviso ao RH. O resto mora nos campos do cadastro. */
          talento && `Cidade: ${talento.endereco.cidade}/${talento.endereco.uf}`,
          talento?.mensagem && `\nMensagem do candidato:\n${talento.mensagem}`,
        ]
          .filter(Boolean)
          .join('\n')
      : ''

  /* O id do que foi gravado: é por ele que o `notified` volta ao documento
     certo, e por ele que se relê o resultado do RD (task 045). */
  let id: number | string
  let cadastro: unknown
  let curriculoGravado: { nome: string; mimetype: string; conteudo: Buffer } | null = null
  try {
    /* O arquivo vai para `private-files` (bucket privado, lido só pelo RH no
     * admin, apagado em 6 meses por `lib/retencao-de-candidaturas.ts`), e o
     * cadastro aponta para ele. Gravado antes do cadastro, como na candidatura
     * a vaga: se o cadastro falhar, o arquivo órfão sai na mesma limpeza. */
    const cv =
      curriculo?.ok
        ? await payload.create({
            collection: 'private-files',
            data: { label: `CV — ${texto(dados, 'name') || email} (banco de talentos)`, kind: 'cv' },
            file: { data: curriculo.conteudo, mimetype: curriculo.mimetype, name: curriculo.nome, size: curriculo.conteudo.length },
          })
        : null

    const gravado = await payload.create({
      collection: 'form-submissions',
      data: {
        kind,
        email,
        name: texto(dados, 'name') || undefined,
        /* No Banco de Talentos, já no formato do RD e do ATRAIR. */
        phone: talento?.telefone ?? (texto(dados, 'phone') || undefined),
        company: texto(dados, 'company') || undefined,
        message: (kind === 'talent-pool' ? extrasDeTalento : texto(dados, 'message', MAX_MENSAGEM)) || undefined,
        /* Os mesmos extras, cada um no seu campo (D-62), para o admin filtrar
           e o ATRAIR receber; a mensagem acima fica para o aviso ao time. Só
           opção da lista e endereço de LinkedIn (`lib/banco-de-talentos.ts`).
           E a cópia do aviso de privacidade que o formulário mostrava
           (Contato → Candidaturas, D-67): o registro do que a pessoa leu.
           Lido aqui, no servidor, e não de um campo do formulário — o
           visitante não consegue dizer que viu um aviso. O cadastro não vai
           ao RD desde a D-67, com aviso ou sem. */
        ...(kind === 'talent-pool'
          ? {
              talent: {
                linkedin,
                area: areaEmPortugues(texto(dados, 'area')),
                seniority: senioridadeEmPortugues(texto(dados, 'senioridade')),
                privacyNotice: (await lerContato()).avisoDoBancoDeTalentos ?? undefined,
                message: talento?.mensagem || undefined,
                cpf: talento?.cpf,
                rg: talento?.rg,
                birthDate: talento?.nascimento,
                maritalStatus: talento?.estadoCivil,
                address: talento && {
                  cep: talento.endereco.cep,
                  street: talento.endereco.logradouro,
                  number: talento.endereco.numero,
                  complement: talento.endereco.complemento || undefined,
                  district: talento.endereco.bairro,
                  city: talento.endereco.cidade,
                  state: talento.endereco.uf,
                },
                consentAt: new Date().toISOString(),
              },
            }
          : {}),
        ...(cv ? { cv: cv.id } : {}),
        source: texto(dados, 'source') || undefined,
        /* ⚠️ Cortado **de novo** aqui. O cliente já limita, mas quem posta o
         * formulário não é obrigado a ser o nosso JavaScript — `curl` com um
         * `utm_campaign` de 8 KB chegaria inteiro na coluna. */
        utm: {
          source: campanha(dados, 'utm_source'),
          medium: campanha(dados, 'utm_medium'),
          campaign: campanha(dados, 'utm_campaign'),
          term: campanha(dados, 'utm_term'),
          content: campanha(dados, 'utm_content'),
        },
        status: 'new',
        notified: false,
        /* D-64 (16/10): a inscrição na newsletter vale no envio — saiu a dupla
         * confirmação por e-mail de MIG-103. `confirmedAt` é carimbado aqui, e
         * é ele que deixa o gancho levar a inscrição ao RD já no `create`.
         * Inscrição antiga que nunca confirmou continua sem a data e fora do
         * RD: ela pediu uma confirmação que não deu. */
        ...(kind === 'newsletter' ? { confirmedAt: new Date().toISOString() } : {}),
      },
    })
    id = gravado.id
    cadastro = gravado
    curriculoGravado = curriculo?.ok ? { nome: curriculo.nome, mimetype: curriculo.mimetype, conteudo: curriculo.conteudo } : null
  } catch (e) {
    console.error('[formulario] não gravou:', semDadoPessoal(e))
    return { ok: false, erro: ERRO_GENERICO }
  }

  /* D-84: a candidatura segue para o ATRAIR **depois** de gravada, e o
   * resultado fica no próprio cadastro (grupo `atrair`): entregue, esperando
   * a integração ser ligada, ou com a falha e a próxima tentativa marcadas — a
   * varredura de `lib/agendar-entregas.ts` continua de onde isto parou. O RD
   * já foi, pelo gancho do `create`, só com o contato. Um não espera o outro.
   *
   * ⚠️ Num `try` próprio, e `entregarCadastroAoAtrair` nem lança: o lead já
   * está gravado, e o aviso ao RH abaixo ainda tem que sair. */
  if (kind === 'talent-pool') {
    try {
      await entregarCadastroAoAtrair(payload, cadastro as Parameters<typeof entregarCadastroAoAtrair>[1], {
        cv: curriculoGravado,
      })
    } catch (e) {
      console.error(`[formulario] lead ${id} gravado, mas a entrega ao ATRAIR falhou:`, semDadoPessoal(e))
    }
  }

  /* Newsletter não manda e-mail nenhum: aviso ao time por inscrito seria ruído
   * (a lista vive no RD e no admin), e o e-mail de confirmação ao visitante saiu
   * com a D-64. O que o RD manda depois é automação do marketing. */
  if (kind === 'newsletter') return { ok: true }

  /* O aviso é o **segundo** passo e não pode derrubar o primeiro. Sem chave de
   * e-mail, `notified` fica falso e a falta aparece no admin.
   *
   * ⚠️ Daqui em diante o lead está salvo: falha só vai para o log, e a resposta
   * é sucesso. `lerContato` consulta o banco e pode lançar; fora do `try`, a
   * action respondia erro com o lead já gravado, o visitante tentava de novo e o
   * comercial recebia duplicata — o defeito que `consultores.ts` e
   * `chat-lead.ts` já evitam. */
  let enviou: boolean
  try {
    /* D-84: no Banco de Talentos o aviso ao RH sai **sempre** do site. Lá o
       RD fala com o candidato (as automações de e-mail), não com o RH — a
       regra da task 045 é dos leads comerciais. */
    if (kind !== 'talent-pool' && (await rdJaAvisou(payload, id))) {
      /* Task 045 (decidido em 15/10): o RD aceitou o lead, e quem avisa o time é
         a automação dele — como no site atual. Mandar o aviso do site também
         daria dois e-mails por lead. `notified` fica falso: ele diz "o site
         mandou o aviso dele", e o `rd.syncedAt` no admin diz por que não. */
      return { ok: true }
    } else {
      const contato = await lerContato()
      enviou = await enviarAviso({
        para: destinoDoAviso(contato, kind === 'talent-pool' ? 'carreiras' : 'contato'),
        assunto: `[site] ${ASSUNTO[kind]}${texto(dados, 'company') ? ` — ${texto(dados, 'company')}` : ''}`,
        responderPara: email,
        texto: resumo(dados, email),
      })
    }
  } catch (e) {
    console.error(`[formulario] lead ${id} gravado, mas o aviso falhou:`, semDadoPessoal(e))
    return { ok: true }
  }

  /* Pelo id do que acabou de ser gravado. Antes a action procurava "o último
     envio daquele e-mail", e podia marcar um envio antigo da mesma pessoa.
     ⚠️ Com `skipRdSync`: este caminho só roda quando o RD não aceitou e o site
     já avisou o time. Deixar o gancho tentar de novo aqui faria o RD também
     avisar, se a nova tentativa passasse — dois avisos — e dobraria a espera do
     visitante com o RD fora do ar. A nova tentativa fica para a edição no
     admin. E sem derrubar nada: o lead já está gravado e avisado. */
  if (enviou) {
    try {
      await payload.update({
        collection: 'form-submissions',
        id,
        data: { notified: true },
        /* `skipAtrairSync`: marcar o aviso não é "alguém editou" — a entrega
           ao ATRAIR já foi tentada acima. */
        context: { skipRdSync: true, skipAtrairSync: true },
      })
    } catch (e) {
      console.error('[formulario] não marcou o aviso como enviado:', semDadoPessoal(e))
    }
  }

  return { ok: true }
}

/** Se o RD aceitou o envio recém-gravado. O gancho de `form-submissions` grava
 *  o resultado dentro do `create`, mas o documento que o `create` devolve é o
 *  de antes disso — daí a releitura. Falhar ao reler conta como "não aceitou":
 *  na dúvida, o site avisa, e o pior caso é um aviso a mais, nunca um a menos. */
async function rdJaAvisou(payload: Awaited<ReturnType<typeof getPayload>>, id: number | string): Promise<boolean> {
  try {
    const gravado = await payload.findByID({ collection: 'form-submissions', id, depth: 0, select: { rd: true } })
    return rdAceitou(gravado)
  } catch (e) {
    console.error('[formulario] não releu o resultado do RD:', semDadoPessoal(e))
    return false
  }
}

const ASSUNTO: Record<string, string> = {
  contact: 'novo contato',
  'talent-pool': 'novo currículo no banco de talentos',
}

function resumo(dados: FormData, email: string): string {
  const linhas = [
    `E-mail: ${email}`,
    texto(dados, 'name') && `Nome: ${texto(dados, 'name')}`,
    texto(dados, 'phone') && `Telefone: ${texto(dados, 'phone')}`,
    texto(dados, 'company') && `Empresa: ${texto(dados, 'company')}`,
    texto(dados, 'source') && `Veio de: ${texto(dados, 'source')}`,
    texto(dados, 'utm_campaign') && `Campanha: ${texto(dados, 'utm_campaign')}`,
    texto(dados, 'message', MAX_MENSAGEM) && `\n${texto(dados, 'message', MAX_MENSAGEM)}`,
    texto(dados, 'kind') === 'talent-pool' && '\nO currículo está no admin, no cadastro e em Arquivos privados.',
  ].filter(Boolean)
  return linhas.join('\n')
}
