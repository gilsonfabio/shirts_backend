import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable("sh_colecao_produtos", (table) => {
    table.uuid("colecao_id").notNullable()
      .references("id")
      .inTable("sh_colecoes")
      .onDelete("CASCADE");

    table.uuid("produto_id").notNullable()
      .references("id")
      .inTable("sh_produtos")
      .onDelete("CASCADE");

    table.integer("ordem").notNullable().defaultTo(0);

    table.timestamp("created_at").notNullable().defaultTo(knex.fn.now());

    table.primary(["colecao_id", "produto_id"]);

    table.index(["produto_id"], "idx_colecao_produtos_produto");
    table.index(["colecao_id", "ordem"], "idx_colecao_produtos_ordem");
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("sh_colecao_produtos");
}
