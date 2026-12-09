import { Upload } from 'lucide-react'

import { BancoDeTalentosEmPassos } from '@/components/forms/banco-de-talentos-em-passos'
import { TechCornerBraces } from '@/components/ui'
import type { Locale } from '@/lib/locales'
import type { BlocoJobsList } from '@/types/content'

import { TextoDestacado } from './texto-destacado'

/* Cartão "Banco de Talentos" — porte de `legacy/src/pages/Careers.tsx:450`.
 *
 * ⚠️ Fica **dentro** da seção de vagas, sob a grade, e não numa faixa própria no
 * fim da página: é para lá que os cards de vaga do legado apontam
 * (`href="#banco-talentos"`). MIG-050 o portou como um `ctaContact` final, e a
 * página nasceu com a ordem trocada e 700px a menos.
 *
 * O envio é a Server Action `enviarFormulario` (kind `talent-pool`), que grava
 * em form-submissions e depois entrega ao ATRAIR e ao RD, cada um por si
 * (D-84). Os rótulos não vêm do CMS: são chrome de formulário, não texto de
 * marketing (D-22). Quem edita a página muda o painel da esquerda e o aviso de
 * privacidade, não os campos. */

export function BancoDeTalentos({
  banco,
  locale,
}: {
  banco: NonNullable<BlocoJobsList['talentBank']>
  locale: Locale
}) {
  return (
    <div
      id="banco-talentos"
      className="bg-surface-1  rounded-[6px] shadow-xl overflow-hidden max-w-5xl mx-auto flex flex-col lg:flex-row relative scroll-mt-32"
    >
      {/* Painel temático (D-31): claro no tema claro, grafite no escuro. */}
      <div className="lg:w-5/12 bg-surface-2 dark:bg-linear-to-br dark:from-[#12151c] dark:via-[#1a2130] dark:to-[#0e1015] p-8 lg:p-12 text-slate-900 dark:text-white flex flex-col justify-center relative">
        <TechCornerBraces color="blue" position="top-left" size={14} />
        <div className="relative z-10">
          {banco.eyebrow && (
            <span className="text-primary font-bold uppercase tracking-wider text-xs mb-3 block">{banco.eyebrow}</span>
          )}
          {banco.title && (
            <h3 className="text-2xl lg:text-3xl font-display leading-tight mb-4">
              {/* ⚠️ Laranja e **sem** `font-normal`: `Careers.tsx:456` usa só
                  `text-secondary`, enquanto o padrão do `TextoDestacado` é
                  `text-primary font-normal`. As duas diferenças importam — a
                  cor à vista, o peso na largura do trecho. */}
              <TextoDestacado texto={banco.title} destaque={banco.highlight} className="text-secondary" />
            </h3>
          )}
          {banco.description && (
            <p className="text-slate-600 dark:text-white/70 text-sm leading-relaxed mb-6">{banco.description}</p>
          )}

          {banco.note && (
            <div className="flex items-center gap-4 bg-slate-100 dark:bg-white/5  p-4 rounded-[6px]">
              <Upload size={20} className="text-primary shrink-0" aria-hidden />
              <p className="text-sm text-slate-600 dark:text-white/80 leading-relaxed">{banco.note}</p>
            </div>
          )}
        </div>
      </div>

      <div className="lg:w-7/12 p-6 sm:p-8 lg:p-10 flex flex-col justify-center">
        {/* D-84 (09/12): o formulário completo, em 4 passos, atrás do convite
            "Não achou sua vaga?". Os campos, as regras e o envio moram no
            componente; daqui vai só o aviso de privacidade do admin.

            ⚠️ NÃO existe seletor de vaga ali, e é decisão (D-33): este
            formulário é para quem NÃO encontrou vaga que sirva. Quem
            encontrou se candidata na página da vaga, no ATRAIR. */}
        <BancoDeTalentosEmPassos locale={locale} aviso={banco.aviso ?? null} />
      </div>
    </div>
  )
}
