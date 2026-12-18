import { z } from "zod";

const uuid = z.string().uuid("ID inválido.");

export const checkoutSchema = z.object({
  endereco_id: uuid,
  metodo_pagamento: z.enum(["PIX", "CREDITO", "DEBITO", "BOLETO", "MANUAL"]),
  quantidade_parcelas: z.number().int().min(1).max(12).default(1),
  frete_opcao_id: uuid,
  observacoes: z.string().trim().max(1000).nullable().optional(),
}).strict();

export const listOrdersSchema = z.object({
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(100).default(20),
  status: z.string().trim().max(30).optional(),
  busca: z.string().trim().max(100).optional(),
}).strict();

export const orderIdParamsSchema = z.object({ id: uuid }).strict();
export type CheckoutInput = z.infer<typeof checkoutSchema>;
export type ListOrdersInput = z.infer<typeof listOrdersSchema>;
