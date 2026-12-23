import { randomUUID } from "crypto";
import { Readable } from "stream";

import type { Knex } from "knex";

import db from "../../config/database";
import cloudinary from "../../config/cloudinary";
import { env } from "../../config/env";

import type {
  CreateProductImageInput,
  UpdateProductImageInput,
  ListProductImagesInput,
} from "./product-images.validator";

const TABLE = "sh_produto_imagens";
const PRODUCTS_TABLE = "sh_produtos";
const VARIATIONS_TABLE = "sh_produto_variacoes";

const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
];

type ProductImageRecord = {
  id: string;
  produto_id: string;
  variacao_id: string | null;
  url: string;
  caminho: string | null;
  public_id: string | null;
  resource_type: string;
  texto_alternativo: string | null;
  ordem: number;
  principal: boolean | number;
  ativo: boolean | number;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
};

type UploadedCloudinaryImage = {
  url: string;
  public_id: string;
  resource_type: string;
  caminho: string;
};

export type UploadProductImagesInput = {
  produto_id: string;
  variacao_id?: string | null;
  texto_alternativo?: string | null;
  ordem?: number;
  principal?: boolean;
};

function normalizeImage(image: ProductImageRecord) {
  return {
    ...image,
    ordem: Number(image.ordem),
    principal: Boolean(image.principal),
    ativo: Boolean(image.ativo),
  };
}

// ==========================================
// PRODUTOS E VARIAÇÕES
// ==========================================

async function getAvailableProduct(produtoId: string) {
  const product = await db(PRODUCTS_TABLE)
    .where({ id: produtoId })
    .whereNull("deleted_at")
    .first();

  if (!product || !product.ativo) {
    throw new Error("Produto não encontrado ou inativo.");
  }

  return product;
}

async function ensureProductAvailable(
  produtoId: string,
): Promise<void> {
  await getAvailableProduct(produtoId);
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

// ==========================================
// IMAGENS
// ==========================================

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

// ==========================================
// CLOUDINARY
// ==========================================

function sanitizeFolderName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function uploadToCloudinary(
  buffer: Buffer,
  folder: string,
  publicId: string,
): Promise<UploadedCloudinaryImage> {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        public_id: publicId,
        resource_type: "image",
        overwrite: false,
        unique_filename: false,
      },
      (error, result) => {
        if (error) {
          reject(
            new Error(
              `Cloudinary: ${error.message || "Falha no upload da imagem."}`,
            ),
          );
          return;
        }

        if (!result) {
          reject(
            new Error("Cloudinary: Nenhum resultado retornado pelo upload."),
          );
          return;
        }

        resolve({
          url: result.secure_url,
          public_id: result.public_id,
          resource_type: result.resource_type,
          caminho: folder,
        });
      },
    );

    Readable.from(buffer).pipe(uploadStream);
  });
}

async function removeCloudinaryImages(
  images: UploadedCloudinaryImage[],
): Promise<void> {
  await Promise.allSettled(
    images.map((image) =>
      cloudinary.uploader.destroy(image.public_id, {
        resource_type: image.resource_type as "image",
      }),
    ),
  );
}

// ==========================================
// UPLOAD DE IMAGENS DO PRODUTO
// ==========================================

export async function uploadProductImages(
  files: Express.Multer.File[],
  input: UploadProductImagesInput,
) {
  if (!files?.length) {
    throw new Error("Nenhum arquivo foi enviado.");
  }

  if (files.length > 10) {
    throw new Error(
      "A quantidade de arquivos enviados excede o limite permitido.",
    );
  }

  for (const file of files) {
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      throw new Error("Formato de imagem não permitido.");
    }

    if (!file.buffer || file.buffer.length === 0) {
      throw new Error("O arquivo enviado não é uma imagem válida.");
    }
  }

  const product = await getAvailableProduct(input.produto_id);

  if (input.variacao_id) {
    await ensureVariationBelongsToProduct(
      input.variacao_id,
      input.produto_id,
    );
  }

  const slug = sanitizeFolderName(String(product.slug || ""));

  if (!slug) {
    throw new Error(
      "Produto não possui um slug válido para armazenar as imagens.",
    );
  }

  const folder = `${env.cloudinary.folder}/${slug}`;

  const uploadedImages: UploadedCloudinaryImage[] = [];

  const now = new Date();

  try {
    // Envia os arquivos para o Cloudinary.
    // O upload sequencial facilita a limpeza em caso de falha.

    for (const file of files) {
      const publicId = randomUUID();

      const uploaded = await uploadToCloudinary(
        file.buffer,
        folder,
        publicId,
      );

      uploadedImages.push(uploaded);
    }

    const imageIds = files.map(() => randomUUID());

    // Registra todas as imagens em uma única transação.

    await db.transaction(async (trx: Knex.Transaction) => {
      if (input.principal) {
        await trx(TABLE)
          .where({ produto_id: input.produto_id })
          .whereNull("deleted_at")
          .update({
            principal: false,
            updated_at: now,
          });
      }

      const records = uploadedImages.map((image, index) => ({
        id: imageIds[index],
        produto_id: input.produto_id,
        variacao_id: input.variacao_id ?? null,
        url: image.url,
        caminho: image.caminho,
        public_id: image.public_id,
        resource_type: image.resource_type,
        texto_alternativo: input.texto_alternativo ?? null,
        ordem: (input.ordem ?? 0) + index,
        principal: Boolean(input.principal) && index === 0,
        ativo: true,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      }));

      await trx(TABLE).insert(records);
    });

    const imagens = await Promise.all(
      imageIds.map((id) => getProductImageById(id, true)),
    );

    return {
      message: "Imagens enviadas com sucesso.",
      imagens,
    };
  } catch (error) {
    // Se o banco falhar, remove os arquivos já enviados.
    await removeCloudinaryImages(uploadedImages);

    throw error;
  }
}

// ==========================================
// CADASTRO MANUAL POR URL
// ==========================================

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

// ==========================================
// LISTAGEM
// ==========================================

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

// ==========================================
// BUSCAR POR ID
// ==========================================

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

// ==========================================
// ATUALIZAR
// ==========================================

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

// ==========================================
// EXCLUSÃO LÓGICA
// ==========================================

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
