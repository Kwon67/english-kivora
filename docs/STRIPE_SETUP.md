# Stripe: assinatura do Kivora Pro

O site já cria o preço (R$ 29,90 por mês) sozinho na primeira compra. Você só precisa de duas variáveis na Vercel.

## Variáveis (Vercel > Settings > Environment Variables)

| Nome | Preview | Production |
| --- | --- | --- |
| `STRIPE_SECRET_KEY` | chave `sk_test_...` | chave `sk_live_...` |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` do webhook de teste | `whsec_...` do webhook de produção |
| `STRIPE_PRO_PRICE_ID` (opcional) | só se quiser fixar um preço já criado | idem |

Marque as duas como Sensitive. Depois de salvar, faça um novo deploy: o site só lê as variáveis no deploy.

## Webhook

Endpoint: `https://kivoraenglish.com.br/api/webhooks/stripe`

Eventos:

- `checkout.session.completed`
- `checkout.session.async_payment_succeeded`
- `invoice.paid`
- `invoice.payment_failed`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `charge.refunded`
- `charge.dispute.created`

Crie um webhook igual no modo de teste (para a prévia) e outro no modo live (para produção). Cada um tem o seu `whsec_`.

## Segurança que já vem no código

- O Pro só libera depois que a Stripe confirma, pela API, uma assinatura ativa de R$ 29,90/mês, em BRL, do mesmo modo (teste ou live) da chave.
- Evento de teste nunca mexe na produção, e vice-versa.
- Segunda assinatura da mesma pessoa é cancelada na hora (o reembolso dela é feito no painel da Stripe).
- Reembolso total ou contestação encerram o Pro e cancelam a assinatura. Reembolso parcial não.
- Pagamento recusado dá 3 dias de carência, sem esticar a cada nova tentativa.
- Cancelar mantém o Pro até o fim do mês já pago.
