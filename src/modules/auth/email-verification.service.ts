import { createHash, randomBytes, randomUUID } from "crypto";

import db from "../../config/database";
import { AuthError } from "./auth.service";

// ==========================================
// TIPOS
// ==========================================

interface EmailVerificationOptions {
  ipAddress?: string | null;
  userAgent?: string | null;
}

interface EmailVerificationToken {
  id: string;
  usuario_id: string;
  token_hash: string;
  expires_at: Date;
  used_at: Date | null;
}

const TOKEN_EXPIRATION_MINUTES = 30;

// ==========================================
// UTILITÁRIOS
// ==========================================

const hashToken = (token: string): string => {
  return createHash("sha256").update(token).digest("hex");
};

// ==========================================
// SERVIÇO DE VERIFICAÇÃO DE E-MAIL
// ==========================================

class EmailVerificationService {
  // ========================================
  // SOLICITAR VERIFICAÇÃO
  // ========================================
    
  async requestEmailVerification(
    usuarioId: string,
    options: EmailVerificationOptions = {}
  ) {
    return db.transaction(async (trx) => {
      const usuario = await trx("sh_usuarios")
        .select("id", "email", "email_verificado_em")
        .where({
          id: usuarioId,
          status: "ATIVO",
        })
        .whereNull("deleted_at")
        .forUpdate()
        .first();

      if (!usuario) {
        throw new AuthError("Usuário não encontrado ou inativo.", 404);
      }

      if (usuario.email_verificado_em) {
        return {
          message: "Este e-mail já foi verificado.",
        };
      }

      const agora = new Date();

      const limiteDiario = new Date(
        agora.getTime() - 24 * 60 * 60 * 1000
      );

      const limiteReenvio = new Date(
        agora.getTime() - 2 * 60 * 1000
      );

      const solicitacoes = await trx("sh_email_verification_tokens")
        .select("id", "created_at")
        .where({ usuario_id: usuario.id })
        .where("created_at", ">=", limiteDiario)
        .orderBy("created_at", "desc");

      if (solicitacoes.length >= 5) {
        throw new AuthError(
          "Limite de solicitações atingido. Tente novamente após 24 horas.",
          429
        );
      }

      if (solicitacoes.length > 0) {
        const ultimaSolicitacao = new Date(
          solicitacoes[0].created_at
        );

        if (ultimaSolicitacao > limiteReenvio) {
          throw new AuthError(
            "Aguarde 2 minutos antes de solicitar outro código.",
            429
          );
        }
      }

      const token = randomBytes(32).toString("hex");
      const tokenHash = hashToken(token);

      const expiresAt = new Date(
        agora.getTime() + TOKEN_EXPIRATION_MINUTES * 60 * 1000
      );

      await trx("sh_email_verification_tokens")
        .where({ usuario_id: usuario.id })
        .whereNull("used_at")
        .update({
          used_at: agora,
          updated_at: agora,
        });

      await trx("sh_email_verification_tokens").insert({
        id: randomUUID(),
        usuario_id: usuario.id,
        token_hash: tokenHash,
        expires_at: expiresAt,
      });

      return {
        message:
          "Se a solicitação for válida, você receberá as instruções para verificar seu e-mail.",
        ...(process.env.NODE_ENV === "development"
          ? { developmentToken: token }
          : {}),
      };
    });
  }

  // ========================================
  // VALIDAR TOKEN
  // ========================================

  async validateToken(token: string) {
    if (!token?.trim()) {
      throw new AuthError("Token de confirmação não informado.", 400);
    }

    const tokenHash = hashToken(token.trim());

    const verificationToken: EmailVerificationToken | undefined =
      await db("sh_email_verification_tokens")
        .where({ token_hash: tokenHash })
        .whereNull("used_at")
        .first();

    if (!verificationToken) {
      throw new AuthError("Token inválido ou já utilizado.", 400);
    }

    if (new Date(verificationToken.expires_at) <= new Date()) {
      throw new AuthError("Token de confirmação expirado.", 400);
    }

    return {
      valid: true,
    };
  }

  // ========================================
  // CONFIRMAR E-MAIL
  // ========================================

  async verifyEmail(token: string) {
    if (!token?.trim()) {
      throw new AuthError("Token de confirmação não informado.", 400);
    }

    const tokenHash = hashToken(token.trim());

    return db.transaction(async (trx) => {
      const verificationToken: EmailVerificationToken | undefined =
        await trx("sh_email_verification_tokens")
          .where({ token_hash: tokenHash })
          .whereNull("used_at")
          .forUpdate()
          .first();

      if (!verificationToken) {
        throw new AuthError("Token inválido ou já utilizado.", 400);
      }

      if (new Date(verificationToken.expires_at) <= new Date()) {
        throw new AuthError("Token de confirmação expirado.", 400);
      }

      const usuario = await trx("sh_usuarios")
        .select("id", "email_verificado_em")
        .where({
          id: verificationToken.usuario_id,
          status: "ATIVO",
        })
        .whereNull("deleted_at")
        .first();

      if (!usuario) {
        throw new AuthError("Usuário não encontrado ou inativo.", 400);
      }

      if (usuario.email_verificado_em) {
        throw new AuthError("Este e-mail já foi verificado.", 400);
      }

      const now = new Date();

      await trx("sh_usuarios")
        .where({ id: usuario.id })
        .update({
          email_verificado_em: now,
          updated_at: now,
        });

      const updated = await trx("sh_email_verification_tokens")
        .where({ id: verificationToken.id })
        .whereNull("used_at")
        .update({
          used_at: now,
          updated_at: now,
        });

      if (updated !== 1) {
        throw new AuthError("Token já utilizado.", 400);
      }

      await trx("sh_email_verification_tokens")
        .where({ usuario_id: usuario.id })
        .whereNull("used_at")
        .update({
          used_at: now,
          updated_at: now,
        });

      return {
        message: "E-mail verificado com sucesso.",
      };
    });
  }
}

export default new EmailVerificationService();
