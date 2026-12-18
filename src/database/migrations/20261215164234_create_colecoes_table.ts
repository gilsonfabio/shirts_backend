import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable("sh_colecoes", (table) => {
    table.uuid("id").primary();

    table.string("nome", 150).notNullable();
    table.string("slug", 191).notNullable().unique();
    table.text("descricao").nullable();

    table.string("imagem_capa", 500).nullable();
    table.string("banner", 500).nullable();

    // Identidade visual da coleção
    table.string("cor_principal", 7).nullable();
    table.string("cor_secundaria", 7).nullable();
    table.string("cor_fundo", 7).nullable();
    table.string("cor_texto", 7).nullable();
    table.string("tipografia", 100).nullable();
    table.json("identidade_visual").nullable();

    // Período de publicação
    table.timestamp("data_inicio").nullable();
    table.timestamp("data_fim").nullable();

    table.boolean("ativo").notNullable().defaultTo(true);
    table.boolean("destaque").notNullable().defaultTo(false);
    table.integer("ordem").notNullable().defaultTo(0);

    table.timestamps(true, true);
    table.timestamp("deleted_at").nullable();

    table.index(["ativo"], "idx_colecoes_ativo");
    table.index(["destaque"], "idx_colecoes_destaque");
    table.index(["ordem"], "idx_colecoes_ordem");
    table.index(["data_inicio", "data_fim"], "idx_colecoes_periodo");
    table.index(["deleted_at"], "idx_colecoes_deleted_at");
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("sh_colecoes");
}
