import { Router } from "express";

import {
  registerController,
  loginController,
  refreshController,
  logoutController,
} from "./auth.controller";

import passwordResetRoutes from "./password-reset.routes";
import emailVerificationRoutes from "./email-verification.routes";

const router = Router();

router.post("/register", registerController);
router.post("/login", loginController);
router.post("/refresh", refreshController);
router.post("/logout", logoutController);

router.use(passwordResetRoutes);
router.use(emailVerificationRoutes);

export default router;
