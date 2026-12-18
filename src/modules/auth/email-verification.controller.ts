import type { RequestHandler } from "express";

import emailVerificationService from "./email-verification.service";
import { verifyEmailSchema } from "./email-verification.validator";

// ==========================================
// SOLICITAR VERIFICAÇÃO DE E-MAIL
// ==========================================

export const requestEmailVerificationController: RequestHandler = async (
  req,
  res,
  next
) => {
  try {
    const usuarioId = req.usuario?.id;

    if (!usuarioId) {
      res.status(401).json({
        success: false,
        message: "Usuário não autenticado.",
      });
      return;
    }

    const result =
      await emailVerificationService.requestEmailVerification(usuarioId, {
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

// ==========================================
// VALIDAR TOKEN
// ==========================================

export const validateEmailTokenController: RequestHandler = async (
  req,
  res,
  next
) => {
  try {
    const token =
      typeof req.query.token === "string" ? req.query.token : "";

    const result = await emailVerificationService.validateToken(token);

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// CONFIRMAR E-MAIL
// ==========================================

export const verifyEmailController: RequestHandler = async (
  req,
  res,
  next
) => {
  try {
    const validation = verifyEmailSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Dados inválidos.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await emailVerificationService.verifyEmail(
      validation.data.token
    );

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};
