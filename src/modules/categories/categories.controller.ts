
import type { Request, Response, NextFunction } from "express";

import {
  createCategorySchema,
  updateCategorySchema,
  listCategoriesSchema,
} from "./categories.validator";

import {
  createCategory,
  listCategories,
  getCategoryById,
  getCategoryBySlug,
  updateCategory,
  deleteCategory,
} from "./categories.service";

export async function createCategoryController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = createCategorySchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: "Dados da categoria inválidos.",
        errors: parsed.error.flatten(),
      });
      return;
    }

    const categoria = await createCategory(parsed.data);

    res.status(201).json({
      success: true,
      data: { categoria },
    });
  } catch (error) {
    next(error);
  }
}

export async function listCategoriesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = listCategoriesSchema.safeParse(req.query);

    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: "Filtros de categorias inválidos.",
        errors: parsed.error.flatten(),
      });
      return;
    }

    const result = await listCategories(parsed.data);

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function listAdminCategoriesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = listCategoriesSchema.safeParse(req.query);

    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: "Filtros de categorias inválidos.",
        errors: parsed.error.flatten(),
      });
      return;
    }

    const result = await listCategories(parsed.data, true);

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function getCategoryByIdController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const categoria = await getCategoryById(req.params.id);

    res.status(200).json({
      success: true,
      data: { categoria },
    });
  } catch (error) {
    next(error);
  }
}

export async function getAdminCategoryByIdController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const categoria = await getCategoryById(req.params.id, true);

    res.status(200).json({
      success: true,
      data: { categoria },
    });
  } catch (error) {
    next(error);
  }
}

export async function getCategoryBySlugController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const categoria = await getCategoryBySlug(req.params.slug);

    res.status(200).json({
      success: true,
      data: { categoria },
    });
  } catch (error) {
    next(error);
  }
}

export async function getAdminCategoryBySlugController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const categoria = await getCategoryBySlug(req.params.slug, true);

    res.status(200).json({
      success: true,
      data: { categoria },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateCategoryController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = updateCategorySchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: "Dados para atualização da categoria inválidos.",
        errors: parsed.error.flatten(),
      });
      return;
    }

    const categoria = await updateCategory(req.params.id, parsed.data);

    res.status(200).json({
      success: true,
      data: { categoria },
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteCategoryController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await deleteCategory(req.params.id);

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}
