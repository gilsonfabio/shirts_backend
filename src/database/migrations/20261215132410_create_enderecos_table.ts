import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable("sh_enderecos", (table) => {
    table.uuid("id").primary();

    table
      .uuid("usuario_id")
      .notNullable()
      .references("id")
      .inTable("sh_usuarios")
      .onDelete("CASCADE");

    table.string("identificacao", 50).notNullable();
    table.string("destinatario", 150).notNullable();
    table.string("telefone", 20).notNullable();

    table.string("cep", 9).notNullable();
    table.string("estado", 2).notNullable();
    table.string("cidade", 100).notNullable();
    table.string("bairro", 100).notNullable();
    table.string("logradouro", 150).notNullable();
    table.string("numero", 20).notNullable();

    table.string("complemento", 100).nullable();
    table.string("referencia", 150).nullable();

    table.boolean("principal").notNullable().defaultTo(false);

    table.timestamp("created_at").notNullable().defaultTo(knex.fn.now());
    table.timestamp("updated_at").notNullable().defaultTo(knex.fn.now());
    table.timestamp("deleted_at").nullable();

    table.index(["usuario_id"], "sh_enderecos_usuario_idx");
    table.index(
      ["usuario_id", "principal"],
      "sh_enderecos_usuario_principal_idx"
    );
    table.index(["deleted_at"], "sh_enderecos_deleted_at_idx");
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("sh_enderecos");
}
