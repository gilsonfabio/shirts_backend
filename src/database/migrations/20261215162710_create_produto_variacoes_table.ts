import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable("sh_produto_variacoes", (table) => {
    // Identificação
    table.uuid("id").primary();

    // Relacionamento
    table
      .uuid("produto_id")
      .notNullable()
      .references("id")
      .inTable("sh_produtos")
      .onDelete("CASCADE");

    // Identificação da variação
    table.string("sku", 100).notNullable().unique();

    // Características
    table.string("tamanho", 30).nullable();
    table.string("cor", 50).nullable();
    table.string("cor_hexadecimal", 7).nullable();

    // Preço próprio (null utiliza o preço do produto)
    table.decimal("preco", 12, 2).nullable();

    // Controle de estoque
    table.integer("quantidade_estoque").notNullable().defaultTo(0);
    table.integer("quantidade_reservada").notNullable().defaultTo(0);

    // Status
    table.boolean("ativo").notNullable().defaultTo(true);

    // Auditoria
    table.timestamps(true, true);

    // Exclusão lógica
    table.timestamp("deleted_at").nullable();

    // Índices
    table.index(["produto_id"], "idx_variacoes_produto");
    table.index(["tamanho"], "idx_variacoes_tamanho");
    table.index(["cor"], "idx_variacoes_cor");
    table.index(["ativo"], "idx_variacoes_ativo");
    table.index(["deleted_at"], "idx_variacoes_deleted_at");
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("sh_produto_variacoes");
}
