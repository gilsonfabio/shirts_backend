import { createHash, randomBytes, randomUUID } from "crypto";

import bcrypt from "bcrypt";

import db from "../../config/database";
import { AuthError } from "./auth.service";

// ==========================================
// TIPOS
// ==========================================

interface RequestOptions {
  ipAddress?: string | null;
  userAgent?: string | null;
}

interface PasswordResetToken {
  id: string;
  usuario_id: string;
  token_hash: string;
  expires_at: Date;
  used_at: Date | null;
}

const RESET_TOKEN_EXPIRATION_MINUTES = 30;

// ==========================================
// UTILITÁRIOS
// ==========================================

const hashToken = (token: string): string => {
  return createHash("sha256").update(token).digest("hex");
};

// ==========================================
// SERVIÇO DE RECUPERAÇÃO DE SENHA
// ==========================================

class PasswordResetService {
  // ========================================
  // SOLICITAR RECUPERAÇÃO
  // ========================================

  async requestPasswordReset(
    email: string,
    options: RequestOptions = {}
  ) {
    const normalizedEmail = email.trim().toLowerCase();

    const usuario = await db("sh_usuarios")
      .select("id")
      .where({ email: normalizedEmail })
      .where({ status: "ATIVO" })
      .whereNull("deleted_at")
      .first();

    // Não revelar se o e-mail está cadastrado.
    if (!usuario) {
      return {
        message:
          "Se o e-mail estiver cadastrado, você receberá instruções para redefinir sua senha.",
      };
    }

    const token = randomBytes(32).toString("hex");
    const tokenHash = hashToken(token);

    const expiresAt = new Date(
      Date.now() +
        RESET_TOKEN_EXPIRATION_MINUTES * 60 * 1000
    );

    await db.transaction(async (trx) => {
      // Invalidar solicitações anteriores ainda não utilizadas.
      await trx("sh_password_reset_tokens")
        .where({
          usuario_id: usuario.id,
        })
        .whereNull("used_at")
        .update({
          used_at: new Date(),
        });

      await trx("sh_password_reset_tokens").insert({
        id: randomUUID(),
        usuario_id: usuario.id,
        token_hash: tokenHash,
        expires_at: expiresAt,
        ip_address: options.ipAddress ?? null,
        user_agent: options.userAgent ?? null,
      });
    });

    return {
      message:
        "Se o e-mail estiver cadastrado, você receberá instruções para redefinir sua senha.",

      // Disponibilizar o token somente em desenvolvimento.
      ...(process.env.NODE_ENV === "development"
        ? { developmentToken: token }
        : {}),
    };
  }

  // ========================================
  // VALIDAR TOKEN
  // ========================================

  async validateToken(token: string) {
    if (!token?.trim()) {
      throw new AuthError(
        "Token de recuperação não informado.",
        400
      );
    }

    const tokenHash = hashToken(token.trim());

    const resetToken: PasswordResetToken | undefined =
      await db("sh_password_reset_tokens")
        .where({
          token_hash: tokenHash,
        })
        .whereNull("used_at")
        .first();

    if (!resetToken) {
      throw new AuthError(
        "Token inválido ou já utilizado.",
        400
      );
    }

    if (new Date(resetToken.expires_at) <= new Date()) {
      throw new AuthError(
        "Token de recuperação expirado.",
        400
      );
    }

    return {
      valid: true,
      usuarioId: resetToken.usuario_id,
    };
  }

  // ========================================
  // REDEFINIR SENHA
  // ========================================

  async resetPassword(
    token: string,
    senha: string
    ) {
    if (!token?.trim()) {
        throw new AuthError(
        "Token de recuperação não informado.",
        400
        );
    }

    if (!senha || senha.length < 8) {
        throw new AuthError(
        "A senha deve possuir pelo menos 8 caracteres.",
        400
        );
    }

    if (Buffer.byteLength(senha, "utf8") > 72) {
        throw new AuthError(
        "A senha deve possuir no máximo 72 bytes.",
        400
        );
    }

    const tokenHash = hashToken(token.trim());

    const senhaHash = await bcrypt.hash(senha, 12);

    return db.transaction(async (trx) => {
        const resetToken: PasswordResetToken | undefined =
        await trx("sh_password_reset_tokens")
            .where({
            token_hash: tokenHash,
            })
            .whereNull("used_at")
            .forUpdate()
            .first();

        if (!resetToken) {
            throw new AuthError(
                "Token inválido ou já utilizado.",
                400
            );
        }

        if (new Date(resetToken.expires_at) <= new Date()) {
            throw new AuthError(
                "Token de recuperação expirado.",
                400
            );
        }

        const usuario = await trx("sh_usuarios")
            .select("id")
            .where({
                id: resetToken.usuario_id,
                status: "ATIVO",
            })
            .whereNull("deleted_at")
            .first();

        if (!usuario) {
            throw new AuthError(
                "Usuário não encontrado ou inativo.",
                400
            );
        }

        await trx("sh_usuarios")
            .where({ id: usuario.id })
            .update({
                senha: senhaHash,
                updated_at: new Date(),
            });

        // Consumir o token de recuperação.
        const updated = await trx("sh_password_reset_tokens")
            .where({ id: resetToken.id })
            .whereNull("used_at")
            .update({
                used_at: new Date(),
                updated_at: new Date(),
            });

            if (updated !== 1) {
                throw new AuthError(
                    "Token já utilizado.",
                    400
                );
            }

        // Encerrar todas as sessões do usuário.
        await trx("sh_refresh_tokens")
            .where({
                usuario_id: usuario.id,
            })
            .whereNull("revoked_at")
            .update({
                revoked_at: new Date(),
            });

        // Invalidar outras solicitações de recuperação.
        await trx("sh_password_reset_tokens")
            .where({
                usuario_id: usuario.id,
            })
            .whereNull("used_at")
            .update({
                used_at: new Date(),
                updated_at: new Date(),
            });

        return {
            message: "Senha redefinida com sucesso.",
        };
    });
  }

}

export default new PasswordResetService();
