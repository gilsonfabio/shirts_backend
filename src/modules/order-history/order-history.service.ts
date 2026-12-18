import db from "../../config/database";
export async function listOrderHistory(pedidoId: string, usuarioId?: string, admin = false) {
  const orderQuery = db("sh_pedidos").where({ id: pedidoId });
  if (!admin) orderQuery.andWhere({ usuario_id: usuarioId });
  const order = await orderQuery.first();
  if (!order) throw new Error("Pedido não encontrado.");
  return db("sh_pedido_historicos").where({ pedido_id: pedidoId }).orderBy("created_at", "asc");
}
