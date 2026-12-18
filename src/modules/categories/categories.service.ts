
import { randomUUID } from "node:crypto";

import db from "../../config/database";

import type {
  CreateCategoryInput,
  UpdateCategoryInput,
  ListCategoriesInput,
} from "./categories.validator";

const TABLE = "sh_categorias";

interface CategoryRecord {
  id: string;
  nome: string;
  slug: string;
  descricao: string | null;
  parent_id: string | null;
  imagem: string | null;
  ordem: number;
  ativo: boolean | number;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

interface CategoryParentRecord {
  parent_id: string | null;
}

export interface Category extends Omit<CategoryRecord, "ativo" | "ordem"> {
  ativo: boolean;
  ordem: number;
}

function normalizeCategory(category: CategoryRecord): Category {
  return {
    ...category,
    ativo: Boolean(category.ativo),
    ordem: Number(category.ordem),
  };
}

async function ensureCategoryExists(
  id: string,
  includeInactive = true,
): Promise<CategoryRecord> {
  const query = db(TABLE).where({ id }).whereNull("deleted_at");

  if (!includeInactive) {
    query.where("ativo", true);
  }

  const category = await query.first();

  if (!category) {
    throw new Error("Categoria não encontrada.");
  }

  return category as CategoryRecord;
}

async function ensureSlugAvailable(
  slug: string,
  ignoreId?: string,
): Promise<void> {
  const query = db(TABLE).where({ slug });

  if (ignoreId) {
    query.whereNot("id", ignoreId);
  }

  const existing = await query.first();

  if (existing) {
    throw new Error("Já existe uma categoria cadastrada com este slug.");
  }
}

async function ensureParentAvailable(
  parentId: string | null | undefined,
  categoryId?: string,
): Promise<void> {
  if (parentId === undefined || parentId === null) {
    return;
  }

  if (categoryId && parentId === categoryId) {
    throw new Error("Uma categoria não pode ser pai dela mesma.");
  }

  const parent = await db(TABLE)
    .where({ id: parentId, ativo: true })
    .whereNull("deleted_at")
    .first();

  if (!parent) {
    throw new Error("Categoria pai não encontrada ou inativa.");
  }

  if (categoryId) {
    let currentParentId: string | null = parentId;

    while (currentParentId) {
      if (currentParentId === categoryId) {
        throw new Error(
          "Não é permitido criar uma hierarquia circular de categorias.",
        );
      }

      const currentParent: CategoryParentRecord | undefined =
        await db(TABLE)
          .select("parent_id")
          .where({ id: currentParentId })
          .whereNull("deleted_at")
          .first();

      currentParentId = currentParent?.parent_id ?? null;
    }
  }
}

export async function createCategory(
  input: CreateCategoryInput,
): Promise<Category> {
  await ensureSlugAvailable(input.slug);
  await ensureParentAvailable(input.parent_id);

  const id = randomUUID();
  const now = new Date();

  await db(TABLE).insert({
    id,
    nome: input.nome,
    slug: input.slug,
    descricao: input.descricao ?? null,
    parent_id: input.parent_id ?? null,
    imagem: input.imagem ?? null,
    ordem: input.ordem ?? 0,
    ativo: input.ativo ?? true,
    created_at: now,
    updated_at: now,
  });

  return getCategoryById(id, true);
}

export async function listCategories(
  filters: ListCategoriesInput,
  includeInactive = false,
): Promise<{
  categorias: Category[];
  paginacao: {
    pagina: number;
    limite: number;
    total: number;
    total_paginas: number;
  };
}> {
  const query = db(TABLE).whereNull("deleted_at");

  if (!includeInactive) {
    query.where("ativo", true);
  } else if (filters.ativo !== undefined) {
    query.where("ativo", filters.ativo === "true");
  }

  if (filters.nome) {
    query.where("nome", "like", `%${filters.nome}%`);
  }

  if (filters.slug) {
    query.where("slug", filters.slug);
  }

  if (filters.parent_id) {
    query.where("parent_id", filters.parent_id);
  }

  const countQuery = query
    .clone()
    .clearSelect()
    .clearOrder()
    .count({ total: "*" });

  const [{ total }] = await countQuery;
  const totalRegistros = Number(total);

  const categorias = await query
    .select("*")
    .orderBy(filters.ordenar_por, filters.ordem)
    .limit(filters.limite)
    .offset((filters.pagina - 1) * filters.limite);

  return {
    categorias: (categorias as CategoryRecord[]).map(normalizeCategory),
    paginacao: {
      pagina: filters.pagina,
      limite: filters.limite,
      total: totalRegistros,
      total_paginas: Math.ceil(totalRegistros / filters.limite),
    },
  };
}

export async function getCategoryById(
  id: string,
  includeInactive = false,
): Promise<Category> {
  const category = await ensureCategoryExists(id, includeInactive);
  return normalizeCategory(category);
}

export async function getCategoryBySlug(
  slug: string,
  includeInactive = false,
): Promise<Category> {
  const query = db(TABLE).where({ slug }).whereNull("deleted_at");

  if (!includeInactive) {
    query.where("ativo", true);
  }

  const category = await query.first();

  if (!category) {
    throw new Error("Categoria não encontrada.");
  }

  return normalizeCategory(category as CategoryRecord);
}

export async function updateCategory(
  id: string,
  input: UpdateCategoryInput,
): Promise<Category> {
  const current = await ensureCategoryExists(id, true);

  if (input.slug && input.slug !== current.slug) {
    await ensureSlugAvailable(input.slug, id);
  }

  if (input.parent_id !== undefined) {
    await ensureParentAvailable(input.parent_id, id);
  }

  const updateData: Record<string, unknown> = {
    updated_at: new Date(),
  };

  if (input.nome !== undefined) updateData.nome = input.nome;
  if (input.slug !== undefined) updateData.slug = input.slug;
  if (input.descricao !== undefined) updateData.descricao = input.descricao;
  if (input.parent_id !== undefined) updateData.parent_id = input.parent_id;
  if (input.imagem !== undefined) updateData.imagem = input.imagem;
  if (input.ordem !== undefined) updateData.ordem = input.ordem;
  if (input.ativo !== undefined) updateData.ativo = input.ativo;

  await db(TABLE).where({ id }).whereNull("deleted_at").update(updateData);

  return getCategoryById(id, true);
}

export async function deleteCategory(
  id: string,
): Promise<{ message: string }> {
  await ensureCategoryExists(id, true);

  const hasActiveChildren = await db(TABLE)
    .where({ parent_id: id, ativo: true })
    .whereNull("deleted_at")
    .first();

  if (hasActiveChildren) {
    throw new Error(
      "Não é possível excluir uma categoria que possui subcategorias ativas.",
    );
  }

  const now = new Date();

  await db(TABLE).where({ id }).whereNull("deleted_at").update({
    ativo: false,
    deleted_at: now,
    updated_at: now,
  });

  return { message: "Categoria excluída com sucesso." };
}
