import { Router } from "express";

import { authMiddleware } from "../../middlewares/auth.middleware";

import {
  requestEmailVerificationController,
  validateEmailTokenController,
  verifyEmailController,
} from "./email-verification.controller";

const router = Router();

// Solicitar envio das instruções (usuário autenticado).
router.post(
  "/request-email-verification",
  authMiddleware,
  requestEmailVerificationController
);

// Validar token (público).
router.get(
  "/validate-email-token",
  validateEmailTokenController
);

// Confirmar endereço de e-mail (público).
router.post(
  "/verify-email",
  verifyEmailController
);

export default router;
