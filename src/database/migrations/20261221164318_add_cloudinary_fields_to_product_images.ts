import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable("sh_produto_imagens", (table) => {
    table.string("public_id", 255).nullable();

    table
      .string("resource_type", 20)
      .notNullable()
      .defaultTo("image");

    table.index(
      ["public_id"],
      "idx_produto_imagens_public_id"
    );
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable("sh_produto_imagens", (table) => {
    table.dropIndex(
      ["public_id"],
      "idx_produto_imagens_public_id"
    );

    table.dropColumn("public_id");
    table.dropColumn("resource_type");
  });
}
