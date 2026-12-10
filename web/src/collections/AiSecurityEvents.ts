import type { CollectionConfig } from 'payload'

import { isAdmin } from '@/access'
import { TIPOS_DE_EVENTO } from '@/lib/tipos-de-evento-da-ia'

/* D-85 — o registro de segurança da ATRA AI.
 *
 * Até aqui o log guardava só "N trechos, porteiro: x", sem IP nem motivo, e no
 * journald da VM, que pouca gente alcança. Depois do ataque de dezembro não
 * havia como saber o que foi tentado. Cada pedido barrado (limite, verificação
 * humana, histórico adulterado, assunto fora do site) vira uma linha aqui, à
 * vista no admin.
 *
 * ⚠️ **Sem o texto da mensagem.** A conversa não persiste (P-20): guardar o que
 * a pessoa escreveu é decisão da diretoria e do jurídico, não desta tabela. Vai
 * o tipo, o IP mascarado (o mesmo endereço aparece igual, sem dar para lê-lo),
 * o tamanho e a quantidade de mensagens.
 *
 * ⚠️ Só leitura, e só administrador: é evidência, como o consumo da IA. Apagar
 * fica com o administrador e com a limpeza automática de 30 dias. */
export const AiSecurityEvents: CollectionConfig = {
  slug: 'ai-security-events',
  admin: {
    useAsTitle: 'kind',
    defaultColumns: ['createdAt', 'kind', 'ipHash', 'detail'],
    group: { pt: 'Sistema', en: 'System' },
    description: {
      pt: 'Pedidos à ATRA AI barrados pelas defesas do site, dos últimos 30 dias. Sem o texto das mensagens; o IP aparece mascarado.',
      en: 'ATRA AI requests blocked by the site defenses, last 30 days. Without message text; the IP is masked.',
    },
  },
  labels: {
    singular: { pt: 'Evento de segurança da IA', en: 'AI security event' },
    plural: { pt: 'Segurança da IA', en: 'AI security' },
  },
  defaultSort: '-createdAt',
  access: {
    read: isAdmin,
    create: () => false,
    update: () => false,
    delete: isAdmin,
  },
  fields: [
    {
      name: 'kind',
      type: 'select',
      required: true,
      index: true,
      options: TIPOS_DE_EVENTO.map(({ valor, rotulo }) => ({ value: valor, label: rotulo })),
      label: { pt: 'O que aconteceu', en: 'What happened' },
      admin: { readOnly: true },
    },
    {
      name: 'ipHash',
      type: 'text',
      index: true,
      label: { pt: 'IP (mascarado)', en: 'IP (masked)' },
      admin: { readOnly: true },
    },
    {
      name: 'detail',
      type: 'text',
      label: { pt: 'Detalhe', en: 'Detail' },
      admin: { readOnly: true },
    },
    {
      name: 'messages',
      type: 'number',
      label: { pt: 'Mensagens na conversa', en: 'Messages in the conversation' },
      admin: { readOnly: true },
    },
    {
      name: 'length',
      type: 'number',
      label: { pt: 'Tamanho da última mensagem', en: 'Length of the last message' },
      admin: { readOnly: true },
    },
    {
      name: 'locale',
      type: 'text',
      label: { pt: 'Idioma', en: 'Language' },
      admin: { readOnly: true },
    },
  ],
}
