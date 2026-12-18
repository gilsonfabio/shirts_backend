
import type {
  Request,
  Response,
  NextFunction,
} from "express";

import {
  assignProductsToCategorySchema,
  assignCategoriesToProductSchema,
  listProductCategoriesSchema,
  updateProductCategoriesSchema,
} from "./product-categories.validator";

import {
  assignProductsToCategory,
  assignCategoriesToProduct,
  updateProductCategories,
  listProductCategories,
  removeProductFromCategory,
  removeCategoryFromProduct,
} from "./product-categories.service";

export async function assignProductsToCategoryController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = assignProductsToCategorySchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(422).json({
        status: false,
        errors: parsed.error.flatten(),
      });
      return;
    }

    const result = await assignProductsToCategory(parsed.data);

    res.status(200).json({
      status: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function assignCategoriesToProductController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = assignCategoriesToProductSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(422).json({
        status: false,
        errors: parsed.error.flatten(),
      });
      return;
    }

    const result = await assignCategoriesToProduct(parsed.data);

    res.status(200).json({
      status: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateProductCategoriesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = updateProductCategoriesSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(422).json({
        status: false,
        errors: parsed.error.flatten(),
      });
      return;
    }

    const result = await updateProductCategories(parsed.data);

    res.status(200).json({
      status: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function listProductCategoriesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = listProductCategoriesSchema.safeParse(req.query);

    if (!parsed.success) {
      res.status(422).json({
        status: false,
        errors: parsed.error.flatten(),
      });
      return;
    }

    const result = await listProductCategories(parsed.data);

    res.status(200).json({
      status: true,
      data: result.data,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}

export async function listAdminProductCategoriesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = listProductCategoriesSchema.safeParse(req.query);

    if (!parsed.success) {
      res.status(422).json({
        status: false,
        errors: parsed.error.flatten(),
      });
      return;
    }

    const result = await listProductCategories(parsed.data, true);

    res.status(200).json({
      status: true,
      data: result.data,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}

export async function removeProductFromCategoryController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { produtoId, categoriaId } = req.params;

    const result = await removeProductFromCategory(
      produtoId,
      categoriaId,
    );

    res.status(200).json({
      status: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function removeCategoryFromProductController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { produtoId, categoriaId } = req.params;

    const result = await removeCategoryFromProduct(
      produtoId,
      categoriaId,
    );

    res.status(200).json({
      status: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}
