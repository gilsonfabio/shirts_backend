import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { getOrderByIdForAdmin, listOrders, updateOrderStatus } from "./orders.service";
import { listOrdersSchema, orderIdParamsSchema } from "./orders.validator";
const statusSchema = z.object({ status: z.enum(["EM_PREPARACAO", "ENVIADO", "ENTREGUE", "CANCELADO"]) }).strict();
export async function adminListOrdersController(req: Request, res: Response, next: NextFunction) {
  try { const parsed = listOrdersSchema.safeParse(req.query); if (!parsed.success) { res.status(422).json({ success: false, message: "Filtros inválidos." }); return; } const data = await listOrders(req.usuario!.id, parsed.data, true); res.json({ success: true, data }); } catch (e) { next(e); }
}
export async function adminGetOrderController(req: Request, res: Response, next: NextFunction) {
  try { const parsed = orderIdParamsSchema.safeParse(req.params); if (!parsed.success) { res.status(422).json({ success: false, message: "ID inválido." }); return; } const pedido = await getOrderByIdForAdmin(parsed.data.id); res.json({ success: true, data: { pedido } }); } catch (e) { next(e); }
}
export async function adminUpdateOrderStatusController(req: Request, res: Response, next: NextFunction) {
  try { const params = orderIdParamsSchema.safeParse(req.params); const body = statusSchema.safeParse(req.body); if (!params.success || !body.success) { res.status(422).json({ success: false, message: "Dados inválidos." }); return; } const pedido = await updateOrderStatus(params.data.id, body.data.status, req.usuario!.id, req.ip); res.json({ success: true, data: { pedido } }); } catch (e) { next(e); }
}
