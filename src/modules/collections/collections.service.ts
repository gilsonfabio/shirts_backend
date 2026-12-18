import { randomUUID } from "crypto";

import db from "../../config/database";

import type {
  CreateCollectionInput,
  ListCollectionsInput,
  UpdateCollectionInput,
} from "./collections.validator";

const TABLE = "sh_colecoes";
const PRODUCT_TABLE = "sh_produtos";
const PIVOT_TABLE = "sh_colecao_produtos";

type CollectionRecord = {
  id: string;
  nome: string;
  slug: string;
  descricao: string | null;
  imagem_capa: string | null;
  banner: string | null;
  cor_principal: string | null;
  cor_secundaria: string | null;
  cor_fundo: string | null;
  cor_texto: string | null;
  tipografia: string | null;
  identidade_visual: Record<string, unknown> | string | null;
  data_inicio: Date | null;
  data_fim: Date | null;
  ativo: boolean;
  destaque: boolean;
  ordem: number;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
};

function normalizeCollection(collection: CollectionRecord) {
  let identidadeVisual = collection.identidade_visual;

  if (typeof identidadeVisual === "string") {
    try {
      identidadeVisual = JSON.parse(identidadeVisual);
    } catch {
      identidadeVisual = null;
    }
  }

  return {
    ...collection,
    ativo: Boolean(collection.ativo),
    destaque: Boolean(collection.destaque),
    ordem: Number(collection.ordem),
    identidade_visual: identidadeVisual,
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

  const existingCollection = await query.first();

  if (existingCollection) {
    throw new Error(
      "Já existe uma coleção cadastrada com este slug.",
    );
  }
}

function applyPublicationPeriod(query: ReturnType<typeof db>, now: Date) {
  query
    .where((builder) => {
      builder
        .whereNull("data_inicio")
        .orWhere("data_inicio", "<=", now);
    })
    .where((builder) => {
      builder
        .whereNull("data_fim")
        .orWhere("data_fim", ">=", now);
    });

  return query;
}

export async function createCollection(
  input: CreateCollectionInput,
) {
  await ensureSlugAvailable(input.slug);

  const id = randomUUID();
  const now = new Date();

  await db(TABLE).insert({
    id,
    nome: input.nome,
    slug: input.slug,
    descricao: input.descricao ?? null,

    imagem_capa: input.imagem_capa ?? null,
    banner: input.banner ?? null,

    cor_principal: input.cor_principal ?? null,
    cor_secundaria: input.cor_secundaria ?? null,
    cor_fundo: input.cor_fundo ?? null,
    cor_texto: input.cor_texto ?? null,

    tipografia: input.tipografia ?? null,
    identidade_visual: input.identidade_visual ?? null,

    data_inicio: input.data_inicio ?? null,
    data_fim: input.data_fim ?? null,

    ativo: input.ativo ?? true,
    destaque: input.destaque ?? false,
    ordem: input.ordem ?? 0,

    created_at: now,
    updated_at: now,
  });

  return getCollectionById(id, true);
}

export async function listCollections(
  filters: ListCollectionsInput,
  includeInactive = false,
) {
  const {
    busca,
    ativo,
    destaque,
    pagina,
    limite,
    ordenar_por,
    ordem,
  } = filters;

  const query = db(TABLE).whereNull("deleted_at");

  // O catálogo público mostra somente coleções ativas
  // e dentro do período de publicação.
  if (!includeInactive) {
    query.where("ativo", true);
    applyPublicationPeriod(query, new Date());
  } else if (ativo !== undefined) {
    query.where("ativo", ativo === "true");
  }

  if (busca) {
    query.where((builder) => {
      builder
        .whereRaw("LOWER(nome) LIKE ?", [
          `%${busca.toLowerCase()}%`,
        ])
        .orWhereRaw("LOWER(slug) LIKE ?", [
          `%${busca.toLowerCase()}%`,
        ]);
    });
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

  const colecoes = await query
    .clone()
    .select("*")
    .orderBy(ordenar_por, ordem)
    .limit(limite)
    .offset(offset);

  return {
    colecoes: colecoes.map((collection) =>
      normalizeCollection(collection as CollectionRecord),
    ),
    paginacao: {
      pagina,
      limite,
      total,
      total_paginas: Math.ceil(total / limite),
    },
  };
}

export async function getCollectionById(
  id: string,
  includeInactive = false,
) {
  const query = db(TABLE)
    .where({ id })
    .whereNull("deleted_at");

  if (!includeInactive) {
    query.where("ativo", true);
    applyPublicationPeriod(query, new Date());
  }

  const collection = await query.first();

  if (!collection) {
    throw new Error("Coleção não encontrada.");
  }

  return normalizeCollection(collection as CollectionRecord);
}

export async function getCollectionBySlug(
  slug: string,
  includeInactive = false,
) {
  const query = db(TABLE)
    .where({ slug })
    .whereNull("deleted_at");

  if (!includeInactive) {
    query.where("ativo", true);
    applyPublicationPeriod(query, new Date());
  }

  const collection = await query.first();

  if (!collection) {
    throw new Error("Coleção não encontrada.");
  }

  return normalizeCollection(collection as CollectionRecord);
}

export async function updateCollection(
  id: string,
  input: UpdateCollectionInput,
) {
  const currentCollection = await getCollectionById(id, true);

  const newStartDate =
    input.data_inicio !== undefined
      ? input.data_inicio
      : currentCollection.data_inicio;

  const newEndDate =
    input.data_fim !== undefined
      ? input.data_fim
      : currentCollection.data_fim;

  if (
    newStartDate !== null &&
    newEndDate !== null &&
    newEndDate <= newStartDate
  ) {
    throw new Error(
      "A data de término deve ser posterior à data de início.",
    );
  }

  if (input.slug !== undefined) {
    await ensureSlugAvailable(input.slug, id);
  }

  const updateData: Record<string, unknown> = {
    ...input,
    updated_at: new Date(),
  };

  if (input.identidade_visual !== undefined) {
    updateData.identidade_visual =
      input.identidade_visual === null
        ? null
        : JSON.stringify(input.identidade_visual);
  }

  await db(TABLE)
    .where({ id })
    .whereNull("deleted_at")
    .update(updateData);

  return getCollectionById(id, true);
}

export async function deleteCollection(
  id: string,
): Promise<void> {
  await getCollectionById(id, true);

  const now = new Date();

  await db(TABLE)
    .where({ id })
    .whereNull("deleted_at")
    .update({
      ativo: false,
      destaque: false,
      deleted_at: now,
      updated_at: now,
    });
}

/**
 * Substitui todos os produtos associados à coleção.
 * A operação é executada dentro de uma transação.
 */
export async function replaceCollectionProducts(
  colecaoId: string,
  produtoIds: string[],
): Promise<void> {
  await getCollectionById(colecaoId, true);

  const uniqueIds = new Set(produtoIds);

  if (uniqueIds.size !== produtoIds.length) {
    throw new Error(
      "A lista contém produtos duplicados.",
    );
  }

  await db.transaction(async (trx) => {
    if (produtoIds.length > 0) {
      const products = await trx(PRODUCT_TABLE)
        .select("id")
        .whereIn("id", produtoIds)
        .whereNull("deleted_at");

      if (products.length !== uniqueIds.size) {
        throw new Error(
          "Um ou mais produtos não foram encontrados.",
        );
      }
    }

    await trx(PIVOT_TABLE)
      .where({ colecao_id: colecaoId })
      .del();

    if (produtoIds.length > 0) {
      const now = new Date();

      await trx(PIVOT_TABLE).insert(
        produtoIds.map((produtoId, index) => ({
          colecao_id: colecaoId,
          produto_id: produtoId,
          ordem: index,
          created_at: now,
        })),
      );
    }
  });
}

/**
 * Lista os produtos associados a uma coleção.
 */

export async function getCollectionProducts(
  colecaoId: string,
  includeInactive = false,
) {
  await getCollectionById(colecaoId, includeInactive);

  const query = db(`${PIVOT_TABLE} as cp`)
    .join(`${PRODUCT_TABLE} as p`, "p.id", "cp.produto_id")
    .where("cp.colecao_id", colecaoId)
    .whereNull("p.deleted_at");

  if (!includeInactive) {
    query.where("p.ativo", true);
  }

  const produtos = await query
    .select(
      "p.*",
      "cp.ordem as ordem_colecao",
    )
    .orderBy("cp.ordem", "asc");

  return produtos.map((produto) => ({
    ...produto,
    preco: Number(produto.preco),
    preco_promocional:
      produto.preco_promocional === null
        ? null
        : Number(produto.preco_promocional),
    destaque: Boolean(produto.destaque),
    ativo: Boolean(produto.ativo),
    ordem_colecao: Number(produto.ordem_colecao),
  }));
}

/**
 * Recupera as coleções de um produto.
 * Permite preservar a identidade visual da coleção
 * durante a navegação nas páginas de produtos.
 */
export async function getCollectionsByProductId(
  produtoId: string,
) {
  const now = new Date();

  const colecoes = await db(`${PIVOT_TABLE} as cp`)
    .join(`${TABLE} as c`, "c.id", "cp.colecao_id")
    .where("cp.produto_id", produtoId)
    .where("c.ativo", true)
    .whereNull("c.deleted_at")
    .where((builder) => {
      builder
        .whereNull("c.data_inicio")
        .orWhere("c.data_inicio", "<=", now);
    })
    .where((builder) => {
      builder
        .whereNull("c.data_fim")
        .orWhere("c.data_fim", ">=", now);
    })
    .select(
      "c.*",
      "cp.ordem as ordem_produto",
    )
    .orderBy("cp.ordem", "asc");

  return colecoes.map((collection) =>
    normalizeCollection(collection as CollectionRecord),
  );
}
