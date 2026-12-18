
import { Router } from "express";

import {
  assignProductsToCategoryController,
  assignCategoriesToProductController,
  updateProductCategoriesController,
  listProductCategoriesController,
  listAdminProductCategoriesController,
  removeProductFromCategoryController,
  removeCategoryFromProductController,
} from "./product-categories.controller";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorizeRoles } from "../../middlewares/role.middleware";

const router = Router();

// Rotas administrativas
router.get(
  "/admin",
  authMiddleware,
  authorizeRoles("ADMIN"),
  listAdminProductCategoriesController,
);

router.post(
  "/admin/category/products",
  authMiddleware,
  authorizeRoles("ADMIN"),
  assignProductsToCategoryController,
);

router.post(
  "/admin/product/categories",
  authMiddleware,
  authorizeRoles("ADMIN"),
  assignCategoriesToProductController,
);

router.put(
  "/admin/product/categories",
  authMiddleware,
  authorizeRoles("ADMIN"),
  updateProductCategoriesController,
);

router.delete(
  "/admin/product/:produtoId/category/:categoriaId",
  authMiddleware,
  authorizeRoles("ADMIN"),
  removeProductFromCategoryController,
);

router.delete(
  "/admin/category/:categoriaId/product/:produtoId",
  authMiddleware,
  authorizeRoles("ADMIN"),
  removeCategoryFromProductController,
);

// Rota pública
router.get("/", listProductCategoriesController);

export default router;
