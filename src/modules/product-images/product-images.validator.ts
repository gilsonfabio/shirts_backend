import { z } from "zod";

const uuidSchema = z.string().uuid("ID inválido.");

const urlSchema = z
  .string()
  .trim()
  .min(1, "A URL da imagem é obrigatória.")
  .max(500, "A URL deve ter no máximo 500 caracteres.");

const caminhoSchema = z
  .string()
  .trim()
  .max(500, "O caminho deve ter no máximo 500 caracteres.")
  .nullable()
  .optional();

const textoAlternativoSchema = z
  .string()
  .trim()
  .max(255, "O texto alternativo deve ter no máximo 255 caracteres.")
  .nullable()
  .optional();

const ordemSchema = z
  .number()
  .int("A ordem deve ser um número inteiro.")
  .min(0, "A ordem não pode ser negativa.")
  .max(2147483647);

const multipartOrdemSchema = z.preprocess(
  (value) => {
    if (value === undefined || value === "") return undefined;
    if (typeof value === "string") return Number(value);
    return value;
  },
  ordemSchema.optional(),
);

const multipartBooleanSchema = z.preprocess(
  (value) => {
    if (value === undefined || value === "") return undefined;

    if (value === "true") return true;
    if (value === "false") return false;

    return value;
  },
  z.boolean().optional(),
);

const multipartUuidSchema = z.preprocess(
  (value) => {
    if (value === undefined || value === "") return undefined;
    return value;
  },
  uuidSchema.nullable().optional(),
);

const multipartTextoSchema = z.preprocess(
  (value) => {
    if (value === undefined || value === "") return undefined;
    return value;
  },
  textoAlternativoSchema,
);

export const createProductImageSchema = z
  .object({
    produto_id: uuidSchema,
    variacao_id: uuidSchema.nullable().optional(),
    url: urlSchema,
    caminho: caminhoSchema,
    texto_alternativo: textoAlternativoSchema,
    ordem: ordemSchema.optional(),
    principal: z.boolean().optional(),
    ativo: z.boolean().optional(),
  })
  .strict();

export const uploadProductImagesSchema = z
  .object({
    produto_id: uuidSchema,
    variacao_id: multipartUuidSchema,
    texto_alternativo: multipartTextoSchema,
    ordem: multipartOrdemSchema,
    principal: multipartBooleanSchema,
  })
  .strict();

export const updateProductImageSchema = z
  .object({
    variacao_id: uuidSchema.nullable().optional(),
    url: urlSchema.optional(),
    caminho: caminhoSchema,
    texto_alternativo: textoAlternativoSchema,
    ordem: ordemSchema.optional(),
    principal: z.boolean().optional(),
    ativo: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Informe ao menos um campo para atualizar.",
  });

export const listProductImagesSchema = z
  .object({
    produto_id: uuidSchema.optional(),

    produto_ids: z
      .string()
      .transform((value) => value.split(",").map((id) => id.trim()))
      .pipe(
        z
          .array(uuidSchema)
          .min(1, "Informe ao menos um produto.")
          .max(100, "É permitido consultar até 100 produtos por vez.")
          .refine(
            (ids) => new Set(ids).size === ids.length,
            "Não informe IDs de produtos duplicados.",
          ),
      )
      .optional(),

    variacao_id: uuidSchema.optional(),
    ativo: z.enum(["true", "false"]).optional(),
    principal: z.enum(["true", "false"]).optional(),
    pagina: z.coerce.number().int().min(1).default(1),
    limite: z.coerce.number().int().min(1).max(100).default(20),
    ordenar_por: z
      .enum(["ordem", "created_at", "updated_at"])
      .default("ordem"),
    ordem: z.enum(["asc", "desc"]).default("asc"),
  })
  .strict()
  .refine((data) => !(data.produto_id && data.produto_ids), {
    message: "Informe produto_id ou produto_ids, não ambos.",
    path: ["produto_ids"],
  });

export type CreateProductImageInput = z.infer<
  typeof createProductImageSchema
>;

export type UploadProductImagesInput = z.infer<
  typeof uploadProductImagesSchema
>;

export type UpdateProductImageInput = z.infer<
  typeof updateProductImageSchema
>;

export type ListProductImagesInput = z.infer<
  typeof listProductImagesSchema
>;