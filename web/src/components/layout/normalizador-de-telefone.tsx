'use client'

import { useEffect } from 'react'

import { telefoneE164 } from '@/lib/telefone'

/* Põe todo campo de telefone do site no formato `+5511999998888` (ver
 * `lib/telefone.ts`), ao sair do campo e de novo no envio.
 *
 * Um só ouvinte na janela, e não um componente de campo, porque os telefones
 * moram em oito formulários diferentes — inclusive os montados pelo marketing
 * no admin — e o script do RD captura **qualquer** formulário da página. Campo
 * novo entra sozinho, desde que seja `type="tel"` ou `name="phone"`.
 *
 * ⚠️ O envio é ouvido na **captura** da `window`: é a primeira parada do
 * evento, antes do ouvinte do RD (que lê o campo para a conversão) e do React
 * (que monta o `FormData` da Server Action). Na bolha, os dois já teriam lido
 * o valor cru.
 *
 * ⚠️ O valor é trocado pelo setter nativo e seguido de um evento `input`: é
 * assim que um campo controlado (o do diagnóstico) fica sabendo. Atribuir
 * `campo.value` direto deixaria o estado do React com o texto antigo, e o
 * próximo render desfaria a troca. */

const SELETOR = 'input[type="tel"], input[name="phone"]'

const setter = () => Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set

function normalizar(campo: HTMLInputElement) {
  const novo = telefoneE164(campo.value)
  if (novo === campo.value) return
  setter()?.call(campo, novo)
  campo.dispatchEvent(new Event('input', { bubbles: true }))
}

export function NormalizadorDeTelefone() {
  useEffect(() => {
    const aoSair = (e: FocusEvent) => {
      if (e.target instanceof HTMLInputElement && e.target.matches(SELETOR)) normalizar(e.target)
    }
    const aoEnviar = (e: SubmitEvent) => {
      if (!(e.target instanceof HTMLFormElement)) return
      e.target.querySelectorAll<HTMLInputElement>(SELETOR).forEach(normalizar)
    }

    window.addEventListener('focusout', aoSair, true)
    window.addEventListener('submit', aoEnviar, true)
    return () => {
      window.removeEventListener('focusout', aoSair, true)
      window.removeEventListener('submit', aoEnviar, true)
    }
  }, [])

  return null
}
