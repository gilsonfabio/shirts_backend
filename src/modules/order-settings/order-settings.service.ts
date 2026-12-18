import { randomUUID } from "crypto";
import db from "../../config/database";
export async function listOrderSettings() {
  return db("sh_pedido_configuracoes").select("id", "chave", "valor", "descricao", "updated_at").orderBy("chave", "asc");
}
export async function upsertOrderSetting(chave: string, valor: unknown, descricao: string | null, usuarioId?: string) {
  return db.transaction(async (trx) => {
    const now = new Date();
    const existing = await trx("sh_pedido_configuracoes").where({ chave }).forUpdate().first();
    if (existing) {
      await trx("sh_pedido_configuracoes").where({ id: existing.id }).update({ valor: JSON.stringify(valor), descricao, atualizado_por: usuarioId ?? null, updated_at: now });
      return trx("sh_pedido_configuracoes").where({ id: existing.id }).first();
    }
    const id = randomUUID();
    await trx("sh_pedido_configuracoes").insert({ id, chave, valor: JSON.stringify(valor), descricao, atualizado_por: usuarioId ?? null, created_at: now, updated_at: now });
    return trx("sh_pedido_configuracoes").where({ id }).first();
  });
}
