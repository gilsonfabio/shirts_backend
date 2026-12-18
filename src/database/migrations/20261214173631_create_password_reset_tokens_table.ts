import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable(
    "sh_password_reset_tokens",
    (table) => {
      table.uuid("id").primary();

      table
        .uuid("usuario_id")
        .notNullable()
        .references("id")
        .inTable("sh_usuarios")
        .onDelete("CASCADE");

      table.string("token_hash", 255).notNullable().unique();

      table.timestamp("expires_at").notNullable();

      table.timestamp("used_at").nullable();

      table.string("ip_address", 45).nullable();

      table.string("user_agent", 500).nullable();

      table.timestamps(true, true);

      table.index(
        ["usuario_id"],
        "idx_sh_password_reset_tokens_usuario"
      );

      table.index(
        ["expires_at"],
        "idx_sh_password_reset_tokens_expires"
      );

      table.index(
        ["used_at"],
        "idx_sh_password_reset_tokens_used"
      );
    }
  );
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("sh_password_reset_tokens");
}