
import { z } from "zod";

const uuidSchema = z.string().uuid("ID inválido.");

const nomeSchema = z
  .string()
  .trim()
  .min(2, "O nome deve ter pelo menos 2 caracteres.")
  .max(150, "O nome deve ter no máximo 150 caracteres.");

const slugSchema = z
  .string()
  .trim()
  .min(2, "O slug deve ter pelo menos 2 caracteres.")
  .max(150, "O slug deve ter no máximo 150 caracteres.")
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "O slug deve conter apenas letras minúsculas, números e hífens.",
  );

const descricaoSchema = z
  .string()
  .trim()
  .max(65535, "A descrição é muito longa.")
  .nullable()
  .optional();

const imagemSchema = z
  .string()
  .trim()
  .max(500, "A URL da imagem deve ter no máximo 500 caracteres.")
  .nullable()
  .optional();

const ordemSchema = z
  .number()
  .int("A ordem deve ser um número inteiro.")
  .min(0, "A ordem não pode ser negativa.")
  .max(2147483647, "A ordem informada é muito grande.");

export const createCategorySchema = z
  .object({
    nome: nomeSchema,
    slug: slugSchema,
    descricao: descricaoSchema,
    parent_id: uuidSchema.nullable().optional(),
    imagem: imagemSchema,
    ordem: ordemSchema.optional(),
    ativo: z.boolean().optional(),
  })
  .strict();

export const updateCategorySchema = z
  .object({
    nome: nomeSchema.optional(),
    slug: slugSchema.optional(),
    descricao: descricaoSchema,
    parent_id: uuidSchema.nullable().optional(),
    imagem: imagemSchema,
    ordem: ordemSchema.optional(),
    ativo: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Informe pelo menos um campo para atualização.",
  });

export const listCategoriesSchema = z
  .object({
    nome: z.string().trim().min(1).optional(),
    slug: slugSchema.optional(),
    parent_id: uuidSchema.optional(),
    ativo: z.enum(["true", "false"]).optional(),
    pagina: z.coerce.number().int().min(1).default(1),
    limite: z.coerce.number().int().min(1).max(100).default(20),
    ordenar_por: z
      .enum(["nome", "ordem", "created_at", "updated_at"])
      .default("ordem"),
    ordem: z.enum(["asc", "desc"]).default("asc"),
  })
  .strict();

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type ListCategoriesInput = z.infer<typeof listCategoriesSchema>;
