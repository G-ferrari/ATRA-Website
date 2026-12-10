/* D-85 — a marca que a caixa de conversa da home deixa antes de levar a
 * pergunta para /chat?q=. Só com ela o chat envia a pergunta sozinho: um link
 * de fora com `?q=` não tem como escrever no `sessionStorage` do site, e
 * apenas preenche a caixa. */
export const CHAVE_DA_PERGUNTA_DA_HOME = 'atra-ai:pergunta-da-home'
