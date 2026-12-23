
import { Router } from "express";

import {
  registerController,
  loginController,
  refreshController,
  logoutController,
} from "./auth.controller";

import {
  adminLoginController,
  adminRefreshController,
  adminLogoutController,
} from "./admin-auth.controller";

import passwordResetRoutes from "./password-reset.routes";
import emailVerificationRoutes from "./email-verification.routes";

const router = Router();

// Autenticação da loja
router.post("/register", registerController);
router.post("/login", loginController);
router.post("/refresh", refreshController);
router.post("/logout", logoutController);

// Autenticação exclusiva do painel administrativo
router.post("/admin/login", adminLoginController);
router.post("/admin/refresh", adminRefreshController);
router.post("/admin/logout", adminLogoutController);

router.use(passwordResetRoutes);
router.use(emailVerificationRoutes);

export default router;
