
import type { Request, Response, NextFunction } from "express";

import {
  createProductVariationSchema,
  updateProductVariationSchema,
  listProductVariationsSchema,
} from "./product-variations.validator";

import {
  createProductVariation,
  listProductVariations,
  getProductVariationById,
  updateProductVariation,
  deleteProductVariation,
} from "./product-variations.service";

// ======================================================
// FILTROS PERMITIDOS NA LISTAGEM
// ======================================================

const allowedQueryKeys = [
  "produto_id",
  "busca",
  "tamanho",
  "cor",
  "ativo",
  "pagina",
  "limite",
  "ordenar_por",
  "ordem",
];

function getValidatedQuery(req: Request) {
  const query = Object.fromEntries(
    Object.entries(req.query).filter(([key]) =>
      allowedQueryKeys.includes(key),
    ),
  );

  return listProductVariationsSchema.safeParse(query);
}

// ======================================================
// CRIAR VARIAÇÃO
// ======================================================

export async function createProductVariationController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const validation = createProductVariationSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Dados da variação inválidos.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const variation = await createProductVariation(validation.data);

    res.status(201).json({
      success: true,
      data: { variacao: variation },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// LISTAGEM PÚBLICA
// Somente variações ativas
// ======================================================

export async function listProductVariationsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const validation = getValidatedQuery(req);

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Filtros de variações inválidos.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await listProductVariations(validation.data);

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
// Inclui variações ativas e inativas
// ======================================================

export async function listAdminProductVariationsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const validation = getValidatedQuery(req);

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Filtros de variações inválidos.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await listProductVariations(validation.data, true);

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// CONSULTAR VARIAÇÃO PÚBLICA POR ID
// ======================================================

export async function getProductVariationByIdController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const variation = await getProductVariationById(req.params.id);

    res.status(200).json({
      success: true,
      data: { variacao: variation },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// CONSULTAR VARIAÇÃO ADMINISTRATIVA POR ID
// Inclui variações inativas
// ======================================================

export async function getAdminProductVariationByIdController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const variation = await getProductVariationById(
      req.params.id,
      true,
    );

    res.status(200).json({
      success: true,
      data: { variacao: variation },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// ATUALIZAR VARIAÇÃO
// ======================================================

export async function updateProductVariationController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const validation = updateProductVariationSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Dados para atualização da variação inválidos.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const variation = await updateProductVariation(
      req.params.id,
      validation.data,
    );

    res.status(200).json({
      success: true,
      data: { variacao: variation },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// REMOVER VARIAÇÃO (SOFT DELETE)
// ======================================================

export async function deleteProductVariationController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await deleteProductVariation(req.params.id);

    res.status(200).json({
      success: true,
      data: {
        message: "Variação removida com sucesso.",
      },
    });
  } catch (error) {
    next(error);
  }
}
