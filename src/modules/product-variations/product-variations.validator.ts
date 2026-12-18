
import { z } from "zod";

const uuidSchema = z.string().uuid("ID inválido.");

const skuSchema = z
  .string()
  .trim()
  .min(2, "O SKU deve ter pelo menos 2 caracteres.")
  .max(100, "O SKU deve ter no máximo 100 caracteres.");

const tamanhoSchema = z
  .string()
  .trim()
  .min(1, "O tamanho é obrigatório.")
  .max(30, "O tamanho deve ter no máximo 30 caracteres.");

const corSchema = z
  .string()
  .trim()
  .min(2, "A cor deve ter pelo menos 2 caracteres.")
  .max(50, "A cor deve ter no máximo 50 caracteres.");

const corHexadecimalSchema = z
  .string()
  .trim()
  .regex(
    /^#([0-9A-Fa-f]{6})$/,
    "A cor hexadecimal deve estar no formato #RRGGBB.",
  );

const precoSchema = z
  .number()
  .finite("O preço deve ser um número válido.")
  .positive("O preço deve ser maior que zero.")
  .max(9999999999.99, "O preço informado é muito alto.");

const quantidadeSchema = z
  .number()
  .int("A quantidade deve ser um número inteiro.")
  .min(0, "A quantidade não pode ser negativa.")
  .max(2147483647, "A quantidade informada é muito alta.");

// Cadastro de variação
export const createProductVariationSchema = z
  .object({
    produto_id: uuidSchema,

    sku: skuSchema,

    tamanho: tamanhoSchema,

    cor: corSchema,

    cor_hexadecimal: corHexadecimalSchema.nullable().optional(),

    preco: precoSchema.nullable().optional(),

    quantidade_estoque: quantidadeSchema.optional(),

    ativo: z.boolean().optional(),
  })
  .strict();

// Atualização de variação
export const updateProductVariationSchema = z
  .object({
    sku: skuSchema.optional(),

    tamanho: tamanhoSchema.optional(),

    cor: corSchema.optional(),

    cor_hexadecimal: corHexadecimalSchema.nullable().optional(),

    preco: precoSchema.nullable().optional(),

    quantidade_estoque: quantidadeSchema.optional(),

    ativo: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Informe pelo menos um campo para atualizar.",
  });

// Listagem de variações
export const listProductVariationsSchema = z
  .object({
    produto_id: uuidSchema.optional(),

    busca: z.string().trim().max(100).optional(),

    tamanho: z.string().trim().max(30).optional(),

    cor: z.string().trim().max(50).optional(),

    ativo: z.enum(["true", "false"]).optional(),

    pagina: z.coerce.number().int().min(1).default(1),

    limite: z.coerce.number().int().min(1).max(100).default(20),

    ordenar_por: z
      .enum([
        "sku",
        "tamanho",
        "cor",
        "preco",
        "quantidade_estoque",
        "created_at",
        "updated_at",
      ])
      .default("created_at"),

    ordem: z.enum(["asc", "desc"]).default("desc"),
  })
  .strict();

export type CreateProductVariationInput = z.infer<
  typeof createProductVariationSchema
>;

export type UpdateProductVariationInput = z.infer<
  typeof updateProductVariationSchema
>;

export type ListProductVariationsInput = z.infer<
  typeof listProductVariationsSchema
>;
