'use client'

import { ArrowRight, Sparkles } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { TechHorizontalLine, TechVerticalLine } from '@/components/ui'
import { larguraOticaCss } from '@/lib/logo'
import { CHAVE_DA_PERGUNTA_DA_HOME } from '@/lib/pergunta-da-home'
import { hrefDe } from '@/lib/routes'
import type { Locale } from '@/lib/locales'
import type { BlocoHomeHero } from '@/types/content'

/* Caixa de conversa com a ATRA AI e a esteira de logos de cliente — porte de
 * `legacy/src/App.tsx:2065`.
 *
 * Renderiza **dentro** do herói, sobre o mesmo canvas: no legado é `children` de
 * `AetherFlowHero`. Ver a nota do campo `prompt` em `blocks/index.ts`.
 *
 * O envio leva para /chat com a mensagem digitada, como no gabarito. A rota
 * ainda não existe (MIG-061); até lá o `push` cai no 404 desenhado, que é o
 * mesmo destino que o legado dá a quem tem JavaScript desligado. */

/* Tempo que a esteira leva para andar a largura de um logo (156px + margens). */
const SEGUNDOS_POR_LOGO = 7.5

export function PromptDaIa({
  prompt,
  clientes,
  locale,
}: {
  prompt: NonNullable<BlocoHomeHero['prompt']>
  clientes: BlocoHomeHero['clientes']
  locale: Locale
}) {
  const [texto, setTexto] = useState('')
  const router = useRouter()

  const enviar = () => {
    const limpo = texto.trim()
    if (!limpo) return
    /* D-85 — a marca que deixa o chat enviar sozinho (`lib/pergunta-da-home.ts`). */
    try {
      sessionStorage.setItem(CHAVE_DA_PERGUNTA_DA_HOME, limpo)
    } catch {}
    router.push(`${hrefDe('chat', locale)}?q=${encodeURIComponent(limpo)}`)
  }

  /* A esteira leva a lista **duplicada**: é o que faz a emenda não saltar, já
     que a animação vai de 0 a -50%. Mesmo truque da vitrine vertical de /sobre. */
  const esteira = [...clientes, ...clientes]

  /* ⚠️ A duração acompanha o número de logos. O CSS fixava 26s por volta: com 7
     clientes dá ~50px/s, e cada cliente cadastrado a mais **acelerava** a
     esteira, porque a mesma volta ficava mais longa. Pedido de 29/09: mais
     devagar — 7,5s por logo, metade da velocidade de antes, e igual com 7 ou 20. */
  const duracao = `${Math.max(clientes.length, 1) * SEGUNDOS_POR_LOGO}s`

  return (
    <div className="relative z-10 w-full">
      <section className="py-10 md:py-12 bg-transparent overflow-hidden border-b border-border-main/50 relative z-20">
        {/* Linhas decorativas da seção, na configuração do gabarito
            (`App.tsx:2069`). */}
        <TechHorizontalLine color="orange" align="right" side="top" delay={0.2} />
        <TechVerticalLine color="blue" align="left" alignY="bottom" delay={0.3} />

        <div className="container mx-auto px-4 sm:px-6 max-w-4xl text-center mb-8">
          <div className="w-full max-w-2xl mx-auto">
            <form
              onSubmit={(e) => {
                e.preventDefault()
                enviar()
              }}
              className="w-full"
            >
              {/* A moldura (anel nas cores da marca, halo no foco) mora em
                  `globals.css`, `.moldura-do-prompt`. O `ring` de foco que
                  havia aqui saiu: quem marca o foco agora é ela. */}
              <div className="moldura-do-prompt">
              <div className="bg-surface-2 dark:bg-[#141720] rounded-[12px] p-3 sm:p-4 flex flex-col gap-2 text-left">
                <div className="w-full px-1">
                  <textarea
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        enviar()
                      }
                    }}
                    placeholder={prompt.placeholder ?? undefined}
                    aria-label={prompt.placeholder ?? 'Mensagem'}
                    rows={2}
                    className="w-full bg-transparent text-text-main dark:text-white text-base sm:text-sm focus:outline-none placeholder:text-text-muted/60 resize-none h-11 sm:h-12 border-0 focus:ring-0 p-0 leading-relaxed"
                  />
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-slate-200/50 dark:border-white/5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-subtle select-none pl-1">
                    <Sparkles size={13} className="text-primary" aria-hidden />
                    ATRA AI
                  </span>
                  <button
                    type="submit"
                    disabled={!texto.trim()}
                    title="Enviar mensagem"
                    aria-label="Enviar mensagem"
                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-primary text-white flex items-center justify-center hover:bg-primary-dark disabled:opacity-40 disabled:hover:bg-primary active:scale-95 transition-all shadow-xs cursor-pointer"
                  >
                    <ArrowRight size={14} aria-hidden />
                  </button>
                </div>
              </div>
              </div>
            </form>

            {prompt.disclaimer && (
              <p className="text-xs text-text-muted tracking-wide mt-3 text-center">
                {prompt.disclaimer}
              </p>
            )}
          </div>

          {prompt.title && (
            /* Abaixo da caixa desde 09/10 (pedido do dono): a frase fala dos
               clientes, e assim ela abre a esteira de logos logo adiante em
               vez de separar o herói da caixa. `min-h-[50px] sm:h-[90px]` com
               `flex items-center`: a altura é fixa e o título centraliza
               dentro dela, quebre em uma linha ou em duas. */
            <h2 className="text-xl sm:text-2xl md:text-[28px] font-display text-text-main mt-6 min-h-[50px] sm:h-[90px] flex items-center justify-center tracking-tight leading-tight">
              {prompt.title}
            </h2>
          )}
        </div>

        {clientes.length > 0 && (
          <div className="w-full max-w-7xl mx-auto px-6 mt-12 pt-8 border-t border-slate-200/40 dark:border-slate-800/80">
            <div className="flex flex-col md:flex-row items-center gap-4 md:gap-8">
              <div className="flex-shrink-0 flex items-center gap-6 justify-center md:justify-start w-full md:w-auto">
                {prompt.clientsTitle && (
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-100 uppercase tracking-widest max-w-[180px] leading-relaxed text-center md:text-left whitespace-normal">
                    {prompt.clientsTitle}
                  </span>
                )}
                <div className="hidden md:block w-[1px] h-8 bg-slate-300 dark:bg-slate-700" />
              </div>

              <div className="flex-1 min-w-0 w-full">
                <div className="w-full py-2 bg-transparent overflow-hidden">
                  <div
                    className="w-full overflow-hidden"
                    style={{
                      maskImage: 'linear-gradient(to right, transparent, black 8%, black 92%, transparent)',
                      WebkitMaskImage: 'linear-gradient(to right, transparent, black 8%, black 92%, transparent)',
                    }}
                  >
                    <div className="animate-marquee-horizontal py-1" style={{ animationDuration: duracao }}>
                      {esteira.map((c, i) => (
                        <div
                          key={`${c.name}-${i}`}
                          className="flex items-center justify-center bg-[#f8f8f8] dark:bg-[#f8f8f8] px-5 py-3 rounded-[6px] h-[72px] w-[200px] mx-3.5 shrink-0 shadow-xs hover:scale-105 transition-transform duration-200 cursor-default"
                        >
                          {/* Ajustes do marketing (06/11): caixa maior (era
                              156×56) e todos os logos com o mesmo peso visual —
                              a largura sai da proporção do arquivo
                              (`lib/logo.ts`), como na faixa de parceiros. Antes
                              cada logo enchia a caixa por `max-h`: o comprido
                              (Oncoclínicas) virava um risco e o quadrado
                              parecia maior. "Ampliar o logo" passa a ser só
                              para arquivo com margem que não dá para recortar.
                              0,3 é a altura sobre a largura da área útil
                              (160×48). */}
                          {/* eslint-disable-next-line @next/next/no-img-element -- a caixa é fixa e a largura vem da proporção; o next/image fixaria a caixa pelas dimensões do arquivo */}
                          <img
                            src={c.logo.url}
                            alt={`Logo ${c.name}`}
                            loading="lazy"
                            decoding="async"
                            style={{ width: larguraOticaCss(c.logo, c.enlarge ? 'lg' : 'md', 0.3) }}
                            className="h-auto max-h-full object-contain pointer-events-none opacity-90 hover:opacity-100 transition-all"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
