export type GatewayPaymentMethod = "PIX" | "CREDITO" | "DEBITO" | "BOLETO";

export interface CreateGatewayChargeInput {
  pedidoId: string;
  pagamentoId: string;
  valor: number;
  metodo: GatewayPaymentMethod;
  parcelas: number;
  cliente: { nome: string; email: string; telefone: string | null };
}

export interface GatewayChargeResult {
  gateway: string;
  transacaoId: string;
  status: "PENDENTE" | "APROVADO" | "RECUSADO";
  codigoAutorizacao?: string | null;
  dadosAdicionais?: Record<string, unknown>;
  expiraEm?: Date | null;
}

export interface GatewayWebhookEvent {
  eventoId: string;
  pagamentoId: string;
  tipoEvento: string;
  payload: unknown;
}

export interface PaymentGatewayAdapter {
  readonly name: string;
  createCharge(input: CreateGatewayChargeInput): Promise<GatewayChargeResult>;
  verifyWebhookSignature(rawBody: Buffer, headers: Record<string, string | string[] | undefined>): Promise<boolean>;
  parseWebhook(rawBody: Buffer, headers: Record<string, string | string[] | undefined>): Promise<GatewayWebhookEvent>;
  refund(input: { transacaoId: string; valor: number; idempotencyKey: string }): Promise<{ transacaoReembolsoId: string; valorReembolsado: number }>;
  getPaymentStatus(transacaoId: string): Promise<{ status: "PENDENTE" | "APROVADO" | "RECUSADO" | "CANCELADO"; codigoAutorizacao?: string | null }>;
}
