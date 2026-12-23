
import { z } from "zod";

import type {
  Request,
  Response,
  NextFunction,
} from "express";

import {
  createCollectionSchema,
  updateCollectionSchema,
  listCollectionsSchema,
} from "./collections.validator";

import {
  createCollection,
  listCollections,
  getCollectionById,
  getCollectionBySlug,
  updateCollection,
  deleteCollection,
  replaceCollectionProducts,
  getCollectionProducts,
  getCollectionsByProductId,
  uploadCollectionImage,
  removeCollectionImage,
} from "./collections.service";

// ======================================================
// VALIDAÇÃO DOS PRODUTOS DA COLEÇÃO
// ======================================================

const replaceCollectionProductsSchema = z.object({
  produto_ids: z.array(z.string().uuid())
    .max(1000, "A coleção não pode ter mais de 1000 produtos."),
}).strict();

// ======================================================
// UPLOAD DE IMAGENS
// ======================================================

async function handleCollectionImageUpload(
  req: Request,
  res: Response,
  next: NextFunction,
  slot: "cover" | "banner",
): Promise<void> {
  try {
    if (!req.file) {
      res.status(422).json({
        success: false,
        message: "Selecione uma imagem para enviar.",
      });
      return;
    }

    const collection = await uploadCollectionImage(
      req.params.id,
      slot,
      req.file.buffer,
    );

    res.status(200).json({
      success: true,
      message:
        slot === "cover"
          ? "Imagem de capa atualizada com sucesso."
          : "Banner atualizado com sucesso.",
      data: { colecao: collection },
    });
  } catch (error) {
    next(error);
  }
}

export async function uploadCollectionCoverController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  await handleCollectionImageUpload(req, res, next, "cover");
}

export async function uploadCollectionBannerController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  await handleCollectionImageUpload(req, res, next, "banner");
}

// ======================================================
// REMOÇÃO DE IMAGENS
// ======================================================

async function handleCollectionImageRemoval(
  req: Request,
  res: Response,
  next: NextFunction,
  slot: "cover" | "banner",
): Promise<void> {
  try {
    const collection = await removeCollectionImage(
      req.params.id,
      slot,
    );

    res.status(200).json({
      success: true,
      message:
        slot === "cover"
          ? "Imagem de capa removida com sucesso."
          : "Banner removido com sucesso.",
      data: { colecao: collection },
    });
  } catch (error) {
    next(error);
  }
}

export async function removeCollectionCoverController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  await handleCollectionImageRemoval(req, res, next, "cover");
}

export async function removeCollectionBannerController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  await handleCollectionImageRemoval(req, res, next, "banner");
}

// ======================================================
// CRIAR COLEÇÃO
// ======================================================

export async function createCollectionController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const validation = createCollectionSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Dados da coleção inválidos.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const collection = await createCollection(validation.data);

    res.status(201).json({
      success: true,
      data: { colecao: collection },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// LISTAGEM PÚBLICA
// ======================================================

export async function listCollectionsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const validation = listCollectionsSchema.safeParse(req.query);

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Filtros de coleções inválidos.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await listCollections(validation.data);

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
// ======================================================

export async function listAdminCollectionsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const validation = listCollectionsSchema.safeParse(req.query);

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Filtros de coleções inválidos.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await listCollections(validation.data, true);

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// CONSULTAR COLEÇÃO PÚBLICA POR ID
// ======================================================

export async function getCollectionByIdController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const collection = await getCollectionById(req.params.id);

    res.status(200).json({
      success: true,
      data: { colecao: collection },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// CONSULTAR COLEÇÃO PÚBLICA POR SLUG
// ======================================================

export async function getCollectionBySlugController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const collection = await getCollectionBySlug(req.params.slug);

    res.status(200).json({
      success: true,
      data: { colecao: collection },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// CONSULTAR COLEÇÃO ADMINISTRATIVA POR ID
// ======================================================

export async function getAdminCollectionByIdController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const collection = await getCollectionById(
      req.params.id,
      true,
    );

    res.status(200).json({
      success: true,
      data: { colecao: collection },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// CONSULTAR COLEÇÃO ADMINISTRATIVA POR SLUG
// ======================================================

export async function getAdminCollectionBySlugController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const collection = await getCollectionBySlug(
      req.params.slug,
      true,
    );

    res.status(200).json({
      success: true,
      data: { colecao: collection },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// ATUALIZAR COLEÇÃO
// ======================================================

export async function updateCollectionController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const validation = updateCollectionSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Dados para atualização inválidos.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const collection = await updateCollection(
      req.params.id,
      validation.data,
    );

    res.status(200).json({
      success: true,
      data: { colecao: collection },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// REMOVER COLEÇÃO (SOFT DELETE)
// ======================================================

export async function deleteCollectionController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await deleteCollection(req.params.id);

    res.status(200).json({
      success: true,
      data: {
        message: "Coleção removida com sucesso.",
      },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// SUBSTITUIR PRODUTOS DA COLEÇÃO
// ======================================================

export async function replaceCollectionProductsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const validation = replaceCollectionProductsSchema.safeParse(
      req.body,
    );

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Dados dos produtos da coleção inválidos.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    await replaceCollectionProducts(
      req.params.id,
      validation.data.produto_ids,
    );

    res.status(200).json({
      success: true,
      data: {
        message: "Produtos da coleção atualizados com sucesso.",
      },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// LISTAR PRODUTOS DE UMA COLEÇÃO
// ======================================================

export async function getCollectionProductsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const produtos = await getCollectionProducts(req.params.id);

    res.status(200).json({
      success: true,
      data: { produtos },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// LISTAR PRODUTOS ADMINISTRATIVOS DE UMA COLEÇÃO
// ======================================================

export async function getAdminCollectionProductsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const produtos = await getCollectionProducts(
      req.params.id,
      true,
    );

    res.status(200).json({
      success: true,
      data: { produtos },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// RECUPERAR COLEÇÕES DE UM PRODUTO
// ======================================================

export async function getCollectionsByProductIdController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const colecoes = await getCollectionsByProductId(
      req.params.produtoId,
    );

    res.status(200).json({
      success: true,
      data: { colecoes },
    });
  } catch (error) {
    next(error);
  }
}
