
import { Router } from "express";

import {
  createProductImageController,
  listProductImagesController,
  listAdminProductImagesController,
  getProductImageByIdController,
  getAdminProductImageByIdController,
  updateProductImageController,
  deleteProductImageController,
} from "./product-images.controller";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorizeRoles } from "../../middlewares/role.middleware";

const router = Router();

// ======================================================
// ROTAS ADMINISTRATIVAS
// ======================================================

// Listar imagens (ativas e inativas)
router.get(
  "/admin",
  authMiddleware,
  authorizeRoles("ADMIN"),
  listAdminProductImagesController,
);

// Consultar imagem por ID (inclui inativas)
router.get(
  "/admin/:id",
  authMiddleware,
  authorizeRoles("ADMIN"),
  getAdminProductImageByIdController,
);

// Criar imagem
router.post(
  "/",
  authMiddleware,
  authorizeRoles("ADMIN"),
  createProductImageController,
);

// Atualizar imagem
router.patch(
  "/:id",
  authMiddleware,
  authorizeRoles("ADMIN"),
  updateProductImageController,
);

// Remover imagem (soft delete)
router.delete(
  "/:id",
  authMiddleware,
  authorizeRoles("ADMIN"),
  deleteProductImageController,
);

// ======================================================
// ROTAS PÚBLICAS
// ======================================================

// Listar imagens ativas
router.get("/", listProductImagesController);

// Consultar imagem ativa por ID
router.get("/:id", getProductImageByIdController);

export default router;
