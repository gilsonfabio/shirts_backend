import type { RequestHandler } from "express";

import passwordResetService from "./password-reset.service";

import {
  forgotPasswordSchema,
  resetPasswordSchema,
} from "./password-reset.validator";

// ==========================================
// SOLICITAR RECUPERAÇÃO
// ==========================================

export const forgotPasswordController: RequestHandler = async (
  req,
  res,
  next
) => {
  try {
    const validation = forgotPasswordSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(422).json({
        status: false,
        message: "Dados inválidos.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await passwordResetService.requestPasswordReset(
      validation.data.email,
      {
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      }
    );

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// VALIDAR TOKEN
// ==========================================

export const validateResetTokenController: RequestHandler = async (
  req,
  res,
  next
) => {
  try {
    const token =
      typeof req.query.token === "string"
        ? req.query.token
        : "";

    const result = await passwordResetService.validateToken(token);

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// REDEFINIR SENHA
// ==========================================

export const resetPasswordController: RequestHandler = async (
  req,
  res,
  next
) => {
  try {
    const validation = resetPasswordSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(422).json({
        status: false,
        message: "Dados inválidos.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await passwordResetService.resetPassword(
      validation.data.token,
      validation.data.senha
    );

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};