'use client'

import { Download } from 'lucide-react'
import { useActionState, useEffect, useRef } from 'react'

import { baixarMaterial, type ResultadoDownload } from '@/actions/materiais'
import { CAMPO_ISCA } from '@/lib/anti-spam'
import { VerificacaoHumana } from '@/components/forms/verificacao-humana'
import { useRastrearEnvio } from '@/lib/use-rastrear-envio'

/* MIG-104 — o formulário que troca contato por download, na página do material,
 * depois do texto (task 046).
 *
 * Só é montado quando o material tem PDF (`resources.file`), decisão da página.
 * O sucesso mostra o botão com a URL pré-assinada — que expira em 15 minutos,
 * então o texto avisa para baixar agora, não guardar o link.
 *
 * Mesmos padrões de `formulario.tsx`: carimbo por ref, escondidos antes dos
 * reais, sem fieldset. */

/* Com borda desde a task 046. No herói azul o campo branco se destacava
 * sozinho; no painel claro do fim da página ficava branco sobre quase branco,
 * sem contorno. A borda também faz o `focus:border-primary/60` funcionar — sem
 * ela, e com o `focus:outline-none`, quem navega por teclado não via em que
 * campo estava. */
const CAMPO =
  'w-full bg-surface-2 dark:bg-white/5 border border-slate-300 dark:border-white/15 rounded-[6px] px-4 py-3 text-base sm:text-sm text-text-main placeholder:text-text-muted/60 focus:outline-none focus:border-primary/60'

export function DownloadGate({ resourceId }: { resourceId: number }) {
  const carimbo = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (carimbo.current) carimbo.current.value = String(Date.now())
  }, [])

  const [estado, acao, enviando] = useActionState(
    async (_a: ResultadoDownload | null, dados: FormData) => baixarMaterial(dados),
    null as ResultadoDownload | null,
  )

  /* MIG-156: os dois eventos da spec — o envio do formulário e o download em
     si. No-op sem GTM ou sem consentimento de estatística. */
  useRastrearEnvio(Boolean(estado?.ok), 'form_submit', { form_type: 'material-download' })
  useRastrearEnvio(Boolean(estado?.ok), 'resource_download', { resource_id: resourceId })

  if (estado?.ok) {
    return (
      <div role="status" className="space-y-3">
        <a href={estado.url} className="pill-btn-primary inline-flex" download>
          <Download size={16} aria-hidden /> Baixar o PDF
        </a>
        <p className="text-sm text-text-muted">
          O link vale por 15 minutos — baixe agora em vez de guardar.
        </p>
      </div>
    )
  }

  return (
    <form action={acao} aria-busy={enviando} className="space-y-3 max-w-md">
      <input type="hidden" name="resourceId" value={resourceId} />
      <input ref={carimbo} type="hidden" name="carimbo" defaultValue="0" />
      <input type="text" name={CAMPO_ISCA} tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      {/* D-83: invisível quase sempre; sem a chave do Turnstile no admin, nada. */}
      <VerificacaoHumana />

      <input name="name" placeholder="Seu nome" aria-label="Nome" className={CAMPO} />
      <input name="email" type="email" required placeholder="E-mail corporativo" aria-label="E-mail" className={CAMPO} />
      <input name="company" placeholder="Empresa (opcional)" aria-label="Empresa" className={CAMPO} />

      {estado && !estado.ok && (
        /* O par claro: o `red-400` foi escolhido para o herói azul, e no painel
           claro do fim da página (task 046) ficava abaixo de 3:1. */
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {estado.erro}
        </p>
      )}

      <button type="submit" className="pill-btn-primary" disabled={enviando}>
        {enviando ? 'Liberando…' : 'Receber o material'}
      </button>
    </form>
  )
}
