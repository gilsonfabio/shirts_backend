
import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable("sh_usuarios", (table) => {
    // Identificação
    table.uuid("id").primary();

    // Dados pessoais
    table.string("nome", 150).notNullable();
    table.string("email", 191).notNullable().unique();
    table.string("telefone", 20).nullable();

    // Autenticação
    table.string("senha", 255).notNullable();

    // Controle de acesso
    table.string("tipo", 30).notNullable().defaultTo("CLIENTE");
    table.string("status", 20).notNullable().defaultTo("ATIVO");

    // Verificação e acesso
    table.timestamp("email_verificado_em").nullable();
    table.timestamp("ultimo_acesso_em").nullable();

    // Auditoria
    table.timestamps(true, true);

    // Exclusão lógica
    table.timestamp("deleted_at").nullable();

    // Índices
    table.index(["tipo"], "idx_usuarios_tipo");
    table.index(["status"], "idx_usuarios_status");
    table.index(["deleted_at"], "idx_usuarios_deleted_at");
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("sh_usuarios");
}
