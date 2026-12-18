import bcrypt from "bcrypt";
import jwt, { type JwtPayload } from "jsonwebtoken";
import { createHash, randomBytes, randomUUID } from "crypto";

import db from "../../config/database";
import { jwtConfig } from "../../config/jwt.config";

// ==========================================
// TIPOS
// ==========================================

interface RegisterInput {
  nome: string;
  email: string;
  telefone?: string | null;
  senha: string;
}

interface LoginInput {
  email: string;
  senha: string;
}

interface TokenPayload extends JwtPayload {
  sub: string;
  tipo: string;
  jti?: string;
}

interface Usuario {
  id: string;
  nome: string;
  email: string;
  telefone: string | null;
  senha: string;
  tipo: string;
  status: string;
  email_verificado_em: Date | null;
  created_at: Date;
}

interface RefreshToken {
  id: string;
  usuario_id: string;
  token_hash: string;
  expires_at: Date;
  revoked_at: Date | null;
}

interface TokenOptions {
  ipAddress?: string | null;
  userAgent?: string | null;
}

// ==========================================
// ERROS
// ==========================================

export class AuthError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 400
  ) {
    super(message);
    this.name = "AuthError";
  }
}

// ==========================================
// UTILITÁRIOS
// ==========================================

const hashToken = (token: string): string => {
  return createHash("sha256").update(token).digest("hex");
};

const durationToMs = (duration: string | number): number => {
  if (typeof duration === "number") {
    return duration * 1000;
  }

  const match = duration.match(/^(\d+)([smhd])$/);

  if (!match) {
    throw new Error(`Duração JWT inválida: ${duration}`);
  }

  const value = Number(match[1]);

  const units: Record<string, number> = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };

  return value * units[match[2]];
};

// ==========================================
// SERVIÇO DE AUTENTICAÇÃO
// ==========================================

class AuthService {
  private readonly saltRounds = 12;
  
  private readonly emailVerificationExpirationMinutes = 30;

  private async generateEmailVerificationToken(
    usuarioId: string,
    trx: typeof db
  ) {
    const token = randomBytes(32).toString("hex");
    const tokenHash = hashToken(token);

    const expiresAt = new Date(
      Date.now() +
        this.emailVerificationExpirationMinutes * 60 * 1000
    );

    await trx("sh_email_verification_tokens").insert({
      id: randomUUID(),
      usuario_id: usuarioId,
      token_hash: tokenHash,
      expires_at: expiresAt,
    });

    return {
      message: "Verifique seu e-mail para concluir a confirmação da conta.",
      ...(process.env.NODE_ENV === "development"
        ? { developmentToken: token }
        : {}),
    };
  }

  // ========================================
  // GERAR TOKENS
  // ========================================

  private async generateTokens(
    usuario: Usuario,
    options: TokenOptions = {},
    trx = db
  ) {
    const accessToken = jwt.sign(
      {
        tipo: usuario.tipo,
      },
      jwtConfig.accessToken.secret,
      {
        subject: usuario.id,
        algorithm: "HS256",
        expiresIn: jwtConfig.accessToken.expiresIn,
      }
    );

    const refreshTokenId = randomUUID();

    const refreshToken = jwt.sign(
      {},
      jwtConfig.refreshToken.secret,
      {
        subject: usuario.id,
        jwtid: refreshTokenId,
        algorithm: "HS256",
        expiresIn: jwtConfig.refreshToken.expiresIn,
      }
    );

    const expiresAt = new Date(
      Date.now() +
        durationToMs(jwtConfig.refreshToken.expiresIn)
    );

    await trx("sh_refresh_tokens").insert({
      id: randomUUID(),
      usuario_id: usuario.id,
      token_hash: hashToken(refreshToken),
      expires_at: expiresAt,
      ip_address: options.ipAddress ?? null,
      user_agent: options.userAgent ?? null,
    });

    return {
      accessToken,
      refreshToken,
      tokenType: "Bearer",
      expiresIn: jwtConfig.accessToken.expiresIn,
    };
  }

  // ========================================
  // CADASTRAR USUÁRIO
  // ========================================

  async register(
    input: RegisterInput,
    options: TokenOptions = {}
  ) {
    const nome = input.nome.trim();
    const email = input.email.trim().toLowerCase();

    if (!nome || !email || !input.senha) {
      throw new AuthError("Preencha todos os campos obrigatórios.");
    }

    if (input.senha.length < 8) {
      throw new AuthError("A senha deve possuir pelo menos 8 caracteres.");
    }

    const usuarioExistente = await db("sh_usuarios")
      .where({ email })
      .whereNull("deleted_at")
      .first();

    if (usuarioExistente) {
      throw new AuthError("Este e-mail já está cadastrado.", 409);
    }

    const senhaHash = await bcrypt.hash(
      input.senha,
      this.saltRounds
    );

    return db.transaction(async (trx) => {
      const usuario: Usuario = {
        id: randomUUID(),
        nome,
        email,
        telefone: input.telefone?.trim() || null,
        senha: senhaHash,
        tipo: "CLIENTE",
        status: "ATIVO",
        email_verificado_em: null,
        created_at: new Date(),
      };

      await trx("sh_usuarios").insert(usuario);

      const emailVerification =
        await this.generateEmailVerificationToken(usuario.id, trx);

      const tokens = await this.generateTokens(
        usuario,
        options,
        trx
      );

      return {
        usuario: this.sanitizeUser(usuario),
        ...tokens,
        emailVerification,
      };
    });
  }

  // ========================================
  // LOGIN
  // ========================================

  async login(
    input: LoginInput,
    options: TokenOptions = {}
  ) {
    const email = input.email.trim().toLowerCase();

    const usuario: Usuario | undefined = await db("sh_usuarios")
      .where({ email })
      .whereNull("deleted_at")
      .first();

    if (!usuario) {
      throw new AuthError("E-mail ou senha inválidos.", 401);
    }

    const senhaValida = await bcrypt.compare(
      input.senha,
      usuario.senha
    );

    if (!senhaValida) {
      throw new AuthError("E-mail ou senha inválidos.", 401);
    }

    if (usuario.status !== "ATIVO") {
      throw new AuthError("Esta conta não está ativa.", 403);
    }

    return db.transaction(async (trx) => {
      await trx("sh_usuarios")
        .where({ id: usuario.id })
        .update({
          ultimo_acesso_em: new Date(),
        });

      const tokens = await this.generateTokens(
        usuario,
        options,
        trx
      );

      return {
        usuario: this.sanitizeUser(usuario),
        ...tokens,
      };
    });
  }

  // ========================================
  // RENOVAR TOKENS
  // ========================================

  async refresh(
    token: string,
    options: TokenOptions = {}
  ) {
    if (!token) {
      throw new AuthError("Refresh token não informado.", 401);
    }

    let payload: TokenPayload;

    try {
      payload = jwt.verify(
        token,
        jwtConfig.refreshToken.secret,
        {
          algorithms: ["HS256"],
        }
      ) as TokenPayload;
    } catch {
      throw new AuthError("Refresh token inválido ou expirado.", 401);
    }

    if (!payload.sub || !payload.jti) {
      throw new AuthError("Refresh token inválido.", 401);
    }

    return db.transaction(async (trx) => {
      const tokenHash = hashToken(token);

      const refreshToken: RefreshToken | undefined =
        await trx("sh_refresh_tokens")
          .where({
            token_hash: tokenHash,
            usuario_id: payload.sub,
          })
          .first();

      if (!refreshToken || refreshToken.revoked_at) {
        throw new AuthError(
          "Sessão inválida ou já encerrada.",
          401
        );
      }

      if (new Date(refreshToken.expires_at) <= new Date()) {
        throw new AuthError("Sessão expirada.", 401);
      }

      const usuario: Usuario | undefined =
        await trx("sh_usuarios")
          .where({ id: payload.sub })
          .whereNull("deleted_at")
          .first();

      if (!usuario || usuario.status !== "ATIVO") {
        throw new AuthError("Usuário não encontrado ou inativo.", 401);
      }

      // Revogar token anterior antes de gerar outro.
      const updated = await trx("sh_refresh_tokens")
        .where({
          id: refreshToken.id,
        })
        .whereNull("revoked_at")
        .update({
          revoked_at: new Date(),
        });

      if (updated !== 1) {
        throw new AuthError("Sessão já utilizada ou revogada.", 401);
      }

      const tokens = await this.generateTokens(
        usuario,
        options,
        trx
      );

      return {
        usuario: this.sanitizeUser(usuario),
        ...tokens,
      };
    });
  }

  // ========================================
  // LOGOUT
  // ========================================

  async logout(token: string) {
    if (!token) {
      throw new AuthError("Refresh token não informado.", 400);
    }

    const tokenHash = hashToken(token);

    await db("sh_refresh_tokens")
      .where({ token_hash: tokenHash })
      .whereNull("revoked_at")
      .update({
        revoked_at: new Date(),
      });

    return {
      message: "Sessão encerrada com sucesso.",
    };
  }

  // ========================================
  // REMOVER DADOS SENSÍVEIS
  // ========================================

  private sanitizeUser(usuario: Usuario) {
    return {
      id: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      telefone: usuario.telefone,
      tipo: usuario.tipo,
      status: usuario.status,
      email_verificado_em: usuario.email_verificado_em,
      created_at: usuario.created_at,
    };
  }
}

export default new AuthService();
