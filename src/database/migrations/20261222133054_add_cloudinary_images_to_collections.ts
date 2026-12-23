import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable("sh_colecoes", (table) => {
    table.string("imagem_capa_public_id", 255).nullable();
    table.string("banner_public_id", 255).nullable();
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable("sh_colecoes", (table) => {
    table.dropColumn("imagem_capa_public_id");
    table.dropColumn("banner_public_id");
  });
}