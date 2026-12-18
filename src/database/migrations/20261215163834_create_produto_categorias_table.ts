
import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable("sh_produto_categorias", (table) => {
    table.uuid("produto_id").notNullable()
      .references("id")
      .inTable("sh_produtos")
      .onDelete("CASCADE");

    table.uuid("categoria_id").notNullable()
      .references("id")
      .inTable("sh_categorias")
      .onDelete("CASCADE");

    table.timestamp("created_at").notNullable().defaultTo(knex.fn.now());

    table.primary(["produto_id", "categoria_id"]);

    table.index(["categoria_id"], "idx_produto_categorias_categoria");
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("sh_produto_categorias");
}
