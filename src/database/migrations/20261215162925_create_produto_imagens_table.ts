import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable("sh_produto_imagens", (table) => {
    // Identificação
    table.uuid("id").primary();

    // Relacionamento com produto
    table
      .uuid("produto_id")
      .notNullable()
      .references("id")
      .inTable("sh_produtos")
      .onDelete("CASCADE");

    // Relacionamento opcional com variação
    table
      .uuid("variacao_id")
      .nullable()
      .references("id")
      .inTable("sh_produto_variacoes")
      .onDelete("SET NULL");

    // Dados da imagem
    table.string("url", 500).notNullable();
    table.string("caminho", 500).nullable();
    table.string("texto_alternativo", 255).nullable();

    // Organização
    table.integer("ordem").notNullable().defaultTo(0);
    table.boolean("principal").notNullable().defaultTo(false);
    table.boolean("ativo").notNullable().defaultTo(true);

    // Auditoria
    table.timestamps(true, true);

    // Exclusão lógica
    table.timestamp("deleted_at").nullable();

    // Índices
    table.index(["produto_id"], "idx_produto_imagens_produto");
    table.index(["variacao_id"], "idx_produto_imagens_variacao");
    table.index(["principal"], "idx_produto_imagens_principal");
    table.index(["ativo"], "idx_produto_imagens_ativo");
    table.index(["ordem"], "idx_produto_imagens_ordem");
    table.index(["deleted_at"], "idx_produto_imagens_deleted_at");
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("sh_produto_imagens");
}
