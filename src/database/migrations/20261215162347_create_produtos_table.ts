import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable("sh_produtos", (table) => {
    // Identificação
    table.uuid("id").primary();

    // Dados principais
    table.string("nome", 191).notNullable();
    table.string("slug", 191).notNullable().unique();
    table.text("descricao").nullable();
    table.string("marca", 100).nullable();

    // Classificação
    table.string("tipo", 50).nullable();

    // Preços
    table.decimal("preco", 12, 2).notNullable();
    table.decimal("preco_promocional", 12, 2).nullable();

    // Controle de catálogo
    table.boolean("destaque").notNullable().defaultTo(false);
    table.boolean("ativo").notNullable().defaultTo(true);

    // SEO
    table.string("meta_titulo", 191).nullable();
    table.string("meta_descricao", 255).nullable();

    // Auditoria
    table.timestamps(true, true);

    // Exclusão lógica
    table.timestamp("deleted_at").nullable();

    // Índices
    table.index(["nome"], "idx_produtos_nome");
    table.index(["ativo"], "idx_produtos_ativo");
    table.index(["destaque"], "idx_produtos_destaque");
    table.index(["tipo"], "idx_produtos_tipo");
    table.index(["deleted_at"], "idx_produtos_deleted_at");
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("sh_produtos");
}
