'use client'

import { ArrowRight, Check, ChevronDown, Loader2, Lock, Pencil, Send, UserPlus } from 'lucide-react'
import { startTransition, useActionState, useId, useRef, useState, useSyncExternalStore } from 'react'

import { enviarFormulario, type Resultado } from '@/actions/formularios'
import { CampoDeCurriculo } from '@/components/forms/campo-de-curriculo'
import { CampoDoLinkedin } from '@/components/forms/campo-do-linkedin'
import { CamposOcultos } from '@/components/forms/campos-ocultos'
import { AREAS, SENIORIDADES } from '@/lib/banco-de-talentos'
import {
  cepValido,
  cpfValido,
  ESTADOS_CIVIS,
  lerRespostaDoViaCep,
  mascaraDoCep,
  mascaraDoCpf,
  nascimentoValido,
  rgValido,
  ROTULOS_DO_ESTADO_CIVIL,
  UFS,
} from '@/lib/dados-pessoais'
import type { Locale } from '@/lib/locales'
import { CAMPOS_DO_TALENTO as C, MENSAGENS_DO_TALENTO, telefoneDoTalento } from '@/lib/talento-completo'
import { useRastrearEnvio } from '@/lib/use-rastrear-envio'

/* D-84 (09/12) — o Banco de Talentos completo, em 4 passos.
 *
 * Pedido do Leonardo: o formulário não fica aberto no meio de Trabalhe
 * Conosco. Começa fechado, atrás do convite; aberto, são 4 passos em acordeão,
 * e o próximo só abre quando o atual está válido. Os concluídos fecham com um
 * resumo e um "Editar".
 *
 * ⚠️ **Um `<form>` só, com todos os campos sempre no DOM.** Passo fechado é
 * `hidden`, não desmontado: o `FormData` do envio é o do formulário inteiro, e
 * o `<input type="file">` desmontado perderia o arquivo escolhido.
 *
 * ⚠️ **Funciona sem JavaScript.** O convite é um `<details>` (abre sem
 * script), e no HTML do servidor os quatro passos vêm abertos: sem hidratação,
 * é um formulário comprido que a Server Action confere inteiro. O acordeão
 * nasce na hidratação, dentro do `<details>` ainda fechado — ninguém vê a troca.
 *
 * ⚠️ **O envio com JavaScript passa por `onSubmit`, não pelo `action`.** O
 * React 19 limpa o formulário depois de toda action de `<form>`, e num
 * formulário de 4 passos uma recusa do servidor (Turnstile, CPF) apagaria tudo,
 * inclusive o arquivo. O `onSubmit` cancela o envio nativo e chama a mesma
 * action por `startTransition`; o `action` fica para quem está sem script.
 *
 * A regra de cada campo é a de `lib/dados-pessoais.ts` e
 * `lib/talento-completo.ts`, a mesma que a action confere — e a mesma do
 * ATRAIR, para nada passar aqui e ficar preso lá. */

const TEXTOS = {
  pt: {
    convite: 'Não achou sua vaga?',
    conviteTitulo: 'Entre no nosso Banco de Talentos',
    conviteTexto: 'São 4 passos rápidos. Quando surgir uma oportunidade com o seu perfil, o nosso time de recrutamento fala com você.',
    comecar: 'Começar cadastro',
    passoDe: (n: number) => `Passo ${n} de 4`,
    passos: ['Contato', 'Dados pessoais', 'Endereço', 'Currículo e envio'],
    continuar: 'Continuar',
    editar: 'Editar',
    nome: 'Nome completo',
    email: 'E-mail',
    telefone: 'Telefone / WhatsApp',
    linkedin: 'LinkedIn',
    linkedinExemplo: 'linkedin.com/in/seu-perfil',
    porQue: 'Pedimos estes dados para deixar seu cadastro pronto para uma contratação. Eles vão só para o nosso sistema de recrutamento, nunca para listas de marketing.',
    cpf: 'CPF',
    rg: 'RG',
    nascimento: 'Data de nascimento',
    estadoCivil: 'Estado civil',
    escolha: 'Selecione',
    cep: 'CEP',
    buscandoCep: 'Buscando o endereço…',
    cepNaoAchado: 'Não encontramos este CEP. Preencha o endereço abaixo.',
    logradouro: 'Rua / Avenida',
    numero: 'Número',
    complemento: 'Complemento',
    opcional: 'opcional',
    bairro: 'Bairro',
    cidade: 'Cidade',
    uf: 'UF',
    area: 'Área de interesse',
    senioridade: 'Senioridade',
    mensagem: 'Mensagem',
    mensagemDica: 'Conte em poucas linhas o que você procura.',
    aceite: 'Li o aviso de privacidade e autorizo o uso dos meus dados para processos seletivos da ATRA.',
    vazio: 'Preencha este campo.',
    emailInvalido: 'Confira o e-mail.',
    enviar: 'Enviar candidatura',
    enviando: 'Enviando…',
    sucesso: 'Candidatura recebida! Nossa equipe de recrutamento avaliará seu perfil e entrará em contato quando surgir uma oportunidade.',
  },
  en: {
    convite: 'Didn’t find your role?',
    conviteTitulo: 'Join our Talent Pool',
    conviteTexto: 'Four quick steps. When an opportunity matches your profile, our recruiting team will get in touch.',
    comecar: 'Start',
    passoDe: (n: number) => `Step ${n} of 4`,
    passos: ['Contact', 'Personal details', 'Address', 'Résumé and send'],
    continuar: 'Continue',
    editar: 'Edit',
    nome: 'Full name',
    email: 'E-mail',
    telefone: 'Phone / WhatsApp',
    linkedin: 'LinkedIn',
    linkedinExemplo: 'linkedin.com/in/your-profile',
    porQue: 'We ask for these details so your profile is ready for hiring. They go only to our recruiting system, never to marketing lists.',
    cpf: 'CPF',
    rg: 'RG',
    nascimento: 'Date of birth',
    estadoCivil: 'Marital status',
    escolha: 'Select',
    cep: 'CEP (postal code)',
    buscandoCep: 'Looking up the address…',
    cepNaoAchado: 'We couldn’t find this CEP. Please fill in the address below.',
    logradouro: 'Street',
    numero: 'Number',
    complemento: 'Complement',
    opcional: 'optional',
    bairro: 'District',
    cidade: 'City',
    uf: 'State',
    area: 'Area of interest',
    senioridade: 'Seniority',
    mensagem: 'Message',
    mensagemDica: 'Tell us briefly what you are looking for.',
    aceite: 'I have read the privacy notice and allow ATRA to use my data for its hiring processes.',
    vazio: 'Please fill in this field.',
    emailInvalido: 'Please check the e-mail.',
    enviar: 'Send application',
    enviando: 'Sending…',
    sucesso: 'Application received! Our recruiting team will review your profile and reach out when an opportunity comes up.',
  },
  es: {
    convite: '¿No encontró su vacante?',
    conviteTitulo: 'Únase a nuestro Banco de Talentos',
    conviteTexto: 'Son 4 pasos rápidos. Cuando surja una oportunidad para su perfil, nuestro equipo de selección se pondrá en contacto.',
    comecar: 'Empezar',
    passoDe: (n: number) => `Paso ${n} de 4`,
    passos: ['Contacto', 'Datos personales', 'Dirección', 'Currículum y envío'],
    continuar: 'Continuar',
    editar: 'Editar',
    nome: 'Nombre completo',
    email: 'Correo electrónico',
    telefone: 'Teléfono / WhatsApp',
    linkedin: 'LinkedIn',
    linkedinExemplo: 'linkedin.com/in/su-perfil',
    porQue: 'Pedimos estos datos para dejar su registro listo para una contratación. Van solo a nuestro sistema de selección, nunca a listas de marketing.',
    cpf: 'CPF',
    rg: 'RG',
    nascimento: 'Fecha de nacimiento',
    estadoCivil: 'Estado civil',
    escolha: 'Seleccione',
    cep: 'CEP (código postal)',
    buscandoCep: 'Buscando la dirección…',
    cepNaoAchado: 'No encontramos este CEP. Complete la dirección abajo.',
    logradouro: 'Calle / Avenida',
    numero: 'Número',
    complemento: 'Complemento',
    opcional: 'opcional',
    bairro: 'Barrio',
    cidade: 'Ciudad',
    uf: 'Estado',
    area: 'Área de interés',
    senioridade: 'Seniority',
    mensagem: 'Mensaje',
    mensagemDica: 'Cuéntenos brevemente qué busca.',
    aceite: 'Leí el aviso de privacidad y autorizo el uso de mis datos en los procesos de selección de ATRA.',
    vazio: 'Complete este campo.',
    emailInvalido: 'Revise el correo.',
    enviar: 'Enviar postulación',
    enviando: 'Enviando…',
    sucesso: '¡Postulación recibida! Nuestro equipo de selección evaluará su perfil y se pondrá en contacto cuando surja una oportunidad.',
  },
} as const

/* D-65: campo com 16 px no celular (o iOS dá zoom em campo menor), 14 a partir
   do `sm`. */
const CAMPO =
  'w-full bg-surface-2 rounded-[6px] px-3.5 py-2.5 text-base sm:text-sm text-text-main placeholder:text-text-muted focus:outline-none focus:ring-1 focus:ring-primary transition-colors aria-[invalid=true]:ring-1 aria-[invalid=true]:ring-red-500'
const ROTULO = 'block text-sm font-medium text-text-main mb-1.5'

type Texto = (typeof TEXTOS)[Locale]

/** Um campo com rótulo visível e a mensagem de erro na página, no idioma
 *  dela. `conferir` devolve a mensagem do valor, ou vazio quando ele serve. */
function Campo({
  rotulo,
  opcional,
  dica,
  conferir,
  vazio,
  className,
  children,
}: {
  rotulo: string
  opcional?: string
  dica?: string
  conferir?: (valor: string) => string
  vazio: string
  className?: string
  children: (props: {
    id: string
    'aria-invalid'?: true
    'aria-describedby'?: string
    onInvalid: (e: React.InvalidEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void
    onBlur: (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void
  }) => React.ReactNode
}) {
  const id = useId()
  const [erro, setErro] = useState<string | null>(null)
  const mensagem = (valor: string) => (valor.trim() ? (conferir?.(valor) ?? '') : '')
  return (
    <div className={className}>
      <label htmlFor={id} className={ROTULO}>
        {rotulo}
        {opcional ? <span className="font-normal text-text-muted"> ({opcional})</span> : <span aria-hidden> *</span>}
      </label>
      {children({
        id,
        ...(erro && { 'aria-invalid': true as const, 'aria-describedby': `${id}-erro` }),
        onInvalid: (e) => {
          /* Sem o balão do navegador: a mensagem abaixo diz o mesmo, no idioma da página. */
          e.preventDefault()
          setErro(mensagem(e.currentTarget.value) || vazio)
        },
        onBlur: (e) => {
          if (e.currentTarget.value.trim()) setErro(mensagem(e.currentTarget.value) || null)
        },
        onChange: (e) => {
          const m = mensagem(e.currentTarget.value)
          /* É o `setCustomValidity` que faz a conferência do passo recusar o
             valor, e não só mostrar o aviso. */
          e.currentTarget.setCustomValidity(m)
          if (erro) setErro(m || (e.currentTarget.value.trim() ? null : vazio))
        },
      })}
      {erro ? (
        <p id={`${id}-erro`} role="alert" className="mt-1.5 text-sm text-red-500">
          {erro}
        </p>
      ) : (
        dica && <p className="mt-1.5 text-sm text-text-muted">{dica}</p>
      )}
    </div>
  )
}

/** Confere os campos de um passo. Dispara o `invalid` de cada um (é ele que
 *  mostra a mensagem), foca o primeiro que falhou e diz se o passo serve. */
function passoValido(passo: HTMLElement | null): boolean {
  if (!passo) return true
  const campos = Array.from(passo.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input, select, textarea'))
  /* `checkValidity` em todos, e não `every`: cada um precisa do seu `invalid`
     para a mensagem aparecer de uma vez, e não uma por clique. */
  const invalidos = campos.filter((c) => !c.checkValidity())
  invalidos[0]?.focus()
  return invalidos.length === 0
}

const semAssinatura = () => () => {}

const cpfParcial = (cpf: string) => (cpf.length === 14 ? `***.***.${cpf.slice(8)}` : cpf)

export function BancoDeTalentosEmPassos({ locale, aviso }: { locale: Locale; aviso: string | null }) {
  const t: Texto = TEXTOS[locale]
  const m = MENSAGENS_DO_TALENTO[locale]
  const formulario = useRef<HTMLFormElement>(null)
  const passos = useRef<(HTMLElement | null)[]>([])
  const avisoId = useId()

  /* `null` no servidor e antes da hidratação: todos os passos abertos (o
     formulário sem JavaScript). Depois, o índice do passo aberto. O "já
     hidratou" vem do `useSyncExternalStore` (servidor `false`, navegador
     `true`), e não de um `setState` num efeito, que renderizaria duas vezes. */
  const hidratado = useSyncExternalStore(semAssinatura, () => true, () => false)
  const [passoAberto, setAtual] = useState(0)
  const atual = hidratado ? passoAberto : null
  const [concluidos, setConcluidos] = useState<boolean[]>([false, false, false, false])
  const [resumos, setResumos] = useState<string[]>(['', '', '', ''])

  const [estado, acao, enviando] = useActionState(
    async (_anterior: Resultado | null, dados: FormData) => enviarFormulario(dados),
    null as Resultado | null,
  )
  /* MIG-156: no-op sem GTM ou sem consentimento de estatística. */
  useRastrearEnvio(Boolean(estado?.ok), 'form_submit', { form_type: 'talent-pool' })

  /* ViaCEP: o CEP preenche rua, bairro, cidade e UF. Controlados só estes
     quatro — os outros campos ficam com o navegador. */
  const [endereco, setEndereco] = useState({ logradouro: '', bairro: '', cidade: '', uf: '' })
  const [cep, setCep] = useState<'ocioso' | 'buscando' | 'nao-achado'>('ocioso')
  const numero = useRef<HTMLInputElement>(null)
  const ultimoCep = useRef('')

  async function buscarCep(valor: string) {
    const formatado = cepValido(valor)
    if (!formatado || formatado === ultimoCep.current) return
    ultimoCep.current = formatado
    setCep('buscando')
    try {
      /* Do navegador direto ao ViaCEP: o CEP não passa pelo nosso servidor, e o
         serviço é público, sem chave. Fora do ar, a pessoa digita. */
      const r = await fetch(`https://viacep.com.br/ws/${formatado.replace('-', '')}/json/`, {
        signal: AbortSignal.timeout(6000),
      })
      const achado = lerRespostaDoViaCep(r.ok ? await r.json() : null)
      if (!achado) {
        setCep('nao-achado')
        return
      }
      setEndereco(achado)
      setCep('ocioso')
      numero.current?.focus()
    } catch {
      setCep('nao-achado')
    }
  }

  const dado = (nome: string) => String(new FormData(formulario.current ?? undefined).get(nome) ?? '').trim()

  function resumir(i: number): string {
    if (i === 0) return [dado('name'), dado('email')].filter(Boolean).join(' · ')
    if (i === 1) {
      const civil = dado(C.estadoCivil)
      const rotulo = (ROTULOS_DO_ESTADO_CIVIL[locale] as Record<string, string>)[civil] ?? civil
      return [`CPF ${cpfParcial(dado(C.cpf))}`, rotulo].filter(Boolean).join(' · ')
    }
    if (i === 2) {
      const rua = [dado(C.logradouro), dado(C.numero)].filter(Boolean).join(', ')
      return [rua, `${dado(C.cidade)}/${dado(C.uf)}`].filter(Boolean).join(' — ')
    }
    return ''
  }

  function avancar(i: number) {
    if (!passoValido(passos.current[i])) return
    setConcluidos((c) => c.map((v, j) => (j === i ? true : v)))
    setResumos((r) => r.map((v, j) => (j === i ? resumir(i) : v)))
    /* Pula para o primeiro passo ainda não concluído depois deste — quem
       voltou para editar o passo 1 não precisa reabrir o 2 e o 3. */
    const proximo = [1, 2, 3].find((j) => j > i && !concluidos[j]) ?? 3
    setAtual(proximo)
    requestAnimationFrame(() =>
      passos.current[proximo]?.querySelector<HTMLElement>('input:not([type=hidden]), select, textarea')?.focus({ preventScroll: true }),
    )
  }

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    /* Confere de novo os 4: um passo concluído pode ter sido reaberto e
       esvaziado. O primeiro inválido abre e recebe o foco. */
    const invalido = [0, 1, 2, 3].find((i) => !passoValido(passos.current[i]))
    if (invalido !== undefined) {
      setAtual(invalido)
      setConcluidos((c) => c.map((v, j) => (j === invalido ? false : v)))
      requestAnimationFrame(() => passoValido(passos.current[invalido]))
      return
    }
    const dados = new FormData(e.currentTarget)
    startTransition(() => acao(dados))
  }

  if (estado?.ok) {
    return (
      <div role="status" className="flex items-start gap-3 rounded-[6px] bg-emerald-500/10 p-5 text-base text-emerald-700 dark:text-emerald-400">
        <Check size={20} className="mt-0.5 shrink-0" aria-hidden />
        <p>{t.sucesso}</p>
      </div>
    )
  }

  const aberto = (i: number) => atual === null || atual === i
  const progresso = atual === null ? null : atual + 1

  return (
    <details className="group/convite">
      <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer rounded-[6px] bg-surface-2 p-6 sm:p-8 transition-colors hover:bg-surface-2/80 group-open/convite:hidden">
        <span className="text-primary font-bold uppercase tracking-wider text-xs block mb-2">{t.convite}</span>
        <span className="block text-xl sm:text-2xl font-display text-text-main mb-2">{t.conviteTitulo}</span>
        <span className="block text-base text-text-muted mb-5">{t.conviteTexto}</span>
        <span className="flex flex-wrap gap-2 mb-6" aria-hidden>
          {t.passos.map((p, i) => (
            <span key={p} className="inline-flex items-center gap-1.5 rounded-full bg-surface-1 px-3 py-1 text-sm text-text-muted">
              <span className="text-primary font-semibold">{i + 1}</span> {p}
            </span>
          ))}
        </span>
        <span className="inline-flex items-center gap-2 bg-primary hover:bg-primary-dark text-white px-6 py-3 rounded-[6px] text-sm font-semibold shadow-md shadow-primary/20">
          <UserPlus size={16} aria-hidden />
          {t.comecar}
        </span>
      </summary>

      <form
        ref={formulario}
        action={acao}
        onSubmit={enviar}
        noValidate={atual !== null}
        aria-busy={enviando}
        className="relative"
      >
        {/* Escondidos antes dos reais (a regra do `space-y` em `formulario.tsx`). */}
        <input type="hidden" name="kind" value="talent-pool" />
        <CamposOcultos />

        {progresso && (
          <div className="mb-5">
            <p className="text-sm font-medium text-text-muted mb-2" aria-live="polite">
              {t.passoDe(progresso)} · <span className="text-text-main">{t.passos[progresso - 1]}</span>
            </p>
            <div className="h-1 rounded-full bg-surface-2 overflow-hidden" aria-hidden>
              <div className="h-full bg-primary transition-[width] duration-300" style={{ width: `${(progresso / 4) * 100}%` }} />
            </div>
          </div>
        )}

        <ol className="flex flex-col gap-3">
          {t.passos.map((titulo, i) => {
            const feito = concluidos[i] && atual !== i
            const bloqueado = atual !== null && !aberto(i) && !feito
            return (
              <li
                key={titulo}
                className={`rounded-[6px] border transition-colors ${
                  aberto(i) ? 'border-primary/40 bg-surface-1' : 'border-transparent bg-surface-2'
                }`}
              >
                <div className="flex items-center gap-3 px-4 py-3">
                  <span
                    className={`flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                      feito ? 'bg-emerald-500 text-white' : aberto(i) ? 'bg-primary text-white' : 'bg-surface-1 text-text-muted'
                    }`}
                    aria-hidden
                  >
                    {feito ? <Check size={15} /> : i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-base font-medium ${bloqueado ? 'text-text-muted' : 'text-text-main'}`}>
                      {titulo}
                      {feito && <span className="sr-only"> ✓</span>}
                    </span>
                    {feito && resumos[i] && <span className="block truncate text-sm text-text-muted">{resumos[i]}</span>}
                  </span>
                  {feito && (
                    <button
                      type="button"
                      onClick={() => setAtual(i)}
                      className="inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1.5 text-sm font-medium text-primary hover:bg-primary/10 cursor-pointer"
                    >
                      <Pencil size={13} aria-hidden />
                      {t.editar}
                      <span className="sr-only">: {titulo}</span>
                    </button>
                  )}
                  {bloqueado && <ChevronDown size={16} className="text-text-muted" aria-hidden />}
                </div>

                <div
                  ref={(el) => {
                    passos.current[i] = el
                  }}
                  hidden={!aberto(i)}
                  className="px-4 pb-5 pt-1"
                >
                  {i === 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Campo rotulo={t.nome} vazio={t.vazio} className="sm:col-span-2">
                        {(p) => <input {...p} type="text" name="name" autoComplete="name" required maxLength={200} className={CAMPO} />}
                      </Campo>
                      <Campo rotulo={t.email} vazio={t.vazio} conferir={(v) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : t.emailInvalido)}>
                        {(p) => <input {...p} type="email" name="email" autoComplete="email" required maxLength={200} className={CAMPO} />}
                      </Campo>
                      <Campo rotulo={t.telefone} vazio={t.vazio} conferir={(v) => (telefoneDoTalento(v) ? '' : m.telefone)}>
                        {(p) => <input {...p} type="tel" name={C.telefone} autoComplete="tel" required maxLength={30} placeholder="(11) 99999-8888" className={CAMPO} />}
                      </Campo>
                      <div className="sm:col-span-2">
                        <p className={ROTULO} aria-hidden>
                          {t.linkedin} <span>*</span>
                        </p>
                        <CampoDoLinkedin locale={locale} className={CAMPO} placeholder={t.linkedinExemplo} />
                      </div>
                    </div>
                  )}

                  {i === 1 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <p className="sm:col-span-2 flex items-start gap-2 rounded-[6px] bg-surface-2 p-3 text-sm text-text-muted">
                        <Lock size={15} className="mt-0.5 shrink-0 text-primary" aria-hidden />
                        {t.porQue}
                      </p>
                      <Campo rotulo={t.cpf} vazio={t.vazio} conferir={(v) => (cpfValido(v) ? '' : m.cpf)}>
                        {(p) => (
                          <input
                            {...p}
                            type="text"
                            name={C.cpf}
                            inputMode="numeric"
                            autoComplete="off"
                            required
                            maxLength={14}
                            placeholder="000.000.000-00"
                            className={CAMPO}
                            onChange={(e) => {
                              e.currentTarget.value = mascaraDoCpf(e.currentTarget.value)
                              p.onChange(e)
                            }}
                          />
                        )}
                      </Campo>
                      <Campo rotulo={t.rg} vazio={t.vazio} conferir={(v) => (rgValido(v) ? '' : m.rg)}>
                        {(p) => <input {...p} type="text" name={C.rg} autoComplete="off" required maxLength={30} className={CAMPO} />}
                      </Campo>
                      <Campo rotulo={t.nascimento} vazio={t.vazio} conferir={(v) => (nascimentoValido(v) ? '' : m.nascimento)}>
                        {(p) => <input {...p} type="date" name={C.nascimento} autoComplete="bday" required className={CAMPO} />}
                      </Campo>
                      <Campo rotulo={t.estadoCivil} vazio={m.estadoCivil}>
                        {(p) => (
                          <select {...p} name={C.estadoCivil} required defaultValue="" className={CAMPO}>
                            <option value="" disabled>
                              {t.escolha}
                            </option>
                            {ESTADOS_CIVIS.map((e) => (
                              <option key={e} value={e}>
                                {ROTULOS_DO_ESTADO_CIVIL[locale][e]}
                              </option>
                            ))}
                          </select>
                        )}
                      </Campo>
                    </div>
                  )}

                  {i === 2 && (
                    <div className="grid grid-cols-6 gap-4">
                      <Campo
                        rotulo={t.cep}
                        vazio={t.vazio}
                        conferir={(v) => (cepValido(v) ? '' : m.cep)}
                        dica={cep === 'buscando' ? t.buscandoCep : cep === 'nao-achado' ? t.cepNaoAchado : undefined}
                        className="col-span-6 sm:col-span-2"
                      >
                        {(p) => (
                          <div className="relative">
                            <input
                              {...p}
                              type="text"
                              name={C.cep}
                              inputMode="numeric"
                              autoComplete="postal-code"
                              required
                              maxLength={9}
                              placeholder="00000-000"
                              className={CAMPO}
                              onChange={(e) => {
                                e.currentTarget.value = mascaraDoCep(e.currentTarget.value)
                                p.onChange(e)
                                if (cepValido(e.currentTarget.value)) void buscarCep(e.currentTarget.value)
                              }}
                            />
                            {cep === 'buscando' && (
                              <Loader2 size={16} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-text-muted" aria-hidden />
                            )}
                          </div>
                        )}
                      </Campo>
                      <Campo rotulo={t.logradouro} vazio={m.logradouro} className="col-span-6 sm:col-span-4">
                        {(p) => (
                          <input
                            {...p}
                            type="text"
                            name={C.logradouro}
                            autoComplete="address-line1"
                            required
                            maxLength={200}
                            value={endereco.logradouro}
                            className={CAMPO}
                            onChange={(e) => {
                              setEndereco({ ...endereco, logradouro: e.currentTarget.value })
                              p.onChange(e)
                            }}
                          />
                        )}
                      </Campo>
                      <Campo rotulo={t.numero} vazio={m.numero} className="col-span-2">
                        {(p) => <input {...p} ref={numero} type="text" name={C.numero} required maxLength={20} className={CAMPO} />}
                      </Campo>
                      <Campo rotulo={t.complemento} opcional={t.opcional} vazio={t.vazio} className="col-span-4">
                        {(p) => <input {...p} type="text" name={C.complemento} autoComplete="address-line2" maxLength={100} className={CAMPO} />}
                      </Campo>
                      <Campo rotulo={t.bairro} vazio={m.bairro} className="col-span-6 sm:col-span-2">
                        {(p) => (
                          <input
                            {...p}
                            type="text"
                            name={C.bairro}
                            required
                            maxLength={200}
                            value={endereco.bairro}
                            className={CAMPO}
                            onChange={(e) => {
                              setEndereco({ ...endereco, bairro: e.currentTarget.value })
                              p.onChange(e)
                            }}
                          />
                        )}
                      </Campo>
                      <Campo rotulo={t.cidade} vazio={m.cidade} className="col-span-4 sm:col-span-3">
                        {(p) => (
                          <input
                            {...p}
                            type="text"
                            name={C.cidade}
                            autoComplete="address-level2"
                            required
                            maxLength={200}
                            value={endereco.cidade}
                            className={CAMPO}
                            onChange={(e) => {
                              setEndereco({ ...endereco, cidade: e.currentTarget.value })
                              p.onChange(e)
                            }}
                          />
                        )}
                      </Campo>
                      <Campo rotulo={t.uf} vazio={m.uf} className="col-span-2 sm:col-span-1">
                        {(p) => (
                          <select
                            {...p}
                            name={C.uf}
                            autoComplete="address-level1"
                            required
                            value={endereco.uf}
                            className={CAMPO}
                            onChange={(e) => {
                              setEndereco({ ...endereco, uf: e.currentTarget.value })
                              p.onChange(e)
                            }}
                          >
                            <option value="" disabled>
                              —
                            </option>
                            {UFS.map((uf) => (
                              <option key={uf} value={uf}>
                                {uf}
                              </option>
                            ))}
                          </select>
                        )}
                      </Campo>
                    </div>
                  )}

                  {i === 3 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2">
                        <CampoDeCurriculo locale={locale} />
                      </div>
                      <Campo rotulo={t.area} opcional={t.opcional} vazio={t.vazio}>
                        {(p) => (
                          <select {...p} name="area" defaultValue="" className={CAMPO}>
                            <option value="">{t.escolha}</option>
                            {AREAS[locale].map((a) => (
                              <option key={a} value={a}>
                                {a}
                              </option>
                            ))}
                          </select>
                        )}
                      </Campo>
                      <Campo rotulo={t.senioridade} opcional={t.opcional} vazio={t.vazio}>
                        {(p) => (
                          <select {...p} name="senioridade" defaultValue="" className={CAMPO}>
                            <option value="">{t.escolha}</option>
                            {SENIORIDADES[locale].map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        )}
                      </Campo>
                      <Campo rotulo={t.mensagem} opcional={t.opcional} dica={t.mensagemDica} vazio={t.vazio} className="sm:col-span-2">
                        {(p) => <textarea {...p} name={C.mensagem} rows={3} maxLength={2000} className={`${CAMPO} resize-y`} />}
                      </Campo>

                      {/* O aviso de privacidade (RH e jurídico, em Sistema →
                          Contato → Candidaturas, D-67) vem antes do aceite,
                          para ser lido antes de marcar. A action guarda no
                          cadastro uma cópia do que estava valendo. */}
                      {aviso && (
                        <p id={avisoId} className="sm:col-span-2 text-sm leading-relaxed text-text-muted whitespace-pre-line">
                          {aviso}
                        </p>
                      )}
                      <Aceite rotulo={t.aceite} mensagem={m.aceite} descritoPor={aviso ? avisoId : undefined} />

                      {estado && !estado.ok && (
                        <p role="alert" className="sm:col-span-2 text-sm text-red-500">
                          {estado.erro}
                        </p>
                      )}
                    </div>
                  )}

                  {i < 3 ? (
                    atual !== null && (
                      <button
                        type="button"
                        onClick={() => avancar(i)}
                        className="mt-5 inline-flex items-center gap-2 bg-primary hover:bg-primary-dark text-white px-6 py-2.5 rounded-[6px] text-sm font-semibold transition-all cursor-pointer active:scale-95"
                      >
                        {t.continuar}
                        <ArrowRight size={15} aria-hidden />
                      </button>
                    )
                  ) : (
                    <button
                      type="submit"
                      disabled={enviando}
                      className="mt-5 w-full sm:w-auto bg-primary hover:bg-primary-dark text-white px-7 py-3 rounded-[6px] text-sm font-semibold transition-all cursor-pointer shadow-md shadow-primary/20 flex items-center justify-center gap-2 active:scale-95 disabled:cursor-wait disabled:opacity-80"
                    >
                      {enviando ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <Send size={14} aria-hidden />}
                      <span>{enviando ? t.enviando : t.enviar}</span>
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      </form>
    </details>
  )
}

/** O aceite do aviso de privacidade. Obrigatório: sem ele, nem o navegador
 *  nem a action deixam passar. */
function Aceite({ rotulo, mensagem, descritoPor }: { rotulo: string; mensagem: string; descritoPor?: string }) {
  const id = useId()
  const [erro, setErro] = useState(false)
  return (
    <div className="sm:col-span-2">
      <label htmlFor={id} className="flex items-start gap-3 cursor-pointer text-sm leading-relaxed text-text-main">
        <input
          id={id}
          type="checkbox"
          name={C.aceite}
          value="1"
          required
          aria-invalid={erro || undefined}
          aria-describedby={[descritoPor, erro ? `${id}-erro` : null].filter(Boolean).join(' ') || undefined}
          className="mt-0.5 size-5 shrink-0 accent-primary cursor-pointer"
          onInvalid={(e) => {
            e.preventDefault()
            setErro(true)
          }}
          onChange={(e) => e.currentTarget.checked && setErro(false)}
        />
        <span>{rotulo}</span>
      </label>
      {erro && (
        <p id={`${id}-erro`} role="alert" className="mt-1.5 text-sm text-red-500">
          {mensagem}
        </p>
      )}
    </div>
  )
}
