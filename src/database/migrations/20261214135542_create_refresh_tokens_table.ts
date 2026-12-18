import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable("sh_refresh_tokens", (table) => {
    // Identificação
    table.uuid("id").primary();

    // Relacionamento com usuário
    table.uuid("usuario_id").notNullable();

    table
      .foreign("usuario_id")
      .references("id")
      .inTable("sh_usuarios")
      .onDelete("CASCADE");

    // Token armazenado como hash
    table.string("token_hash", 255).notNullable().unique();

    // Controle da sessão
    table.timestamp("expires_at").notNullable();
    table.timestamp("revoked_at").nullable();

    // Informações do dispositivo
    table.string("ip_address", 45).nullable();
    table.string("user_agent", 500).nullable();

    // Auditoria
    table.timestamps(true, true);

    // Índices
    table.index(["usuario_id"], "idx_sh_refresh_tokens_usuario");
    table.index(["expires_at"], "idx_sh_refresh_tokens_expires");
    table.index(["revoked_at"], "idx_sh_refresh_tokens_revoked");
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("sh_refresh_tokens");
}
