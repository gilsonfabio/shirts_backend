import { Router } from "express";

import { authMiddleware } from "../../middlewares/auth.middleware";

import {
  getProfileController,
  updateProfileController,
  changePasswordController,
  deleteAccountController,
} from "./profile.controller";

const router = Router();

// Todas as rotas exigem autenticação.
router.use(authMiddleware);

// Consultar perfil.
router.get("/", getProfileController);

// Atualizar perfil.
router.patch("/", updateProfileController);

// Alterar senha.
router.patch("/change-password", changePasswordController);

// Excluir conta.
router.delete("/", deleteAccountController);

export default router;
