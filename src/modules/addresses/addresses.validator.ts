import { z } from "zod";

const telefoneSchema = z
  .string()
  .trim()
  .min(10, "Informe um telefone válido.")
  .max(20, "O telefone deve ter no máximo 20 caracteres.");

const cepSchema = z
  .string()
  .trim()
  .regex(/^\d{5}-?\d{3}$/, "Informe um CEP válido.");

const identificacaoSchema = z
  .string()
  .trim()
  .min(2, "A identificação deve ter pelo menos 2 caracteres.")
  .max(50, "A identificação deve ter no máximo 50 caracteres.");

const destinatarioSchema = z
  .string()
  .trim()
  .min(2, "O destinatário deve ter pelo menos 2 caracteres.")
  .max(150, "O destinatário deve ter no máximo 150 caracteres.");

const estadoSchema = z
  .string()
  .trim()
  .length(2, "Informe a sigla do estado.")
  .transform((value) => value.toUpperCase());

const textoObrigatorio = (campo: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, `Informe ${campo}.`)
    .max(max, `${campo} deve ter no máximo ${max} caracteres.`);

const textoOpcional = (campo: string, max: number) =>
  z.preprocess(
    (value) => (value === "" ? null : value),
    z
      .string()
      .trim()
      .max(max, `${campo} deve ter no máximo ${max} caracteres.`)
      .nullable()
      .optional()
  );

export const createAddressSchema = z
  .object({
    identificacao: identificacaoSchema,
    destinatario: destinatarioSchema,
    telefone: telefoneSchema,
    cep: cepSchema,
    estado: estadoSchema,
    cidade: textoObrigatorio("a cidade", 100),
    bairro: textoObrigatorio("o bairro", 100),
    logradouro: textoObrigatorio("o logradouro", 150),
    numero: textoObrigatorio("o número", 20),
    complemento: textoOpcional("O complemento", 100),
    referencia: textoOpcional("A referência", 150),
    principal: z.boolean().optional().default(false),
  })
  .strict();

export const updateAddressSchema = z
  .object({
    identificacao: identificacaoSchema.optional(),
    destinatario: destinatarioSchema.optional(),
    telefone: telefoneSchema.optional(),
    cep: cepSchema.optional(),
    estado: estadoSchema.optional(),
    cidade: textoObrigatorio("a cidade", 100).optional(),
    bairro: textoObrigatorio("o bairro", 100).optional(),
    logradouro: textoObrigatorio("o logradouro", 150).optional(),
    numero: textoObrigatorio("o número", 20).optional(),
    complemento: textoOpcional("O complemento", 100),
    referencia: textoOpcional("A referência", 150),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Informe pelo menos um campo para atualizar.",
  });

export const setPrimaryAddressSchema = z
  .object({
    principal: z.literal(true),
  })
  .strict();

export type CreateAddressInput = z.infer<typeof createAddressSchema>;
export type UpdateAddressInput = z.infer<typeof updateAddressSchema>;
export type SetPrimaryAddressInput = z.infer<
  typeof setPrimaryAddressSchema
>;

export const lookupCepSchema = z
  .object({
    cep: cepSchema,
  })
  .strict();

export type LookupCepInput = z.infer<typeof lookupCepSchema>;
