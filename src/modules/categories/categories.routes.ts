
import { Router } from "express";

import {
  createCategoryController,
  listCategoriesController,
  listAdminCategoriesController,
  getCategoryByIdController,
  getAdminCategoryByIdController,
  getCategoryBySlugController,
  getAdminCategoryBySlugController,
  updateCategoryController,
  deleteCategoryController,
} from "./categories.controller";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorizeRoles } from "../../middlewares/role.middleware";

const router = Router();

// Rotas administrativas
router.get(
  "/admin",
  authMiddleware,
  authorizeRoles("ADMIN"),
  listAdminCategoriesController,
);

router.get(
  "/admin/id/:id",
  authMiddleware,
  authorizeRoles("ADMIN"),
  getAdminCategoryByIdController,
);

router.get(
  "/admin/slug/:slug",
  authMiddleware,
  authorizeRoles("ADMIN"),
  getAdminCategoryBySlugController,
);

router.post(
  "/",
  authMiddleware,
  authorizeRoles("ADMIN"),
  createCategoryController,
);

router.patch(
  "/:id",
  authMiddleware,
  authorizeRoles("ADMIN"),
  updateCategoryController,
);

router.delete(
  "/:id",
  authMiddleware,
  authorizeRoles("ADMIN"),
  deleteCategoryController,
);

// Rotas públicas
router.get("/", listCategoriesController);
router.get("/slug/:slug", getCategoryBySlugController);
router.get("/:id", getCategoryByIdController);

export default router;
