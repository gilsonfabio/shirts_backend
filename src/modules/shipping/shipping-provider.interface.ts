export interface ShippingQuoteInput {
  cepOrigem: string;
  cepDestino: string;
  pesoGramas: number;
  dimensoesCm: { comprimento: number; largura: number; altura: number };
}

export interface ShippingQuote {
  provider: string;
  serviceCode: string;
  serviceName: string;
  price: number;
  deliveryDays: number;
}

export interface ShippingProviderAdapter {
  readonly name: string;
  quote(input: ShippingQuoteInput): Promise<ShippingQuote[]>;
  track(trackingCode: string): Promise<{ status: string; events: Array<{ occurredAt: Date; description: string }> }>;
}
