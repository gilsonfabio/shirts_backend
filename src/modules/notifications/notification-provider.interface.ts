export interface OrderNotification {
  destinatario: string;
  nome: string;
  numeroPedido: string;
  tipo: "PEDIDO_CRIADO" | "PAGAMENTO_APROVADO" | "PEDIDO_ENVIADO" | "PEDIDO_ENTREGUE" | "PEDIDO_CANCELADO" | "REEMBOLSO_PROCESSADO";
  dados?: Record<string, unknown>;
}

export interface NotificationProviderAdapter {
  readonly name: string;
  sendOrderNotification(notification: OrderNotification): Promise<void>;
}
