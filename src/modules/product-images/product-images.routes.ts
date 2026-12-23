import { Router } from "express";
import type { RequestHandler } from "express";
import multer from "multer";

import {
  createProductImageController,
  uploadProductImagesController,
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

// ==========================================
// CONFIGURAÇÃO DO UPLOAD
// ==========================================

const allowedMimeTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
];

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB por arquivo
    files: 10, // máximo de 10 imagens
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

// Compatibilidade entre os tipos do Multer e Express
const uploadImagesMiddleware =
  upload.array("imagens", 10) as unknown as RequestHandler;

// ==========================================
// ROTAS ADMINISTRATIVAS
// ==========================================

// Upload de imagens para o Cloudinary
router.post(
  "/upload",
  authMiddleware,
  authorizeRoles("ADMIN"),
  uploadImagesMiddleware,
  uploadProductImagesController,
);

// Listar todas as imagens (admin)
router.get(
  "/admin",
  authMiddleware,
  authorizeRoles("ADMIN"),
  listAdminProductImagesController,
);

// Buscar imagem por ID (admin)
router.get(
  "/admin/:id",
  authMiddleware,
  authorizeRoles("ADMIN"),
  getAdminProductImageByIdController,
);

// Cadastrar imagem por URL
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

// Remover imagem (exclusão lógica)
router.delete(
  "/:id",
  authMiddleware,
  authorizeRoles("ADMIN"),
  deleteProductImageController,
);

// ==========================================
// ROTAS PÚBLICAS
// ==========================================

// Listar imagens
router.get(
  "/",
  listProductImagesController,
);

// Buscar imagem por ID
router.get(
  "/:id",
  getProductImageByIdController,
);

export default router;
