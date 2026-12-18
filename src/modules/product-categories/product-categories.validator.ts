
import { z } from "zod";

const uuidSchema = z.string().uuid("ID inválido.");

export const assignProductsToCategorySchema = z
  .object({
    categoria_id: uuidSchema,
    produtos_ids: z
      .array(uuidSchema)
      .min(1, "Informe pelo menos um produto.")
      .max(100, "É permitido vincular no máximo 100 produtos por operação.")
      .refine(
        (ids) => new Set(ids).size === ids.length,
        "A lista contém produtos duplicados.",
      ),
  })
  .strict();

export const assignCategoriesToProductSchema = z
  .object({
    produto_id: uuidSchema,
    categorias_ids: z
      .array(uuidSchema)
      .min(1, "Informe pelo menos uma categoria.")
      .max(100, "É permitido vincular no máximo 100 categorias por operação.")
      .refine(
        (ids) => new Set(ids).size === ids.length,
        "A lista contém categorias duplicadas.",
      ),
  })
  .strict();

export const listProductCategoriesSchema = z
  .object({
    produto_id: uuidSchema.optional(),
    categoria_id: uuidSchema.optional(),
    pagina: z.coerce.number().int().min(1).default(1),
    limite: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export const updateProductCategoriesSchema = z
  .object({
    produto_id: uuidSchema,
    categorias_ids: z
      .array(uuidSchema)
      .max(100, "É permitido vincular no máximo 100 categorias.")
      .refine(
        (ids) => new Set(ids).size === ids.length,
        "A lista contém categorias duplicadas.",
      ),
  })
  .strict();

export type AssignProductsToCategoryInput = z.infer<
  typeof assignProductsToCategorySchema
>;

export type AssignCategoriesToProductInput = z.infer<
  typeof assignCategoriesToProductSchema
>;

export type ListProductCategoriesInput = z.infer<
  typeof listProductCategoriesSchema
>;

export type UpdateProductCategoriesInput = z.infer<
  typeof updateProductCategoriesSchema
>;
