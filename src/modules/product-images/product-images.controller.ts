import type { Request, Response, NextFunction } from "express";

import {
  createProductImageSchema,
  uploadProductImagesSchema,
  updateProductImageSchema,
  listProductImagesSchema,
} from "./product-images.validator";

import {
  createProductImage,
  uploadProductImages,
  listProductImages,
  getProductImageById,
  updateProductImage,
  deleteProductImage,
} from "./product-images.service";

export async function createProductImageController(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const validation = createProductImageSchema.safeParse(request.body);

    if (!validation.success) {
      return response.status(422).json({
        success: false,
        message: "Dados inválidos para cadastro da imagem.",
        errors: validation.error.issues,
      });
    }

    const image = await createProductImage(validation.data);

    return response.status(201).json({
      success: true,
      data: {
        imagem: image,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function uploadProductImagesController(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const validation = uploadProductImagesSchema.safeParse(request.body);

    if (!validation.success) {
      return response.status(422).json({
        success: false,
        message: "Dados inválidos para envio das imagens.",
        errors: validation.error.issues,
      });
    }

    const files = (request.files as Express.Multer.File[] | undefined) ?? [];

    if (files.length === 0) {
      return response.status(422).json({
        success: false,
        message: "Selecione ao menos uma imagem para enviar.",
      });
    }

    const result = await uploadProductImages(files, validation.data);

    return response.status(201).json({
      success: true,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function listProductImagesController(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const validation = listProductImagesSchema.safeParse(request.query);

    if (!validation.success) {
      return response.status(422).json({
        success: false,
        message: "Parâmetros inválidos para consulta das imagens.",
        errors: validation.error.issues,
      });
    }

    const result = await listProductImages(validation.data);

    return response.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function listAdminProductImagesController(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const validation = listProductImagesSchema.safeParse(request.query);

    if (!validation.success) {
      return response.status(422).json({
        success: false,
        message: "Parâmetros inválidos para consulta das imagens.",
        errors: validation.error.issues,
      });
    }

    const result = await listProductImages(validation.data, true);

    return response.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getProductImageByIdController(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const image = await getProductImageById(request.params.id);

    return response.status(200).json({
      success: true,
      data: {
        imagem: image,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getAdminProductImageByIdController(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const image = await getProductImageById(request.params.id, true);

    return response.status(200).json({
      success: true,
      data: {
        imagem: image,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateProductImageController(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const validation = updateProductImageSchema.safeParse(request.body);

    if (!validation.success) {
      return response.status(422).json({
        success: false,
        message: "Dados inválidos para atualização da imagem.",
        errors: validation.error.issues,
      });
    }

    const image = await updateProductImage(
      request.params.id,
      validation.data,
    );

    return response.status(200).json({
      success: true,
      data: {
        imagem: image,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function deleteProductImageController(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    await deleteProductImage(request.params.id);

    return response.status(200).json({
      success: true,
      message: "Imagem removida com sucesso.",
    });
  } catch (error) {
    return next(error);
  }
}