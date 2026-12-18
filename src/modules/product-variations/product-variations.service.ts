
import { randomUUID } from "crypto";

import db from "../../config/database";

import type {
  CreateProductVariationInput,
  ListProductVariationsInput,
  UpdateProductVariationInput,
} from "./product-variations.validator";

const TABLE = "sh_produto_variacoes";
const PRODUCTS_TABLE = "sh_produtos";

type ProductVariationRecord = {
  id: string;
  produto_id: string;
  sku: string;
  tamanho: string | null;
  cor: string | null;
  cor_hexadecimal: string | null;
  preco: string | number | null;
  quantidade_estoque: number;
  quantidade_reservada: number;
  ativo: boolean;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
};

function normalizeVariation(variation: ProductVariationRecord) {
  return {
    ...variation,
    preco:
      variation.preco === null
        ? null
        : Number(variation.preco),
    quantidade_estoque: Number(variation.quantidade_estoque),
    quantidade_reservada: Number(variation.quantidade_reservada),
    quantidade_disponivel:
      Number(variation.quantidade_estoque) -
      Number(variation.quantidade_reservada),
  };
}

async function ensureSkuAvailable(
  sku: string,
  excludeId?: string,
): Promise<void> {
  const query = db(TABLE)
    .select("id")
    .where("sku", sku);

  if (excludeId) {
    query.whereNot("id", excludeId);
  }

  const existingVariation = await query.first();

  if (existingVariation) {
    throw new Error("Já existe uma variação cadastrada com este SKU.");
  }
}

async function ensureProductAvailable(produtoId: string): Promise<void> {
  const product = await db(PRODUCTS_TABLE)
    .select("id")
    .where({ id: produtoId, ativo: true })
    .whereNull("deleted_at")
    .first();

  if (!product) {
    throw new Error("Produto não encontrado ou inativo.");
  }
}

function validateStock(
  quantidadeEstoque: number,
  quantidadeReservada: number,
): void {
  if (quantidadeReservada > quantidadeEstoque) {
    throw new Error(
      "A quantidade reservada não pode ser maior que a quantidade em estoque.",
    );
  }
}

export async function createProductVariation(
  input: CreateProductVariationInput,
) {
  await ensureProductAvailable(input.produto_id);
  await ensureSkuAvailable(input.sku);

  const quantidadeEstoque = input.quantidade_estoque ?? 0;
  const quantidadeReservada = 0;

  const id = randomUUID();
  const now = new Date();

  await db(TABLE).insert({
    id,
    produto_id: input.produto_id,
    sku: input.sku,
    tamanho: input.tamanho,
    cor: input.cor,
    cor_hexadecimal: input.cor_hexadecimal ?? null,
    preco: input.preco ?? null,
    quantidade_estoque: quantidadeEstoque,
    quantidade_reservada: quantidadeReservada,
    ativo: input.ativo ?? true,
    created_at: now,
    updated_at: now,
  });

  return getProductVariationById(id, true);
}

export async function listProductVariations(
  filters: ListProductVariationsInput,
  includeInactive = false,
) {
  const {
    produto_id,
    busca,
    tamanho,
    cor,
    ativo,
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

  if (busca) {
    query.where((builder) => {
      builder
        .whereRaw("LOWER(sku) LIKE ?", [`%${busca.toLowerCase()}%`])
        .orWhereRaw("LOWER(tamanho) LIKE ?", [`%${busca.toLowerCase()}%`])
        .orWhereRaw("LOWER(cor) LIKE ?", [`%${busca.toLowerCase()}%`]);
    });
  }

  if (tamanho) {
    query.where("tamanho", tamanho);
  }

  if (cor) {
    query.where("cor", cor);
  }

  const countResult = await query
    .clone()
    .count({ total: "id" })
    .first();

  const total = Number(countResult?.total ?? 0);
  const offset = (pagina - 1) * limite;

  const variacoes = await query
    .clone()
    .select("*")
    .orderBy(ordenar_por, ordem)
    .limit(limite)
    .offset(offset);

  return {
    variacoes: variacoes.map((variation) =>
      normalizeVariation(variation as ProductVariationRecord),
    ),
    paginacao: {
      pagina,
      limite,
      total,
      total_paginas: Math.ceil(total / limite),
    },
  };
}

export async function getProductVariationById(
  id: string,
  includeInactive = false,
) {
  const query = db(TABLE)
    .where({ id })
    .whereNull("deleted_at");

  if (!includeInactive) {
    query.where("ativo", true);
  }

  const variation = await query.first();

  if (!variation) {
    throw new Error("Variação de produto não encontrada.");
  }

  return normalizeVariation(variation as ProductVariationRecord);
}

export async function updateProductVariation(
  id: string,
  input: UpdateProductVariationInput,
) {
  if (input.sku !== undefined) {
    await ensureSkuAvailable(input.sku, id);
  }

  await db.transaction(async (trx) => {
    const currentVariation = await trx(TABLE)
      .where({ id })
      .whereNull("deleted_at")
      .forUpdate()
      .first();

    if (!currentVariation) {
      throw new Error("Variação de produto não encontrada.");
    }

    const newStock = input.quantidade_estoque !== undefined
      ? input.quantidade_estoque
      : Number(currentVariation.quantidade_estoque);
    const reserved = Number(currentVariation.quantidade_reservada);
    validateStock(newStock, reserved);

    await trx(TABLE)
      .where({ id })
      .whereNull("deleted_at")
      .update({
        ...input,
        updated_at: new Date(),
      });
  });

  return getProductVariationById(id, true);
}

export async function deleteProductVariation(id: string): Promise<void> {
  await getProductVariationById(id, true);

  const now = new Date();

  await db(TABLE)
    .where({ id })
    .whereNull("deleted_at")
    .update({
      ativo: false,
      deleted_at: now,
      updated_at: now,
    });
}
