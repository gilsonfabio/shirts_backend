
import type { Request, Response, NextFunction } from "express";

import {
  createProductSchema,
  updateProductSchema,
  listProductsSchema,
} from "./products.validator";

import {
  createProduct,
  listProducts,
  getProductById,
  getProductBySlug,
  updateProduct,
  deleteProduct,
} from "./products.service";

// ======================================================
// CRIAR PRODUTO
// ======================================================

export async function createProductController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const validation = createProductSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Dados do produto inválidos.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const product = await createProduct(validation.data);

    res.status(201).json({
      success: true,
      data: { produto: product },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// LISTAGEM PÚBLICA
// Somente produtos ativos
// ======================================================

export async function listProductsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const validation = listProductsSchema.safeParse(req.query);

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Filtros de produtos inválidos.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await listProducts(validation.data);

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
// Inclui produtos ativos e inativos
// ======================================================

export async function listAdminProductsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const validation = listProductsSchema.safeParse(req.query);

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Filtros de produtos inválidos.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await listProducts(validation.data, true);

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// CONSULTAR PRODUTO PÚBLICO POR ID
// ======================================================

export async function getProductByIdController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const product = await getProductById(req.params.id);

    res.status(200).json({
      success: true,
      data: { produto: product },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// CONSULTAR PRODUTO PÚBLICO POR SLUG
// ======================================================

export async function getProductBySlugController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const product = await getProductBySlug(req.params.slug);

    res.status(200).json({
      success: true,
      data: { produto: product },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// CONSULTAR PRODUTO ADMINISTRATIVO POR ID
// Inclui produtos inativos
// ======================================================

export async function getAdminProductByIdController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const product = await getProductById(req.params.id, true);

    res.status(200).json({
      success: true,
      data: { produto: product },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// CONSULTAR PRODUTO ADMINISTRATIVO POR SLUG
// Inclui produtos inativos
// ======================================================

export async function getAdminProductBySlugController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const product = await getProductBySlug(req.params.slug, true);

    res.status(200).json({
      success: true,
      data: { produto: product },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// ATUALIZAR PRODUTO
// ======================================================

export async function updateProductController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const validation = updateProductSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Dados para atualização inválidos.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const product = await updateProduct(
      req.params.id,
      validation.data,
    );

    res.status(200).json({
      success: true,
      data: { produto: product },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// REMOVER PRODUTO (SOFT DELETE)
// ======================================================

export async function deleteProductController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await deleteProduct(req.params.id);

    res.status(200).json({
      success: true,
      data: {
        message: "Produto removido com sucesso.",
      },
    });
  } catch (error) {
    next(error);
  }
}
