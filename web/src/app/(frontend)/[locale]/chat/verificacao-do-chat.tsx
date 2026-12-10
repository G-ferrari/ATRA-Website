'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { carregarTurnstile, useChaveDaVerificacao } from '@/components/forms/verificacao-humana'

/* D-85 — a verificação humana do D-83 no chat.
 *
 * O chat não envia por `FormData`, então não serve o `<VerificacaoHumana />`
 * dos formulários, que deixa o token num campo escondido. Aqui o widget entrega
 * o token por callback, e `pedirToken()` espera por ele quando a primeira
 * pergunta sai antes de o Cloudflare responder (a caixa da home manda a
 * pergunta assim que a página abre).
 *
 * O token vale uma conferência só. O servidor troca a primeira por um passe de
 * 1 hora, e é o passe que as mensagens seguintes mostram: o widget só volta a
 * ser usado se o passe vencer ou for recusado.
 *
 * Sem chave do site no admin, nada é desenhado, `pedirToken()` responde `null`
 * na hora e o chat funciona como antes. */

const ESPERA_MAXIMA_MS = 10_000

export function useVerificacaoDoChat() {
  const chave = useChaveDaVerificacao()
  const caixa = useRef<HTMLDivElement>(null)
  const token = useRef<string | null>(null)
  const espera = useRef<((t: string | null) => void) | null>(null)
  const id = useRef<string | undefined>(undefined)
  const [aparente, setAparente] = useState(false)

  useEffect(() => {
    const alvo = caixa.current
    if (!chave || !alvo) return
    let vivo = true
    carregarTurnstile()
      .then((turnstile) => {
        if (!vivo) return
        id.current = turnstile.render(alvo, {
          sitekey: chave,
          appearance: 'interaction-only',
          theme: 'auto',
          language: 'auto',
          'refresh-expired': 'auto',
          callback: (t) => {
            token.current = t
            espera.current?.(t)
            espera.current = null
          },
          'expired-callback': () => {
            token.current = null
          },
          'before-interactive-callback': () => setAparente(true),
          'after-interactive-callback': () => setAparente(false),
        })
      })
      .catch(() => {
        /* Script bloqueado: a primeira pergunta sai sem token e o servidor
           responde a mensagem de "atualize a página". */
        espera.current?.(null)
        espera.current = null
      })
    return () => {
      vivo = false
      if (id.current) window.turnstile?.remove(id.current)
    }
  }, [chave])

  /** O token para mandar agora (gasto aqui: o widget já começa a gerar o
   *  próximo), ou `null` sem verificação ligada. */
  const pedirToken = useCallback(async (): Promise<string | null> => {
    if (!chave) return null
    const pronto =
      token.current ??
      (await new Promise<string | null>((resolver) => {
        espera.current = resolver
        setTimeout(() => {
          if (espera.current === resolver) {
            espera.current = null
            resolver(null)
          }
        }, ESPERA_MAXIMA_MS)
      }))
    token.current = null
    if (pronto && id.current) window.turnstile?.reset(id.current)
    return pronto
  }, [chave])

  const widget = chave ? <div ref={caixa} className={aparente ? 'flex justify-center pt-2' : 'contents'} /> : null

  return { widget, pedirToken }
}
