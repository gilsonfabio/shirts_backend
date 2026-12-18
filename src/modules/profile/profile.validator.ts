import { z } from "zod";

/**
 * Atualização do perfil do usuário.
 *
 * O usuário pode atualizar somente nome e telefone.
 * E-mail e tipo de usuário não são alteráveis por este endpoint.
 */
export const updateProfileSchema = z
  .object({
    nome: z
      .string()
      .trim()
      .min(2, "O nome deve possuir pelo menos 2 caracteres.")
      .max(150, "O nome deve possuir no máximo 150 caracteres.")
      .optional(),

    telefone: z.preprocess(
      (value) => (value === "" ? null : value),
      z
        .string()
        .trim()
        .max(20, "O telefone deve possuir no máximo 20 caracteres.")
        .nullable()
        .optional()
    ),
  })
  .strict()
  .refine(
    (data) =>
      data.nome !== undefined || data.telefone !== undefined,
    {
      message: "Informe pelo menos um campo para atualizar.",
    }
  );

/**
 * Alteração de senha do usuário autenticado.
 */
export const changePasswordSchema = z
  .object({
    senhaAtual: z
      .string()
      .min(1, "Informe sua senha atual.")
      .max(72, "A senha atual é inválida."),

    novaSenha: z
      .string()
      .min(8, "A nova senha deve possuir pelo menos 8 caracteres.")
      .max(72, "A nova senha deve possuir no máximo 72 caracteres."),

    confirmarNovaSenha: z
      .string()
      .min(8, "Confirme sua nova senha.")
      .max(72, "A confirmação deve possuir no máximo 72 caracteres."),
  })
  .strict()
  .refine(
    (data) => data.novaSenha === data.confirmarNovaSenha,
    {
      message: "A confirmação da nova senha não corresponde.",
      path: ["confirmarNovaSenha"],
    }
  )
  .refine(
    (data) => data.senhaAtual !== data.novaSenha,
    {
      message: "A nova senha deve ser diferente da senha atual.",
      path: ["novaSenha"],
    }
  );

export type UpdateProfileInput = z.infer<
  typeof updateProfileSchema
>;

export type ChangePasswordInput = z.infer<
  typeof changePasswordSchema
>;

/**
 * Exclusão lógica da conta do usuário autenticado.
 */
export const deleteAccountSchema = z
  .object({
    senhaAtual: z
      .string()
      .min(1, "Informe sua senha atual.")
      .max(72, "A senha atual é inválida."),
  })
  .strict();

export type DeleteAccountInput = z.infer<
  typeof deleteAccountSchema
>;