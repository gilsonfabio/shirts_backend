
import type { RequestHandler, CookieOptions } from "express";

import {
  loginSchema,
  refreshTokenSchema,
  logoutSchema,
} from "./auth.validator";

import authService, { AuthError } from "./auth.service";
import { env } from "../../config/env";

const ACCESS_COOKIE = "shirts_admin_access";
const REFRESH_COOKIE = "shirts_admin_refresh";

const isProduction = env.nodeEnv === "production";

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

const accessCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: "lax",
  path: "/api",
  maxAge: durationToMs(env.jwt.expiresIn),
};

const refreshCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: "lax",
  path: "/api/auth/admin",
  maxAge: durationToMs(env.jwt.refreshExpiresIn),
};

const clearAdminCookies = (
  res: Parameters<RequestHandler>[1],
): void => {
  res.clearCookie(ACCESS_COOKIE, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/api",
  });

  res.clearCookie(REFRESH_COOKIE, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/api/auth/admin",
  });
};

/**
 * Login administrativo
 */
export const adminLoginController: RequestHandler = async (
  req,
  res,
  next,
): Promise<void> => {
  try {
    const validation = loginSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Dados de autenticação inválidos.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const session = await authService.login(validation.data, {
      ipAddress: req.ip,
      userAgent: req.get("user-agent"),
    });

    if (
      session.usuario.tipo !== "ADMIN" ||
      session.usuario.status !== "ATIVO"
    ) {
      await authService.logout(session.refreshToken);

      throw new AuthError(
        "Acesso restrito a administradores ativos.",
        403,
      );
    }

    res.cookie(
      ACCESS_COOKIE,
      session.accessToken,
      accessCookieOptions,
    );

    res.cookie(
      REFRESH_COOKIE,
      session.refreshToken,
      refreshCookieOptions,
    );

    res.status(200).json({
      success: true,
      data: {
        usuario: session.usuario,
        tokenType: session.tokenType,
        expiresIn: session.expiresIn,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Renovação da sessão administrativa
 */
export const adminRefreshController: RequestHandler = async (
  req,
  res,
  next,
): Promise<void> => {
  try {
    const validation = refreshTokenSchema.safeParse({
      refreshToken: req.cookies?.[REFRESH_COOKIE],
    });

    if (!validation.success) {
      clearAdminCookies(res);

      res.status(401).json({
        success: false,
        message: "Sessão administrativa ausente ou inválida.",
      });
      return;
    }

    const session = await authService.refresh(
      validation.data.refreshToken,
      {
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      },
    );

    if (
      session.usuario.tipo !== "ADMIN" ||
      session.usuario.status !== "ATIVO"
    ) {
      await authService.logout(session.refreshToken);

      clearAdminCookies(res);

      throw new AuthError(
        "Acesso restrito a administradores ativos.",
        403,
      );
    }

    res.cookie(
      ACCESS_COOKIE,
      session.accessToken,
      accessCookieOptions,
    );

    res.cookie(
      REFRESH_COOKIE,
      session.refreshToken,
      refreshCookieOptions,
    );

    res.status(200).json({
      success: true,
      data: {
        usuario: session.usuario,
        tokenType: session.tokenType,
        expiresIn: session.expiresIn,
      },
    });
  } catch (error) {
    clearAdminCookies(res);
    next(error);
  }
};

/**
 * Logout administrativo
 */
export const adminLogoutController: RequestHandler = async (
  req,
  res,
  next,
): Promise<void> => {
  try {
    const refreshToken = req.cookies?.[REFRESH_COOKIE];

    if (refreshToken) {
      const validation = logoutSchema.safeParse({
        refreshToken,
      });

      if (!validation.success) {
        clearAdminCookies(res);

        res.status(401).json({
          success: false,
          message: "Refresh token inválido.",
        });
        return;
      }

      await authService.logout(
        validation.data.refreshToken,
      );
    }

    clearAdminCookies(res);

    res.status(200).json({
      success: true,
      data: {
        message: "Sessão administrativa encerrada.",
      },
    });
  } catch (error) {
    clearAdminCookies(res);
    next(error);
  }
};
