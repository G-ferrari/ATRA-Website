/* D-83 — o nome do campo em que o widget do Turnstile põe o token. Módulo à
 * parte porque o formulário (cliente) e a action (servidor) leem o mesmo nome,
 * e `verificacao-humana.ts` puxa o Payload, que não pode ir para o navegador.
 * É o nome padrão do Cloudflare: o widget cria o campo sozinho. */
export const CAMPO_DA_VERIFICACAO = 'cf-turnstile-response'
