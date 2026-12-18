import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable("sh_carrinhos", (table) => {
    // Identificação
    table.uuid("id").primary();

    // Relacionamento
    table
      .uuid("usuario_id")
      .notNullable()
      .references("id")
      .inTable("sh_usuarios")
      .onDelete("CASCADE");

    // Status
    table
      .enum("status", ["ABERTO", "FINALIZADO", "ABANDONADO"])
      .notNullable()
      .defaultTo("ABERTO");

    // Auditoria
    table.timestamps(true, true);

    // Índices
    table.index(["usuario_id"], "idx_carrinhos_usuario");
    table.index(["status"], "idx_carrinhos_status");
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("sh_carrinhos");
}
