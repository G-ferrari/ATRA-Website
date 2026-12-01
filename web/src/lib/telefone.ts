/* Telefone no formato que o RD Station Marketing aceita: E.164, `+5511999998888`.
 *
 * O RD recusa a combinação do campo `phone` com "Telefone principal" quando o
 * valor chega como a pessoa digitou ("(11) 99999-8888"), e marca o formulário
 * com "Você pode estar perdendo dados" (pedido da Taci, 01/12). Vale para os
 * dois caminhos por onde o lead chega lá: o envio do servidor
 * (`lib/rd-marketing.ts`) e a captura de formulário do script de
 * monitoramento, que lê o campo direto da página — esse só vê o que estiver no
 * `<input>` na hora do envio, e é por isso que `NormalizadorDeTelefone`
 * reescreve o campo no navegador.
 *
 * ⚠️ Só reescreve o que dá para ler sem chutar. Número sem DDD (8 ou 9
 * dígitos) ou com contagem estranha volta **como veio**: inventar DDD ou país
 * gravaria o telefone de outra pessoa. O site é brasileiro, então 10 ou 11
 * dígitos sem `+` são lidos como DDD + número do Brasil — um número americano
 * digitado sem `+1` sai errado, e quem é de fora costuma digitar o `+`. */

/** E.164 admite até 15 dígitos; menos de 8 não é telefone de ninguém. */
const MIN_INTERNACIONAL = 8
const MAX_INTERNACIONAL = 15

export function telefoneE164(valor: string): string {
  const bruto = valor.trim()
  if (!bruto) return ''

  let digitos = bruto.replace(/\D/g, '')
  if (!digitos) return bruto

  // `+` digitado ou `00` (prefixo internacional discado): o país já está ali.
  const internacional = bruto.startsWith('+') || digitos.startsWith('00')
  if (internacional) {
    digitos = digitos.replace(/^00/, '')
    return digitos.length >= MIN_INTERNACIONAL && digitos.length <= MAX_INTERNACIONAL ? `+${digitos}` : bruto
  }

  // `0` na frente do DDD é o prefixo de longa distância: "011 99999-8888".
  digitos = digitos.replace(/^0+/, '')

  if (digitos.length === 10 || digitos.length === 11) return `+55${digitos}`
  if ((digitos.length === 12 || digitos.length === 13) && digitos.startsWith('55')) return `+${digitos}`
  return bruto
}
