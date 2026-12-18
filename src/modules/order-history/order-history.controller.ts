import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { listOrderHistory } from "./order-history.service";
export async function listOrderHistoryController(req: Request, res: Response, next: NextFunction) {
  try { const params = z.object({ pedidoId: z.string().uuid() }).safeParse(req.params); if (!params.success) { res.status(422).json({ success: false, message: "ID do pedido inválido." }); return; } const historico = await listOrderHistory(params.data.pedidoId, req.usuario?.id); res.json({ success: true, data: { historico } }); } catch (e) { next(e); }
}
