
import { z } from "zod";

const nomeSchema = z.string()
  .trim()
  .min(2, "O nome deve ter pelo menos 2 caracteres.")
  .max(191, "O nome deve ter no máximo 191 caracteres.");

const slugSchema = z.string()
  .trim()
  .min(2, "O slug deve ter pelo menos 2 caracteres.")
  .max(191, "O slug deve ter no máximo 191 caracteres.")
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Informe um slug válido, utilizando letras minúsculas, números e hífens.",
  );

const precoSchema = z.number()
  .finite("Informe um preço válido.")
  .positive("O preço deve ser maior que zero.")
  .max(9999999999.99, "O preço informado é muito alto.");

export const createProductSchema = z.object({
  nome: nomeSchema,
  slug: slugSchema,
  descricao: z.string().trim().max(10000).nullable().optional(),
  marca: z.string().trim().max(100).nullable().optional(),
  tipo: z.string().trim().max(50).nullable().optional(),
  preco: precoSchema,
  preco_promocional: z.number()
    .finite()
    .positive()
    .max(9999999999.99)
    .nullable()
    .optional(),
  destaque: z.boolean().optional(),
  ativo: z.boolean().optional(),
  meta_titulo: z.string().trim().max(191).nullable().optional(),
  meta_descricao: z.string().trim().max(255).nullable().optional(),
}).strict().refine(
  (data) =>
    data.preco_promocional == null ||
    data.preco_promocional < data.preco,
  {
    message: "O preço promocional deve ser menor que o preço original.",
    path: ["preco_promocional"],
  },
);

export const updateProductSchema = z.object({
  nome: nomeSchema.optional(),
  slug: slugSchema.optional(),
  descricao: z.string().trim().max(10000).nullable().optional(),
  marca: z.string().trim().max(100).nullable().optional(),
  tipo: z.string().trim().max(50).nullable().optional(),
  preco: precoSchema.optional(),
  preco_promocional: z.number()
    .finite()
    .positive()
    .max(9999999999.99)
    .nullable()
    .optional(),
  destaque: z.boolean().optional(),
  ativo: z.boolean().optional(),
  meta_titulo: z.string().trim().max(191).nullable().optional(),
  meta_descricao: z.string().trim().max(255).nullable().optional(),
}).strict().refine(
  (data) => Object.keys(data).length > 0,
  {
    message: "Informe ao menos um campo para atualizar.",
  },
);

export const listProductsSchema = z.object({
  busca: z.string().trim().max(191).optional(),
  marca: z.string().trim().max(100).optional(),
  tipo: z.string().trim().max(50).optional(),
  ativo: z.enum(["true", "false"]).optional(),
  destaque: z.enum(["true", "false"]).optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(100).default(20),
  ordenar_por: z.enum([
    "nome",
    "preco",
    "created_at",
    "updated_at",
  ]).default("created_at"),
  ordem: z.enum(["asc", "desc"]).default("desc"),
}).strict();

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type ListProductsInput = z.infer<typeof listProductsSchema>;
