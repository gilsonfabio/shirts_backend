import { z } from "zod";

const nomeSchema = z.string()
  .trim()
  .min(2, "O nome deve ter pelo menos 2 caracteres.")
  .max(150, "O nome deve ter no máximo 150 caracteres.");

const slugSchema = z.string()
  .trim()
  .min(2, "O slug deve ter pelo menos 2 caracteres.")
  .max(191, "O slug deve ter no máximo 191 caracteres.")
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Informe um slug válido, utilizando letras minúsculas, números e hífens.",
  );

const imagemSchema = z.string()
  .trim()
  .max(500, "O endereço da imagem deve ter no máximo 500 caracteres.")
  .nullable()
  .optional();

const corSchema = z.string()
  .trim()
  .regex(
    /^#[0-9A-Fa-f]{6}$/,
    "Informe uma cor hexadecimal válida, no formato #RRGGBB.",
  )
  .nullable()
  .optional();

const identidadeVisualSchema = z.record(
  z.string(),
  z.unknown(),
).nullable().optional();

const dataSchema = z.coerce.date({
  error: "Informe uma data válida.",
}).nullable().optional();

const createCollectionFields = {
  nome: nomeSchema,
  slug: slugSchema,
  descricao: z.string()
    .trim()
    .nullable()
    .optional(),

  imagem_capa: imagemSchema,
  banner: imagemSchema,

  cor_principal: corSchema,
  cor_secundaria: corSchema,
  cor_fundo: corSchema,
  cor_texto: corSchema,

  tipografia: z.string()
    .trim()
    .max(100, "A tipografia deve ter no máximo 100 caracteres.")
    .nullable()
    .optional(),

  identidade_visual: identidadeVisualSchema,

  data_inicio: dataSchema,
  data_fim: dataSchema,

  ativo: z.boolean().optional(),
  destaque: z.boolean().optional(),

  ordem: z.number()
    .int("A ordem deve ser um número inteiro.")
    .min(0, "A ordem não pode ser negativa.")
    .max(2147483647, "A ordem informada é muito alta.")
    .optional(),
};

export const createCollectionSchema = z.object(
  createCollectionFields,
).strict().refine(
  (data) =>
    data.data_inicio == null ||
    data.data_fim == null ||
    data.data_fim > data.data_inicio,
  {
    message: "A data de término deve ser posterior à data de início.",
    path: ["data_fim"],
  },
);

export const updateCollectionSchema = z.object({
  nome: nomeSchema.optional(),
  slug: slugSchema.optional(),
  descricao: z.string().trim().nullable().optional(),

  imagem_capa: imagemSchema,
  banner: imagemSchema,

  cor_principal: corSchema,
  cor_secundaria: corSchema,
  cor_fundo: corSchema,
  cor_texto: corSchema,

  tipografia: z.string()
    .trim()
    .max(100, "A tipografia deve ter no máximo 100 caracteres.")
    .nullable()
    .optional(),

  identidade_visual: identidadeVisualSchema,

  data_inicio: dataSchema,
  data_fim: dataSchema,

  ativo: z.boolean().optional(),
  destaque: z.boolean().optional(),

  ordem: z.number()
    .int("A ordem deve ser um número inteiro.")
    .min(0, "A ordem não pode ser negativa.")
    .max(2147483647, "A ordem informada é muito alta.")
    .optional(),
}).strict().refine(
  (data) => Object.keys(data).length > 0,
  {
    message: "Informe ao menos um campo para atualizar.",
  },
);

export const listCollectionsSchema = z.object({
  busca: z.string().trim().max(191).optional(),

  ativo: z.enum(["true", "false"]).optional(),
  destaque: z.enum(["true", "false"]).optional(),

  pagina: z.coerce.number()
    .int()
    .min(1)
    .default(1),

  limite: z.coerce.number()
    .int()
    .min(1)
    .max(100)
    .default(20),

  ordenar_por: z.enum([
    "nome",
    "ordem",
    "data_inicio",
    "data_fim",
    "created_at",
    "updated_at",
  ]).default("ordem"),

  ordem: z.enum(["asc", "desc"]).default("asc"),
}).strict();

export type CreateCollectionInput = z.infer<
  typeof createCollectionSchema
>;

export type UpdateCollectionInput = z.infer<
  typeof updateCollectionSchema
>;

export type ListCollectionsInput = z.infer<
  typeof listCollectionsSchema
>;
