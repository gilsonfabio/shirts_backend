# Shirts — módulo de pedidos (implementação inicial)

## O que foi adicionado

- Checkout autenticado, com snapshot do cliente, endereço, produtos, variações, SKU e preços.
- Número público sequencial `SH-AAAA-000001`, com sequência anual bloqueada em transação. O prefixo é configurável por `pedido_prefixo`.
- Chave de idempotência obrigatória no cabeçalho `Idempotency-Key`.
- Reserva de estoque transacional e liberação automática após o prazo.
- Prazos padrão: PIX/crédito/débito 30 minutos, boleto 48 horas e pagamento manual 24 horas.
- Pagamentos em tentativas independentes; confirmação consome estoque reservado e impede duas aprovações para o mesmo pedido.
- Reembolsos parciais e totais, com limite pelo valor efetivamente pago.
- Histórico de eventos/status do pedido.
- Cadastro manual de opções de frete. O checkout recebe apenas `frete_opcao_id`; o backend determina o preço.
- Fila MySQL com tentativas e reprocessamento automático para expiração de reservas.
- Interfaces para futura integração de gateways e transportadoras, sem afirmar que há integração externa ativa.

## Endpoints

### Cliente autenticado

- `GET /api/cart`
- `POST /api/orders/checkout`
- `GET /api/orders`
- `GET /api/orders/:id`
- `PATCH /api/orders/:id/cancel`
- `GET /api/order-history/:pedidoId`
- `POST /api/payments/orders/:pedidoId/attempts`
- `GET /api/shipping-options`

Exemplo do checkout:

```json
{
  "endereco_id": "UUID_DO_ENDERECO",
  "metodo_pagamento": "PIX",
  "quantidade_parcelas": 1,
  "frete_opcao_id": "UUID_DA_OPCAO_DE_FRETE",
  "observacoes": null
}
```

Enviar também `Idempotency-Key: <chave-unica-da-operacao>`.

### Administração (`ADMIN`)

- `GET /api/admin/orders`
- `GET /api/admin/orders/:id`
- `PATCH /api/admin/orders/:id/status` — body `{ "status": "ENVIADO" }`, por exemplo.
- `POST /api/payments/admin/:pagamentoId/approve` — aprovação manual somente para método `MANUAL`.
- `POST /api/refunds`
- `PATCH /api/refunds/:id/process`
- `PATCH /api/admin/order-deliveries/:pedidoId`
- `GET /api/admin/order-settings`
- `PUT /api/admin/order-settings/:chave`
- `POST /api/admin/processing-queue/process`
- `POST /api/admin/processing-queue/:id/retry`
- `GET /api/shipping-options/admin?incluir_inativos=true`
- `POST /api/shipping-options`
- `PATCH /api/shipping-options/:id`
- `DELETE /api/shipping-options/:id` (soft delete)

## Configurações disponíveis

Valores ficam em `sh_pedido_configuracoes`, como JSON:

- `pedido_prefixo`: texto; padrão `SH`.
- `reserva_pix_minutos`: número; padrão `30`.
- `reserva_credito_minutos`: número; padrão `30`.
- `reserva_debito_minutos`: número; padrão `30`.
- `reserva_boleto_horas`: número; padrão `48`.
- `reserva_manual_horas`: número; padrão `24`.
- `parcelamento_maximo`: número; padrão `12`.

O parcelamento é registrado sem juros nesta etapa (`valor_juros = 0`), pois nenhuma regra/taxa de juros foi definida e nenhum gateway está conectado.

## Estados

- Pedido: `AGUARDANDO_PAGAMENTO`, `EM_PREPARACAO`, `ENVIADO`, `ENTREGUE`, `CANCELADO`.
- Pagamento: `PENDENTE`, `APROVADO`, `RECUSADO`, `CANCELADO`, `REEMBOLSADO`.
- Reserva: `ATIVA`, `CONSUMIDA`, `LIBERADA`, `EXPIRADA`.
- Reembolso: `SOLICITADO`, `PROCESSANDO`, `REEMBOLSADO`, `PARCIAL`, `FALHOU`.

## Importante antes de produção

1. Execute `yarn migrate:latest` no ambiente de desenvolvimento após revisar o backup e a conexão configurada. Antes de usar `yarn start`, execute `yarn build` para regenerar `dist` com os módulos novos.
2. O ZIP de origem não continha `node_modules`, e a instalação de dependências neste ambiente de análise expirou; por isso o `yarn tsc --noEmit` não pôde ser validado aqui. A verificação sintática dos 105 arquivos TypeScript passou.
3. Não há credenciais nem contratos de gateway no projeto recebido. A criação de cobranças, assinatura criptográfica de webhooks e estorno remoto dependem do adapter concreto do provedor; não há endpoint público de webhook habilitado nesta etapa. Foram adicionadas interfaces para gateways, transportadoras e notificações, mas nenhuma integração externa está ativa.
4. O worker da fila está no processo da API e verifica tarefas a cada 15 segundos. Em produção com múltiplas instâncias, a atualização condicional do status da tarefa impede que duas instâncias processem a mesma tarefa simultaneamente.
5. A aprovação de pagamentos de cartão/PIX/boleto deve ser chamada somente depois que o adapter validar a assinatura do webhook do provedor. A aprovação manual via API está limitada a pagamentos `MANUAL`.
