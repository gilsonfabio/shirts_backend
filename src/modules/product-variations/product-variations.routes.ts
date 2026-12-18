
import { Router } from "express";

import {
  createProductVariationController,
  listProductVariationsController,
  listAdminProductVariationsController,
  getProductVariationByIdController,
  getAdminProductVariationByIdController,
  updateProductVariationController,
  deleteProductVariationController,
} from "./product-variations.controller";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorizeRoles } from "../../middlewares/role.middleware";

const router = Router();

// ======================================================
// ROTAS ADMINISTRATIVAS
// Devem ficar antes das rotas com parâmetros dinâmicos
// ======================================================

router.get(
  "/admin",
  authMiddleware,
  authorizeRoles("ADMIN"),
  listAdminProductVariationsController,
);

router.get(
  "/admin/:id",
  authMiddleware,
  authorizeRoles("ADMIN"),
  getAdminProductVariationByIdController,
);

// ======================================================
// ROTAS PÚBLICAS
// ======================================================

router.get("/", listProductVariationsController);

router.get("/:id", getProductVariationByIdController);

// ======================================================
// OPERAÇÕES ADMINISTRATIVAS
// ======================================================

router.post(
  "/",
  authMiddleware,
  authorizeRoles("ADMIN"),
  createProductVariationController,
);

router.patch(
  "/:id",
  authMiddleware,
  authorizeRoles("ADMIN"),
  updateProductVariationController,
);

router.delete(
  "/:id",
  authMiddleware,
  authorizeRoles("ADMIN"),
  deleteProductVariationController,
);

export default router;
