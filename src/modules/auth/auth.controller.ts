import type { RequestHandler } from "express";

import {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
  logoutSchema,
} from "./auth.validator";

import authService from "./auth.service";

/**
 * Cadastro de usuário
 */
export const registerController: RequestHandler = async (
  req,
  res,
  next,
): Promise<void> => {
  try {
    const validation = registerSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Dados de cadastro inválidos.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await authService.register(validation.data, {
      ipAddress: req.ip,
      userAgent: req.get("user-agent"),
    });

    res.status(201).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Login
 */
export const loginController: RequestHandler = async (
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

    const result = await authService.login(validation.data, {
      ipAddress: req.ip,
      userAgent: req.get("user-agent"),
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Renovação de tokens
 */
export const refreshController: RequestHandler = async (
  req,
  res,
  next,
): Promise<void> => {
  try {
    const validation = refreshTokenSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Refresh token inválido.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await authService.refresh(
      validation.data.refreshToken,
      {
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      },
    );

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Logout
 */
export const logoutController: RequestHandler = async (
  req,
  res,
  next,
): Promise<void> => {
  try {
    const validation = logoutSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Refresh token inválido.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await authService.logout(
      validation.data.refreshToken,
    );

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};
