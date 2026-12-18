
import { z } from "zod";

/**
 * Cadastro de usuário
 *
 * O campo tipo não é recebido pelo cadastro público.
 * Todo novo usuário será CLIENTE por padrão.
 */
export const registerSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(2, "O nome deve possuir pelo menos 2 caracteres.")
    .max(150, "O nome deve possuir no máximo 150 caracteres."),

  email: z
    .string()
    .trim()
    .email("Informe um endereço de e-mail válido.")
    .max(191, "O e-mail deve possuir no máximo 191 caracteres.")
    .transform((value) => value.toLowerCase()),

  telefone: z
    .string()
    .trim()
    .max(20, "O telefone deve possuir no máximo 20 caracteres.")
    .nullable()
    .optional()
    .transform((value) => value || null),

  senha: z
    .string()
    .min(8, "A senha deve possuir pelo menos 8 caracteres.")
    .refine(
      (value) => Buffer.byteLength(value, "utf8") <= 72,
      "A senha não pode ultrapassar 72 bytes.",
  ),
});

/**
 * Autenticação
 */
export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Informe um endereço de e-mail válido.")
    .max(191, "E-mail inválido.")
    .transform((value) => value.toLowerCase()),

  senha: z
    .string()
    .min(1, "Informe sua senha."),
});

/**
 * Renovação de sessão
 */
export const refreshTokenSchema = z.object({
  refreshToken: z
    .string()
    .min(1, "Refresh token não informado."),
});

/**
 * Encerramento de sessão
 */
export const logoutSchema = z.object({
  refreshToken: z
    .string()
    .min(1, "Refresh token não informado."),
});

// Tipos inferidos automaticamente pelo Zod
export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;
export type LogoutInput = z.infer<typeof logoutSchema>;
