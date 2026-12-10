'use client'

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

import { CAMPO_DA_VERIFICACAO } from '@/lib/campo-da-verificacao'

/* D-83 — o widget do Cloudflare Turnstile, para todo formulário público.
 *
 * O layout lê a chave do site (global `tracking`) e a entrega por contexto:
 * cada formulário só põe `<VerificacaoHumana />` dentro do `<form>`, sem
 * receber prop nova nem saber de onde a chave vem. Sem chave, nada é
 * desenhado e nenhum script do Cloudflare entra na página — o HTML fica como
 * era antes.
 *
 * O widget cria sozinho o `<input type="hidden" name="cf-turnstile-response">`
 * dentro do caixa, e o `FormData` do envio leva o token junto. */

const ContextoDaVerificacao = createContext<string | null>(null)

/** A chave do site, para quem desenha o widget fora de um `<form>` (o chat, D-85). */
export function useChaveDaVerificacao(): string | null {
  return useContext(ContextoDaVerificacao)
}

export function ProvedorDaVerificacao({ chave, children }: { chave: string | null; children: ReactNode }) {
  return <ContextoDaVerificacao.Provider value={chave}>{children}</ContextoDaVerificacao.Provider>
}

type OpcoesDoTurnstile = {
  sitekey: string
  appearance?: 'always' | 'execute' | 'interaction-only'
  theme?: 'auto' | 'light' | 'dark'
  language?: string
  'response-field-name'?: string
  'refresh-expired'?: 'auto' | 'manual' | 'never'
  'before-interactive-callback'?: () => void
  'after-interactive-callback'?: () => void
  callback?: (token: string) => void
  'expired-callback'?: () => void
  'error-callback'?: () => void
}
type Turnstile = {
  render: (alvo: HTMLElement, opcoes: OpcoesDoTurnstile) => string | undefined
  reset: (id: string) => void
  remove: (id: string) => void
}
declare global {
  interface Window {
    turnstile?: Turnstile
  }
}

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

/* Um carregamento por página, mesmo com três formulários nela (a home tem o
 * contato e a newsletter). */
let carregando: Promise<Turnstile> | null = null
export function carregarTurnstile(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile)
  carregando ??= new Promise<Turnstile>((resolver, rejeitar) => {
    const script = document.createElement('script')
    script.src = SCRIPT
    script.async = true
    script.onload = () => (window.turnstile ? resolver(window.turnstile) : rejeitar(new Error('turnstile')))
    /* Bloqueador de anúncio ou rede fora: o envio sai sem token e o servidor
     * responde com a mensagem de "atualize a página". Zerar deixa a próxima
     * montagem tentar de novo. */
    script.onerror = () => {
      carregando = null
      rejeitar(new Error('turnstile'))
    }
    document.head.appendChild(script)
  })
  return carregando
}

export function VerificacaoHumana() {
  const chave = useContext(ContextoDaVerificacao)
  const alvo = useRef<HTMLDivElement>(null)
  /* ⚠️ `contents` enquanto o widget está invisível — que é quase sempre: com
   * `interaction-only` o Cloudflare só mostra a caixa quando desconfia. Os
   * formulários usam `space-y-*`, que no Tailwind 4 é `margin-bottom` em todo
   * filho menos o último; um `<div>` vazio ali somaria o espaçamento inteiro à
   * altura do formulário. Com `display: contents` ele não tem caixa, e a
   * margem não existe. Quando a caixa aparece vira `block`, e o espaçamento
   * passa a valer, como o de qualquer campo. */
  const [aparente, setAparente] = useState(false)

  useEffect(() => {
    const caixa = alvo.current
    if (!chave || !caixa) return
    let vivo = true
    let id: string | undefined

    carregarTurnstile()
      .then((turnstile) => {
        if (!vivo) return
        id = turnstile.render(caixa, {
          sitekey: chave,
          appearance: 'interaction-only',
          theme: 'auto',
          language: 'auto',
          'response-field-name': CAMPO_DA_VERIFICACAO,
          'refresh-expired': 'auto',
          'before-interactive-callback': () => setAparente(true),
          'after-interactive-callback': () => setAparente(false),
        })
      })
      .catch(() => {})

    /* ⚠️ O token vale **uma** conferência. Depois de um envio recusado por
     * outro motivo (e-mail errado, banco fora), o segundo clique mandaria o
     * mesmo token e o Cloudflare recusaria. Renovar logo depois do envio: o
     * `setTimeout` deixa o React montar o `FormData` antes — ele o faz no
     * mesmo evento, no listener da raiz, que roda depois deste. */
    const formulario = caixa.closest('form')
    const renovar = () =>
      setTimeout(() => {
        if (id) window.turnstile?.reset(id)
      }, 0)
    formulario?.addEventListener('submit', renovar)

    return () => {
      vivo = false
      formulario?.removeEventListener('submit', renovar)
      if (id) window.turnstile?.remove(id)
    }
  }, [chave])

  if (!chave) return null
  return <div ref={alvo} className={aparente ? 'block' : 'contents'} />
}
