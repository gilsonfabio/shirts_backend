
import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable("sh_processamento_fila", (table) => {
    table.string("worker_id", 100).nullable();
    table.timestamp("lease_expires_at").nullable();

    table.index(
      ["status", "lease_expires_at"],
      "idx_fila_status_lease"
    );
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable("sh_processamento_fila", (table) => {
    table.dropIndex(
      ["status", "lease_expires_at"],
      "idx_fila_status_lease"
    );

    table.dropColumn("worker_id");
    table.dropColumn("lease_expires_at");
  });
}
