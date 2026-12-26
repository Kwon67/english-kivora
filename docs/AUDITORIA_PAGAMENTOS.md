# Auditoria de pagamentos do Kivora English

**Decisão de lançamento** — manter vendas reais suspensas até validar a operação fiscal, os documentos publicados e os fluxos em ambiente Stripe de teste. As verificações são de código, permissões, dependências e funcionamento local com respostas simuladas. Não houve compras reais nem teste de intrusão.

| Área | Correção e critério de verificação |
| --- | --- |
| Integração | Checkout por cartão, portal, preço mensal e webhook Stripe. Removidos provedor anterior, rota, exceções de CSP e configurações da aplicação. Migrações históricas e registros anteriores foram preservados. |
| Pro | A identidade vem da sessão autenticada. O servidor verifica papel, assinatura vinculada, plano, referência, ambiente e validade antes de atender recursos pagos. Administradores mantêm o acesso previsto pelo projeto. A chave privada fica no servidor. |
| Cobrança | Validação do valor exato, moeda, quantidade, período, cliente, modo, checkout e assinatura. Um checkout pendente por conta. Limites de frequência, tamanho e verificação de assinatura do corpo original. A função de banco registra cada evento e altera o acesso em uma transação. |
| Sincronização | Retorno pela API, webhook e revisão diária limitada. A falha de uma fatura antiga não substitui o estado atual da assinatura. A renovação cancelada não gera lembrete. |
| Direitos | Aceite obrigatório e versionado antes de iniciar a compra. Cancelamento separado da desistência. Solicitação de estorno vinculada à fatura original e chave de idempotência. Em caso de reembolso ou contestação, vínculo verificado pela fatura e assinatura. |
| Privacidade | Aviso LGPD, controle opcional de métricas, exportação com registros de pagamento e proteção contra perda do vínculo de cobrança na exclusão da conta. Nenhum número de cartão é solicitado pelo aplicativo. |
| Supabase | Conferir RLS e ausência de permissões diretas em quatro tabelas financeiras, função de cobrança restrita ao servidor e proteção do papel administrativo. A migração de proteção também registra o aceite no histórico quando o pagamento é processado. |
| Dependências | Correções de versões transitivas no lockfile. Reexecutar a auditoria a cada atualização. Um resultado sem alertas conhecidos não elimina riscos futuros. |

## Pendências operacionais e fiscais

- Seguir o [roteiro de ativação e homologação](STRIPE_SETUP.md). Usar MFA e acompanhar falhas de cobrança, contestações, reembolsos pendentes e direitos dos titulares. Conferir o relatório de segurança do Supabase, inclusive proteção nativa contra senhas vazadas e funções de ranking e permissão com privilégios elevados. Não remover funções usadas pelas políticas sem validar o impacto.
- Validar com contador no município o enquadramento da atividade, se pode atuar como pessoa física ou se deve formalizar empresa, inscrição, regime, tributos, retenções, emissor de NFS-e e obrigações acessórias. Definir quais dados fiscais precisam ser coletados e em que momento. Nem o recibo Stripe nem este projeto emitem uma NFS-e automaticamente.
- Validar com assessoria jurídica identificação do fornecedor e controlador, atendimento, notificações, condições comerciais, contratos com operadores, transferências internacionais, tratamento de menores, política de retenção por categoria e processo de exclusão nos fornecedores. Documentar justificativa, prazos e responsável por cada tratamento.
- O painel de cobrança não substitui a escrituração. Conferir se os termos da hospedagem autorizam uso comercial antes de vender.

## Fontes de referência

[CDC, especialmente art. 49](https://planalto.gov.br/ccivil_03/leis/l8078compilado.htm) · [Comércio eletrônico](https://planalto.gov.br/ccivil_03/_ato2011-2014/2013/decreto/d7962.htm) · [LGPD](https://planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm) · [ANPD e incidentes](https://www.gov.br/anpd/pt-br/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis) · [NFS-e](https://www.gov.br/pt-br/servicos/emitir-nota-fiscal-de-servico-eletronica) · [Termos da Vercel](https://vercel.com/legal/terms)
