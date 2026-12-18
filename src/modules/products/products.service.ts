import { randomUUID } from "crypto";

import db from "../../config/database";

import type {
  CreateProductInput,
  ListProductsInput,
  UpdateProductInput,
} from "./products.validator";

const TABLE = "sh_produtos";

type ProductRecord = {
  id: string;
  nome: string;
  slug: string;
  descricao: string | null;
  marca: string | null;
  tipo: string | null;
  preco: string | number;
  preco_promocional: string | number | null;
  destaque: boolean;
  ativo: boolean;
  meta_titulo: string | null;
  meta_descricao: string | null;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
};

function normalizeProduct(product: ProductRecord) {
  return {
    ...product,
    preco: Number(product.preco),
    preco_promocional:
      product.preco_promocional === null
        ? null
        : Number(product.preco_promocional),
  };
}

async function ensureSlugAvailable(
  slug: string,
  excludeId?: string,
): Promise<void> {
  const query = db(TABLE)
    .select("id")
    .where("slug", slug);

  if (excludeId) {
    query.whereNot("id", excludeId);
  }

  const existingProduct = await query.first();

  if (existingProduct) {
    throw new Error("Já existe um produto cadastrado com este slug.");
  }
}

export async function createProduct(input: CreateProductInput) {
  await ensureSlugAvailable(input.slug);

  const precoPromocional = input.preco_promocional ?? null;

  if (
    precoPromocional !== null &&
    precoPromocional >= input.preco
  ) {
    throw new Error(
      "O preço promocional deve ser menor que o preço original.",
    );
  }

  const id = randomUUID();
  const now = new Date();

  await db(TABLE).insert({
    id,
    nome: input.nome,
    slug: input.slug,
    descricao: input.descricao ?? null,
    marca: input.marca ?? null,
    tipo: input.tipo ?? null,
    preco: input.preco,
    preco_promocional: precoPromocional,
    destaque: input.destaque ?? false,
    ativo: input.ativo ?? true,
    meta_titulo: input.meta_titulo ?? null,
    meta_descricao: input.meta_descricao ?? null,
    created_at: now,
    updated_at: now,
  });

  return getProductById(id, true);
}

export async function listProducts(
  filters: ListProductsInput,
  includeInactive = false,
) {
  const {
    busca,
    marca,
    tipo,
    ativo,
    destaque,
    pagina,
    limite,
    ordenar_por,
    ordem,
  } = filters;

  const query = db(TABLE).whereNull("deleted_at");

  // O catálogo público mostra somente produtos ativos.
  if (!includeInactive) {
    query.where("ativo", true);
  } else if (ativo !== undefined) {
    query.where("ativo", ativo === "true");
  }

  if (busca) {
    query.where((builder) => {
      builder
        .whereRaw("LOWER(nome) LIKE ?", [`%${busca.toLowerCase()}%`])
        .orWhereRaw("LOWER(slug) LIKE ?", [`%${busca.toLowerCase()}%`]);
    });
  }

  if (marca) {
    query.where("marca", marca);
  }

  if (tipo) {
    query.where("tipo", tipo);
  }

  if (destaque !== undefined) {
    query.where("destaque", destaque === "true");
  }

  const countResult = await query
    .clone()
    .count({ total: "id" })
    .first();

  const total = Number(countResult?.total ?? 0);
  const offset = (pagina - 1) * limite;

  const produtos = await query
    .clone()
    .select("*")
    .orderBy(ordenar_por, ordem)
    .limit(limite)
    .offset(offset);

  return {
    produtos: produtos.map((product) =>
      normalizeProduct(product as ProductRecord),
    ),
    paginacao: {
      pagina,
      limite,
      total,
      total_paginas: Math.ceil(total / limite),
    },
  };
}

export async function getProductById(
  id: string,
  includeInactive = false,
) {
  const query = db(TABLE)
    .where({ id })
    .whereNull("deleted_at");

  if (!includeInactive) {
    query.where("ativo", true);
  }

  const product = await query.first();

  if (!product) {
    throw new Error("Produto não encontrado.");
  }

  return normalizeProduct(product as ProductRecord);
}

export async function getProductBySlug(
  slug: string,
  includeInactive = false,
) {
  const query = db(TABLE)
    .where({ slug })
    .whereNull("deleted_at");

  if (!includeInactive) {
    query.where("ativo", true);
  }

  const product = await query.first();

  if (!product) {
    throw new Error("Produto não encontrado.");
  }

  return normalizeProduct(product as ProductRecord);
}

export async function updateProduct(
  id: string,
  input: UpdateProductInput,
) {
  const currentProduct = await getProductById(id, true);

  const newPrice =
    input.preco !== undefined
      ? input.preco
      : currentProduct.preco;

  const newPromotionalPrice =
    input.preco_promocional !== undefined
      ? input.preco_promocional
      : currentProduct.preco_promocional;

  if (
    newPromotionalPrice !== null &&
    newPromotionalPrice !== undefined &&
    newPromotionalPrice >= newPrice
  ) {
    throw new Error(
      "O preço promocional deve ser menor que o preço original.",
    );
  }

  if (input.slug !== undefined) {
    await ensureSlugAvailable(input.slug, id);
  }

  await db(TABLE)
    .where({ id })
    .whereNull("deleted_at")
    .update({
      ...input,
      updated_at: new Date(),
    });

  return getProductById(id, true);
}

export async function deleteProduct(id: string): Promise<void> {
  await getProductById(id, true);

  await db(TABLE)
    .where({ id })
    .whereNull("deleted_at")
    .update({
      ativo: false,
      destaque: false,
      deleted_at: new Date(),
      updated_at: new Date(),
    });
}
