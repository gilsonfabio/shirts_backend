
import { randomUUID } from "crypto";

import db from "../../config/database";

import type {
  CreateProductImageInput,
  UpdateProductImageInput,
  ListProductImagesInput,
} from "./product-images.validator";

const TABLE = "sh_produto_imagens";
const PRODUCTS_TABLE = "sh_produtos";
const VARIATIONS_TABLE = "sh_produto_variacoes";

type ProductImageRecord = {
  id: string;
  produto_id: string;
  variacao_id: string | null;
  url: string;
  caminho: string | null;
  texto_alternativo: string | null;
  ordem: number;
  principal: boolean | number;
  ativo: boolean | number;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
};

function normalizeImage(image: ProductImageRecord) {
  return {
    ...image,
    ordem: Number(image.ordem),
    principal: Boolean(image.principal),
    ativo: Boolean(image.ativo),
  };
}

async function ensureProductAvailable(
  produtoId: string,
): Promise<void> {
  const product = await db(PRODUCTS_TABLE)
    .where({ id: produtoId })
    .whereNull("deleted_at")
    .first();

  if (!product || !product.ativo) {
    throw new Error("Produto não encontrado ou inativo.");
  }
}

async function ensureVariationBelongsToProduct(
  variacaoId: string,
  produtoId: string,
): Promise<void> {
  const variation = await db(VARIATIONS_TABLE)
    .where({
      id: variacaoId,
      produto_id: produtoId,
    })
    .whereNull("deleted_at")
    .first();

  if (!variation || !variation.ativo) {
    throw new Error(
      "Variação não encontrada ou não pertence ao produto informado.",
    );
  }
}

async function ensureImageExists(
  id: string,
): Promise<ProductImageRecord> {
  const image = await db(TABLE)
    .where({ id })
    .whereNull("deleted_at")
    .first();

  if (!image) {
    throw new Error("Imagem do produto não encontrada.");
  }

  return image as ProductImageRecord;
}

async function setPrimaryImage(
  produtoId: string,
  imageId: string,
): Promise<void> {
  const now = new Date();

  await db(TABLE)
    .where({ produto_id: produtoId })
    .whereNull("deleted_at")
    .whereNot({ id: imageId })
    .update({
      principal: false,
      updated_at: now,
    });

  await db(TABLE)
    .where({ id: imageId })
    .whereNull("deleted_at")
    .update({
      principal: true,
      updated_at: now,
    });
}

export async function createProductImage(
  input: CreateProductImageInput,
) {
  await ensureProductAvailable(input.produto_id);

  if (input.variacao_id) {
    await ensureVariationBelongsToProduct(
      input.variacao_id,
      input.produto_id,
    );
  }

  const id = randomUUID();
  const now = new Date();

  await db(TABLE).insert({
    id,
    produto_id: input.produto_id,
    variacao_id: input.variacao_id ?? null,
    url: input.url,
    caminho: input.caminho ?? null,
    texto_alternativo: input.texto_alternativo ?? null,
    ordem: input.ordem ?? 0,
    principal: false,
    ativo: input.ativo ?? true,
    created_at: now,
    updated_at: now,
    deleted_at: null,
  });

  if (input.principal ?? false) {
    await setPrimaryImage(input.produto_id, id);
  }

  return getProductImageById(id, true);
}

export async function listProductImages(
  filters: ListProductImagesInput,
  includeInactive = false,
) {
  const {
    produto_id,
    produto_ids,
    variacao_id,
    ativo,
    principal,
    pagina,
    limite,
    ordenar_por,
    ordem,
  } = filters;

  const query = db(TABLE).whereNull("deleted_at");

  if (!includeInactive) {
    query.where("ativo", true);
  } else if (ativo !== undefined) {
    query.where("ativo", ativo === "true");
  }

  if (produto_id) {
    query.where("produto_id", produto_id);
  }
   
  if (produto_ids?.length) {
    query.whereIn("produto_id", produto_ids);
  }
     
  if (variacao_id) {
    query.where("variacao_id", variacao_id);
  }

  if (principal !== undefined) {
    query.where("principal", principal === "true");
  }

  const countResult = await query
    .clone()
    .count({ total: "id" })
    .first();

  const total = Number(countResult?.total ?? 0);
  const offset = (pagina - 1) * limite;

  const imagens = await query
    .clone()
    .select("*")
    .orderBy(ordenar_por, ordem)
    .limit(limite)
    .offset(offset);

  return {
    imagens: imagens.map((image) =>
      normalizeImage(image as ProductImageRecord),
    ),
    paginacao: {
      pagina,
      limite,
      total,
      total_paginas: Math.ceil(total / limite),
    },
  };
}

export async function getProductImageById(
  id: string,
  includeInactive = false,
) {
  const query = db(TABLE)
    .where({ id })
    .whereNull("deleted_at");

  if (!includeInactive) {
    query.where("ativo", true);
  }

  const image = await query.first();

  if (!image) {
    throw new Error("Imagem do produto não encontrada.");
  }

  return normalizeImage(image as ProductImageRecord);
}

export async function updateProductImage(
  id: string,
  input: UpdateProductImageInput,
) {
  const current = await ensureImageExists(id);

  const variacaoId =
    input.variacao_id !== undefined
      ? input.variacao_id
      : current.variacao_id;

  if (variacaoId) {
    await ensureVariationBelongsToProduct(
      variacaoId,
      current.produto_id,
    );
  }

  if (input.principal === true && input.ativo === false) {
    throw new Error(
      "Uma imagem inativa não pode ser definida como principal.",
    );
  }

  const updateData: Record<string, unknown> = {
    updated_at: new Date(),
  };

  if (input.variacao_id !== undefined) {
    updateData.variacao_id = input.variacao_id;
  }

  if (input.url !== undefined) {
    updateData.url = input.url;
  }

  if (input.caminho !== undefined) {
    updateData.caminho = input.caminho;
  }

  if (input.texto_alternativo !== undefined) {
    updateData.texto_alternativo = input.texto_alternativo;
  }

  if (input.ordem !== undefined) {
    updateData.ordem = input.ordem;
  }

  if (input.ativo !== undefined) {
    updateData.ativo = input.ativo;
  }

  if (input.principal === true) {
    await setPrimaryImage(current.produto_id, id);
  } else if (input.principal === false) {
    updateData.principal = false;
  }

  if (input.ativo === false) {
    updateData.principal = false;
  }

  await db(TABLE)
    .where({ id })
    .whereNull("deleted_at")
    .update(updateData);

  return getProductImageById(id, true);
}

export async function deleteProductImage(
  id: string,
): Promise<{ message: string }> {
  await ensureImageExists(id);

  await db(TABLE)
    .where({ id })
    .whereNull("deleted_at")
    .update({
      principal: false,
      ativo: false,
      deleted_at: new Date(),
      updated_at: new Date(),
    });

  return {
    message: "Imagem do produto removida com sucesso.",
  };
}
