
import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable("sh_email_verification_tokens", (table) => {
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

    table.timestamp("created_at").notNullable().defaultTo(knex.fn.now());
    table.timestamp("updated_at").notNullable().defaultTo(knex.fn.now());

    table.index(["usuario_id"], "sh_email_verification_usuario_idx");
    table.index(["expires_at"], "sh_email_verification_expires_idx");
    table.index(["used_at"], "sh_email_verification_used_idx");
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("sh_email_verification_tokens");
}
