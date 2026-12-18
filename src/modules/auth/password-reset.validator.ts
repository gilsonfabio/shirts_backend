import { z } from "zod";

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Informe um e-mail válido.")
    .max(191, "O e-mail deve ter no máximo 191 caracteres.")
    .toLowerCase(),
});

export const resetPasswordSchema = z
  .object({
    token: z
      .string()
      .trim()
      .min(1, "Token de recuperação não informado."),

    senha: z
      .string()
      .min(8, "A senha deve ter pelo menos 8 caracteres.")
      .refine(
        (value) => Buffer.byteLength(value, "utf8") <= 72,
        "A senha deve ter no máximo 72 bytes."
      ),

    confirmarSenha: z.string().min(
      1,
      "Confirme sua nova senha."
    ),
  })
  .refine(
    (data) => data.senha === data.confirmarSenha,
    {
      message: "As senhas não coincidem.",
      path: ["confirmarSenha"],
    }
  );

export type ForgotPasswordInput = z.infer<
  typeof forgotPasswordSchema
>;

export type ResetPasswordInput = z.infer<
  typeof resetPasswordSchema
>;