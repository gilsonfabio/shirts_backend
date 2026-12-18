
import { z } from "zod";

// Identificadores
const uuidSchema = z.string().uuid("ID inválido.");

// Quantidade
const quantidadeSchema = z
  .number()
  .int("A quantidade deve ser um número inteiro.")
  .min(1, "A quantidade deve ser maior que zero.")
  .max(100, "A quantidade máxima por item é 100.");

// Adicionar item ao carrinho
export const addCartItemSchema = z
  .object({
    variacao_id: uuidSchema,

    quantidade: quantidadeSchema.default(1),
  })
  .strict();

// Atualizar quantidade do item
export const updateCartItemSchema = z
  .object({
    quantidade: quantidadeSchema,
  })
  .strict();

// Identificação do item
export const cartItemParamsSchema = z
  .object({
    itemId: uuidSchema,
  })
  .strict();

// Exportação dos tipos
export type AddCartItemInput = z.infer<
  typeof addCartItemSchema
>;

export type UpdateCartItemInput = z.infer<
  typeof updateCartItemSchema
>;

export type CartItemParamsInput = z.infer<
  typeof cartItemParamsSchema
>;
