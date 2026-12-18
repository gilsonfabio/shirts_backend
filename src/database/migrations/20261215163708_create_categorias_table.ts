
import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable("sh_categorias", (table) => {
    table.uuid("id").primary();

    table.string("nome", 150).notNullable();
    table.string("slug", 191).notNullable().unique();
    table.text("descricao").nullable();

    table.uuid("parent_id")
      .nullable()
      .references("id")
      .inTable("sh_categorias")
      .onDelete("SET NULL");

    table.string("imagem", 500).nullable();

    table.integer("ordem").notNullable().defaultTo(0);
    table.boolean("ativo").notNullable().defaultTo(true);

    table.timestamps(true, true);
    table.timestamp("deleted_at").nullable();

    table.index(["parent_id"], "idx_categorias_parent");
    table.index(["nome"], "idx_categorias_nome");
    table.index(["ativo"], "idx_categorias_ativo");
    table.index(["ordem"], "idx_categorias_ordem");
    table.index(["deleted_at"], "idx_categorias_deleted_at");
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("sh_categorias");
}
