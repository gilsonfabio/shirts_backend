
import { Router } from "express";
import type { RequestHandler } from "express";
import multer from "multer";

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
  uploadCollectionCoverController,
  uploadCollectionBannerController,
  removeCollectionCoverController,
  removeCollectionBannerController,
} from "./collections.controller";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorizeRoles } from "../../middlewares/role.middleware";

const router = Router();

// ======================================================
// CONFIGURAÇÃO DO UPLOAD
// ======================================================

const allowedMimeTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
];

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },

  fileFilter: (_request, file, callback) => {
    if (!allowedMimeTypes.includes(file.mimetype)) {
      return callback(
        new Error("Formato de imagem não permitido."),
      );
    }

    return callback(null, true);
  },
});

const uploadCollectionImageMiddleware =
  upload.single("imagem") as unknown as RequestHandler;

// ======================================================
// ROTAS ADMINISTRATIVAS
// ======================================================

// Upload da capa
router.post(
  "/admin/:id/upload-cover",
  authMiddleware,
  authorizeRoles("ADMIN"),
  uploadCollectionImageMiddleware,
  uploadCollectionCoverController,
);

// Upload do banner
router.post(
  "/admin/:id/upload-banner",
  authMiddleware,
  authorizeRoles("ADMIN"),
  uploadCollectionImageMiddleware,
  uploadCollectionBannerController,
);

// Remover capa
router.delete(
  "/admin/:id/cover",
  authMiddleware,
  authorizeRoles("ADMIN"),
  removeCollectionCoverController,
);

// Remover banner
router.delete(
  "/admin/:id/banner",
  authMiddleware,
  authorizeRoles("ADMIN"),
  removeCollectionBannerController,
);

// Consultar coleção por slug (admin)
router.get(
  "/admin/slug/:slug",
  authMiddleware,
  authorizeRoles("ADMIN"),
  getAdminCollectionBySlugController,
);

// Listar produtos administrativos
router.get(
  "/admin/:id/produtos",
  authMiddleware,
  authorizeRoles("ADMIN"),
  getAdminCollectionProductsController,
);

// Consultar coleção por ID (admin)
router.get(
  "/admin/:id",
  authMiddleware,
  authorizeRoles("ADMIN"),
  getAdminCollectionByIdController,
);

// Listagem administrativa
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
