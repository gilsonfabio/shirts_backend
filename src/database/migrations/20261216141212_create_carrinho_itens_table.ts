import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable("sh_carrinho_itens", (table) => {
    // Identificação
    table.uuid("id").primary();

    // Relacionamento com carrinho
    table
      .uuid("carrinho_id")
      .notNullable()
      .references("id")
      .inTable("sh_carrinhos")
      .onDelete("CASCADE");

    // Relacionamento com variação
    table
      .uuid("variacao_id")
      .notNullable()
      .references("id")
      .inTable("sh_produto_variacoes")
      .onDelete("RESTRICT");

    // Quantidade
    table.integer("quantidade").unsigned().notNullable().defaultTo(1);

    // Fotografia do preço no momento da inclusão
    table.decimal("preco_unitario", 12, 2).notNullable();

    // Auditoria
    table.timestamps(true, true);

    // Índices
    table.index(["carrinho_id"], "idx_carrinho_itens_carrinho");
    table.index(["variacao_id"], "idx_carrinho_itens_variacao");

    // Evita adicionar a mesma variação duas vezes no mesmo carrinho
    table.unique(
      ["carrinho_id", "variacao_id"],
      "uk_carrinho_variacao"
    );
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("sh_carrinho_itens");
}
