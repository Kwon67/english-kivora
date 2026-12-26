# Kivora Pro • lançamento e operação

O plano existente custa R$ 29,90 por mês, em BRL, para uma única assinatura por conta. Checkout e portal são hospedados pela Stripe. Não há formulário de cartão local. O retorno do navegador apenas pede uma conferência no servidor.

## Configuração

1. Use uma conta Stripe habilitada para pagamentos recorrentes no Brasil. Separe ambientes de teste e produção, inclusive projetos Supabase, clientes e segredos. Não coloque chaves no repositório ou no chat.
2. Em uma implantação de teste acessível à Stripe, crie um destino de eventos do tipo snapshot para a própria conta. Use o caminho `/api/webhooks/stripe`. Em produção use `https://kivoraenglish.com.br/api/webhooks/stripe`, sem redirecionamentos. Verifique se a proteção de acesso da prévia permite a entrega. Use a versão da API do SDK travado, atualmente `2026-12-16.endive`.
3. Selecione `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated`, `customer.subscription.deleted`, `charge.refunded` e `charge.dispute.created`. Ative recibos, notificações de estorno e alertas de falha do webhook na Stripe.
4. Na Vercel, salve como Sensitive a chave privada `STRIPE_SECRET_KEY` (sk_test_ em Preview ou sk_live_ em Production) e o segredo de assinatura `STRIPE_WEBHOOK_SECRET` (whsec_ do destino correspondente). Não é preciso chave pública. Se usar chave restrita, habilite apenas as operações usadas em `src/features/billing/providers/stripe.ts`, inclusive leitura de eventos, faturas e pagamentos, cancelamento e estorno. A criação do preço e da configuração de portal é automática. `STRIPE_PRO_PRICE_ID` é opcional.
5. Verifique `NEXT_PUBLIC_SITE_URL`, credenciais Supabase, `SUPABASE_SERVICE_ROLE_KEY` exclusivamente no servidor e `CRON_SECRET`. Consulte o histórico antes de aplicar migrações. Não reaplique versões existentes. Para lembretes por e-mail, configure `RESEND_API_KEY` e `RESEND_FROM` de domínio verificado, sem sandbox. A conciliação funciona mesmo sem e-mail.
6. Para vendas reais, informe `SELLER_NAME`, `SELLER_DOCUMENT` e `SELLER_ADDRESS`. Esses dados aparecerão publicamente. Valide com profissional o cadastro PF ou PJ, a identificação exigida, o endereço apropriado e a operação antes de preencher. A aplicação confere o formato básico e a presença dos dados. Não verifica registro na Receita. Não use dados fictícios nem publique endereço particular sem avaliar as consequências.
7. Confirme hospedagem com permissão para atividade comercial. Publique novamente após mudar variáveis. Confira a identificação nas páginas de oferta, termos e privacidade. Revogue credenciais obsoletas no provedor anterior e desative webhooks e implantações antigas que as tenham recebido.

## Homologação obrigatória antes da primeira venda

- Com membro de teste, conferir preço e aceite desmarcado. Verificar bloqueio sem aceite, cartão recusado, autenticação adicional, compra concluída e duas abas simultâneas. Conferir recibo e acesso pelo servidor.
- Em modo de teste, usar o relógio de teste da Stripe quando aplicável. Verificar renovação, falha, tolerância, atualização do cartão, cancelamento, retomada, fim do período e bloqueio de nova cobrança.
- Reenviar eventos. Conferir que acesso, data e vínculo permanecem corretos e que falha antiga não substitui pagamento atual. Testar indisponibilidade temporária do banco e reentrega.
- Testar arrependimento integral, reembolso parcial, disputa, assinatura encerrada e exclusão de conta. Verificar o extrato na Stripe. Não realizar testes com cartões reais ou dados de usuários.
- Validar exportação, exclusão, contato, acesso às versões dos documentos e métricas desligadas. Arquivar o texto publicado e incrementar as versões quando mudar os termos ou o aviso.

## Rotina operacional

- Diariamente comparar Stripe, extrato bancário, documentos fiscais e `billing_events`. Usar fatura, pagamento e estorno como referências. Não somar eventos como receita, pois uma mesma venda gera várias notificações. Separar bruto, taxas, líquido, estornos, disputas e repasses. Conciliar datas de competência e caixa com o contador. Guardar documentos com acesso restrito.
- O cron protegido roda às 12h UTC e revisa até 100 eventos das últimas 48 horas. Monitorar falhas, atrasos, alertas `stripe_reconciliation_review` e eventos além desse limite. Conferir o painel e reenviar eventos ausentes. Dimensionar uma fila paginada antes de exceder a capacidade. O webhook permanece o caminho primário.
- Em caso de arrependimento, confirmar imediatamente o recebimento, interromper a renovação e acompanhar a devolução até a liquidação. O aplicativo registra solicitação e envio à Stripe para a cobrança inicial elegível. O protocolo não comprova crédito. Verificar pedidos sem envio, estornos pendentes ou falhos, contestações e duplicidades diariamente. Resolver manualmente pelo painel com conferência prévia do pagamento, inclusive se o consumidor já cancelou ou perdeu acesso. Não solicitar cartão por e-mail. Ajustar o documento fiscal com o contador.
- Para suspender novas vendas, configure `STRIPE_CHECKOUT_DISABLED=true` e publique novamente. Mantenha chaves e webhooks ativos para gerenciar assinantes. Expire checkouts em aberto no provedor.
- Proteger consoles com MFA, restringir permissões, rotacionar segredos e testar restauração de backup. Em incidente, conter, preservar evidências, documentar impacto e avaliar comunicações à ANPD e aos titulares. Quando houver risco ou dano relevante, o prazo geral é três dias úteis, observadas as regras aplicáveis.
