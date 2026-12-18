import { Router } from "express";

import {
  forgotPasswordController,
  validateResetTokenController,
  resetPasswordController,
} from "./password-reset.controller";

const router = Router();

router.post("/forgot-password", forgotPasswordController);

router.get(
  "/validate-reset-token",
  validateResetTokenController
);

router.post("/reset-password", resetPasswordController);

export default router;