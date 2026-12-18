import { z } from "zod";

export const verifyEmailSchema = z.object({
  token: z
    .string()
    .trim()
    .min(1, "Token de confirmação não informado."),
});

export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;
