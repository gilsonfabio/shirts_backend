
import { Router } from "express";

import {
  createProductController,
  listProductsController,
  listAdminProductsController,
  getProductByIdController,
  getProductBySlugController,
  getAdminProductByIdController,
  getAdminProductBySlugController,
  updateProductController,
  deleteProductController,
} from "./products.controller";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorizeRoles } from "../../middlewares/role.middleware";

const router = Router();

// ======================================================
// ROTAS ADMINISTRATIVAS
// ======================================================

router.get(
  "/admin/slug/:slug",
  authMiddleware,
  authorizeRoles("ADMIN"),
  getAdminProductBySlugController,
);

router.get(
  "/admin/:id",
  authMiddleware,
  authorizeRoles("ADMIN"),
  getAdminProductByIdController,
);

router.get(
  "/admin",
  authMiddleware,
  authorizeRoles("ADMIN"),
  listAdminProductsController,
);

// ======================================================
// ROTAS PÚBLICAS
// ======================================================

router.get("/slug/:slug", getProductBySlugController);

router.get("/:id", getProductByIdController);

router.get("/", listProductsController);

// ======================================================
// OPERAÇÕES ADMINISTRATIVAS
// ======================================================

router.post(
  "/",
  authMiddleware,
  authorizeRoles("ADMIN"),
  createProductController,
);

router.patch(
  "/:id",
  authMiddleware,
  authorizeRoles("ADMIN"),
  updateProductController,
);

router.delete(
  "/:id",
  authMiddleware,
  authorizeRoles("ADMIN"),
  deleteProductController,
);

export default router;
