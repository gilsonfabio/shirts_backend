import { randomUUID } from "crypto";
import db from "../../config/database";

export async function updateOrderDelivery(
  pedidoId: string,
  input: {
    modalidade?: string; transportadora?: string | null; servico?: string | null;
    codigo_rastreamento?: string | null; url_rastreamento?: string | null;
    prazo_dias?: number | null; postado_em?: string | null; entregue_em?: string | null;
  },
  usuarioId: string,
) {
  return db.transaction(async (trx) => {
    const order = await trx("sh_pedidos").where({ id: pedidoId }).forUpdate().first();
    if (!order) throw new Error("Pedido não encontrado.");
    const delivery = await trx("sh_pedido_entregas").where({ pedido_id: pedidoId }).first();
    if (!delivery) throw new Error("Dados de entrega não encontrados.");
    if (["AGUARDANDO_PAGAMENTO", "CANCELADO"].includes(order.status)) throw new Error("Não é possível atualizar a entrega de um pedido não pago ou cancelado.");

    let newStatus = order.status;
    if (input.entregue_em) newStatus = "ENTREGUE";
    else if (input.postado_em) newStatus = "ENVIADO";
    if (newStatus !== order.status) {
      const allowed = order.status === "EM_PREPARACAO" && newStatus === "ENVIADO" || order.status === "ENVIADO" && newStatus === "ENTREGUE";
      if (!allowed) throw new Error(`Transição de status não permitida: ${order.status} para ${newStatus}.`);
    }

    const now = new Date();
    const definedInput = Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined));
    const update: Record<string, any> = { ...definedInput, updated_at: now };
    if (input.postado_em !== undefined) update.postado_em = input.postado_em ? new Date(input.postado_em) : null;
    if (input.entregue_em !== undefined) update.entregue_em = input.entregue_em ? new Date(input.entregue_em) : null;
    await trx("sh_pedido_entregas").where({ pedido_id: pedidoId }).update(update);
    if (newStatus !== order.status) {
      await trx("sh_pedidos").where({ id: pedidoId }).update({ status: newStatus, updated_at: now });
      await trx("sh_pedido_historicos").insert({ id: randomUUID(), pedido_id: pedidoId, usuario_id: usuarioId, acao: "STATUS_ENTREGA_ATUALIZADO", status_anterior: order.status, status_novo: newStatus, descricao: `Status da entrega atualizado para ${newStatus}.`, created_at: now });
    }
    return trx("sh_pedido_entregas").where({ pedido_id: pedidoId }).first();
  });
}
