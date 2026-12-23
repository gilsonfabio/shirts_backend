import type { RequestHandler, Response } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";

import db from "../config/database";
import { jwtConfig } from "../config/jwt.config";

interface TokenPayload extends JwtPayload {
  sub: string;
}

const ADMIN_ACCESS_COOKIE = "shirts_admin_access";

const unauthorized = (
  res: Response,
  message = "Não autenticado.",
) => {
  res.status(401).json({
    status: false,
    message,
  });
};

export const authMiddleware: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const authorization = req.headers.authorization;

    let token: string | undefined;
    let autenticacaoPorCookie = false;

    if (authorization) {
      const match = authorization.match(/^Bearer\s+(.+)$/i);

      if (!match) {
        unauthorized(res, "Formato do token inválido.");
        return;
      }

      token = match[1].trim();
    } else {
      const cookieToken = req.cookies?.[ADMIN_ACCESS_COOKIE];

      if (typeof cookieToken === "string" && cookieToken) {
        token = cookieToken;
        autenticacaoPorCookie = true;
      }
    }

    if (!token) {
      unauthorized(res, "Token de acesso não informado.");
      return;
    }

    let payload: TokenPayload;

    try {
      payload = jwt.verify(
        token,
        jwtConfig.accessToken.secret,
        {
          algorithms: ["HS256"],
        },
      ) as TokenPayload;
    } catch {
      unauthorized(res, "Token inválido ou expirado.");
      return;
    }

    if (!payload.sub || typeof payload.sub !== "string") {
      unauthorized(res, "Token inválido.");
      return;
    }

    const usuario = await db("sh_usuarios")
      .select(
        "id",
        "nome",
        "email",
        "tipo",
        "status",
      )
      .where({ id: payload.sub })
      .whereNull("deleted_at")
      .first();

    if (!usuario || usuario.status !== "ATIVO") {
      unauthorized(res, "Usuário não encontrado ou inativo.");
      return;
    }

    // Cookies administrativos não podem autenticar clientes.
    if (autenticacaoPorCookie && usuario.tipo !== "ADMIN") {
      unauthorized(res, "Acesso restrito a administradores.");
      return;
    }

    req.usuario = {
      id: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      tipo: usuario.tipo,
      status: usuario.status,
    };

    next();
  } catch (error) {
    next(error);
  }
};
