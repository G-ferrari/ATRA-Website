import type { CollectionAfterChangeHook } from 'payload'

import { entregarCadastroAoAtrair, type CadastroParaAtrair } from '@/lib/entrega-ao-atrair'

/* D-84 — a terceira porta da entrega ao ATRAIR: editar o cadastro no admin
 * tenta de novo, como já faz com o RD. É o caminho para o que o ATRAIR
 * recusou (um 400 de campo, a chave errada) e alguém corrigiu, e para o que a
 * varredura desistiu de tentar sozinha.
 *
 * Só na **edição**. A criação é da action, que entrega logo depois de gravar,
 * fora da transação do `create` e com o currículo ainda na memória — aqui,
 * dentro do `create`, o candidato esperaria a resposta do ATRAIR (até 30 s,
 * com o currículo indo junto) para ver "recebido".
 *
 * `context.skipAtrairSync`: a action marca o aviso como enviado com um
 * `update`, e aquele `update` não é "alguém editou". */
export const entregarAoAtrairNaEdicao: CollectionAfterChangeHook = async ({ doc, req, context, operation }) => {
  if (operation !== 'update' || context?.skipAtrairSync) return doc
  const cadastro = doc as CadastroParaAtrair
  if (cadastro.kind !== 'talent-pool' || cadastro.atrair?.syncedAt) return doc
  /* Cadastro de antes de 09/12 (sem CPF, sem endereço): não há o que entregar
     pelo formulário completo, e marcar "recusada" nele a cada "lido" só
     poluiria o admin. */
  if (!cadastro.talent?.cpf) return doc
  await entregarCadastroAoAtrair(req.payload, cadastro, { req })
  return doc
}
