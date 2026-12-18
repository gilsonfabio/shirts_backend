
import { randomUUID } from "crypto";

import db from "../../config/database";

import type {
  AssignProductsToCategoryInput,
  AssignCategoriesToProductInput,
  ListProductCategoriesInput,
  UpdateProductCategoriesInput,
} from "./product-categories.validator";

const PRODUCTS_TABLE = "sh_produtos";
const CATEGORIES_TABLE = "sh_categorias";
const RELATION_TABLE = "sh_produto_categorias";

interface ProductCategoryRecord {
  produto_id: string;
  categoria_id: string;
  created_at: Date;
}

interface ProductRecord {
  id: string;
  nome: string;
  slug: string;
  ativo: boolean | number;
}

interface CategoryRecord {
  id: string;
  nome: string;
  slug: string;
  ativo: boolean | number;
}

async function ensureProductsExist(
  productIds: string[],
): Promise<void> {
  const products: { id: string }[] = await db(PRODUCTS_TABLE)
    .select("id")
    .whereIn("id", productIds)
    .whereNull("deleted_at")
    .andWhere("ativo", true);

  const foundIds = new Set(products.map((product) => product.id));

  if (foundIds.size !== productIds.length) {
    throw new Error("Um ou mais produtos não foram encontrados ou estão inativos.");
  }
}

async function ensureCategoriesExist(
  categoryIds: string[],
): Promise<void> {
  const categories: { id: string }[] = await db(CATEGORIES_TABLE)
    .select("id")
    .whereIn("id", categoryIds)
    .whereNull("deleted_at")
    .andWhere("ativo", true);

  const foundIds = new Set(categories.map((category) => category.id));

  if (foundIds.size !== categoryIds.length) {
    throw new Error("Uma ou mais categorias não foram encontradas ou estão inativas.");
  }
}

export async function assignProductsToCategory(
  input: AssignProductsToCategoryInput,
): Promise<{ message: string; vinculados: number }> {
  const { categoria_id, produtos_ids } = input;

  await ensureCategoriesExist([categoria_id]);
  await ensureProductsExist(produtos_ids);

  return db.transaction(async (trx) => {
    const existingRelations: { produto_id: string }[] = await trx(
      RELATION_TABLE,
    )
      .select("produto_id")
      .where("categoria_id", categoria_id)
      .whereIn("produto_id", produtos_ids);

    const existingIds = new Set(
      existingRelations.map((relation) => relation.produto_id),
    );

    const newRelations = produtos_ids
      .filter((produtoId) => !existingIds.has(produtoId))
      .map((produtoId) => ({
        produto_id: produtoId,
        categoria_id,
        created_at: trx.fn.now(),
      }));

    if (newRelations.length > 0) {
      await trx(RELATION_TABLE).insert(newRelations);
    }

    return {
      message: "Produtos vinculados à categoria com sucesso.",
      vinculados: newRelations.length,
    };
  });
}

export async function assignCategoriesToProduct(
  input: AssignCategoriesToProductInput,
): Promise<{ message: string; vinculadas: number }> {
  const { produto_id, categorias_ids } = input;

  await ensureProductsExist([produto_id]);
  await ensureCategoriesExist(categorias_ids);

  return db.transaction(async (trx) => {
    const existingRelations: { categoria_id: string }[] = await trx(
      RELATION_TABLE,
    )
      .select("categoria_id")
      .where("produto_id", produto_id)
      .whereIn("categoria_id", categorias_ids);

    const existingIds = new Set(
      existingRelations.map((relation) => relation.categoria_id),
    );

    const newRelations = categorias_ids
      .filter((categoriaId) => !existingIds.has(categoriaId))
      .map((categoriaId) => ({
        produto_id,
        categoria_id: categoriaId,
        created_at: trx.fn.now(),
      }));

    if (newRelations.length > 0) {
      await trx(RELATION_TABLE).insert(newRelations);
    }

    return {
      message: "Categorias vinculadas ao produto com sucesso.",
      vinculadas: newRelations.length,
    };
  });
}

export async function updateProductCategories(
  input: UpdateProductCategoriesInput,
): Promise<{ message: string; vinculadas: number }> {
  const { produto_id, categorias_ids } = input;

  await ensureProductsExist([produto_id]);

  if (categorias_ids.length > 0) {
    await ensureCategoriesExist(categorias_ids);
  }

  return db.transaction(async (trx) => {
    await trx(RELATION_TABLE)
      .where("produto_id", produto_id)
      .delete();

    if (categorias_ids.length > 0) {
      await trx(RELATION_TABLE).insert(
        categorias_ids.map((categoriaId) => ({
          produto_id,
          categoria_id: categoriaId,
          created_at: trx.fn.now(),
        })),
      );
    }

    return {
      message: "Categorias do produto atualizadas com sucesso.",
      vinculadas: categorias_ids.length,
    };
  });
}

export async function listProductCategories(
  filters: ListProductCategoriesInput,
  includeInactive = false,
): Promise<{
  data: {
    produto_id: string;
    categoria_id: string;
    produto: ProductRecord;
    categoria: CategoryRecord;
    created_at: Date;
  }[];
  pagination: {
    pagina: number;
    limite: number;
    total: number;
    totalPaginas: number;
  };
}> {
  const {
    produto_id,
    categoria_id,
    pagina,
    limite,
  } = filters;

  const query = db(`${RELATION_TABLE} as pc`)
    .join(`${PRODUCTS_TABLE} as p`, "p.id", "pc.produto_id")
    .join(`${CATEGORIES_TABLE} as c`, "c.id", "pc.categoria_id")
    .whereNull("p.deleted_at")
    .whereNull("c.deleted_at");

  if (!includeInactive) {
    query
      .andWhere("p.ativo", true)
      .andWhere("c.ativo", true);
  }

  if (produto_id) {
    query.andWhere("pc.produto_id", produto_id);
  }

  if (categoria_id) {
    query.andWhere("pc.categoria_id", categoria_id);
  }

  const countQuery = query.clone().count({
    total: "pc.produto_id",
  }).first();

  const totalResult = await countQuery;
  const total = Number(totalResult?.total ?? 0);

  const relations: ProductCategoryRecord[] = await query
    .select(
      "pc.produto_id",
      "pc.categoria_id",
      "pc.created_at",
    )
    .orderBy("pc.created_at", "desc")
    .limit(limite)
    .offset((pagina - 1) * limite);

  const productIds = [...new Set(relations.map((item) => item.produto_id))];
  const categoryIds = [...new Set(relations.map((item) => item.categoria_id))];

  const products: ProductRecord[] = productIds.length
    ? await db(PRODUCTS_TABLE)
        .select("id", "nome", "slug", "ativo")
        .whereIn("id", productIds)
    : [];

  const categories: CategoryRecord[] = categoryIds.length
    ? await db(CATEGORIES_TABLE)
        .select("id", "nome", "slug", "ativo")
        .whereIn("id", categoryIds)
    : [];

  const productsMap = new Map(
    products.map((product) => [product.id, product]),
  );

  const categoriesMap = new Map(
    categories.map((category) => [category.id, category]),
  );

  const data = relations.map((relation) => ({
    ...relation,
    produto: productsMap.get(relation.produto_id)!,
    categoria: categoriesMap.get(relation.categoria_id)!,
  }));

  return {
    data,
    pagination: {
      pagina,
      limite,
      total,
      totalPaginas: Math.ceil(total / limite),
    },
  };
}

export async function removeProductFromCategory(
  produtoId: string,
  categoriaId: string,
): Promise<{ message: string }> {
  const deleted = await db(RELATION_TABLE)
    .where({
      produto_id: produtoId,
      categoria_id: categoriaId,
    })
    .delete();

  if (!deleted) {
    throw new Error("Vínculo entre produto e categoria não encontrado.");
  }

  return {
    message: "Produto removido da categoria com sucesso.",
  };
}

export async function removeCategoryFromProduct(
  produtoId: string,
  categoriaId: string,
): Promise<{ message: string }> {
  return removeProductFromCategory(produtoId, categoriaId);
}
