
import type { Request, Response, NextFunction } from "express";

import {
  createProductImageSchema,
  updateProductImageSchema,
  listProductImagesSchema,
} from "./product-images.validator";

import {
  createProductImage,
  listProductImages,
  getProductImageById,
  updateProductImage,
  deleteProductImage,
} from "./product-images.service";

// ======================================================
// CRIAR IMAGEM DO PRODUTO
// ======================================================

export async function createProductImageController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const validation = createProductImageSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Dados da imagem inválidos.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const image = await createProductImage(validation.data);

    res.status(201).json({
      success: true,
      data: { imagem: image },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// LISTAGEM PÚBLICA
// Somente imagens ativas
// ======================================================

export async function listProductImagesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const validation = listProductImagesSchema.safeParse(req.query);

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Filtros de imagens inválidos.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await listProductImages(validation.data);

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// LISTAGEM ADMINISTRATIVA
// Inclui imagens ativas e inativas
// ======================================================

export async function listAdminProductImagesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const validation = listProductImagesSchema.safeParse(req.query);

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Filtros de imagens inválidos.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await listProductImages(validation.data, true);

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// CONSULTAR IMAGEM PÚBLICA POR ID
// ======================================================

export async function getProductImageByIdController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const image = await getProductImageById(req.params.id);

    res.status(200).json({
      success: true,
      data: { imagem: image },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// CONSULTAR IMAGEM ADMINISTRATIVA POR ID
// Inclui imagens inativas
// ======================================================

export async function getAdminProductImageByIdController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const image = await getProductImageById(req.params.id, true);

    res.status(200).json({
      success: true,
      data: { imagem: image },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// ATUALIZAR IMAGEM
// ======================================================

export async function updateProductImageController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const validation = updateProductImageSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Dados para atualização da imagem inválidos.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const image = await updateProductImage(
      req.params.id,
      validation.data,
    );

    res.status(200).json({
      success: true,
      data: { imagem: image },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// REMOVER IMAGEM (SOFT DELETE)
// ======================================================

export async function deleteProductImageController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await deleteProductImage(req.params.id);

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}
