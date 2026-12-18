
import { Router } from "express";

import {
  createCollectionController,
  listCollectionsController,
  listAdminCollectionsController,
  getCollectionByIdController,
  getCollectionBySlugController,
  getAdminCollectionByIdController,
  getAdminCollectionBySlugController,
  updateCollectionController,
  deleteCollectionController,
  replaceCollectionProductsController,
  getCollectionProductsController,
  getAdminCollectionProductsController,
  getCollectionsByProductIdController,
} from "./collections.controller";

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
  getAdminCollectionBySlugController,
);

router.get(
  "/admin/:id/produtos",
  authMiddleware,
  authorizeRoles("ADMIN"),
  getAdminCollectionProductsController,
);

router.get(
  "/admin/:id",
  authMiddleware,
  authorizeRoles("ADMIN"),
  getAdminCollectionByIdController,
);

router.get(
  "/admin",
  authMiddleware,
  authorizeRoles("ADMIN"),
  listAdminCollectionsController,
);

// ======================================================
// ROTAS PÚBLICAS
// ======================================================

router.get(
  "/produto/:produtoId",
  getCollectionsByProductIdController,
);

router.get(
  "/slug/:slug",
  getCollectionBySlugController,
);

router.get(
  "/:id/produtos",
  getCollectionProductsController,
);

router.get(
  "/:id",
  getCollectionByIdController,
);

router.get(
  "/",
  listCollectionsController,
);

// ======================================================
// OPERAÇÕES ADMINISTRATIVAS
// ======================================================

router.post(
  "/",
  authMiddleware,
  authorizeRoles("ADMIN"),
  createCollectionController,
);

router.put(
  "/:id/produtos",
  authMiddleware,
  authorizeRoles("ADMIN"),
  replaceCollectionProductsController,
);

router.patch(
  "/:id",
  authMiddleware,
  authorizeRoles("ADMIN"),
  updateCollectionController,
);

router.delete(
  "/:id",
  authMiddleware,
  authorizeRoles("ADMIN"),
  deleteCollectionController,
);

export default router;
