import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { updateOrderDelivery } from "./shipping.service";
const schema = z.object({ modalidade: z.string().min(2).max(80).optional(), transportadora: z.string().max(100).nullable().optional(), servico: z.string().max(100).nullable().optional(), codigo_rastreamento: z.string().max(100).nullable().optional(), url_rastreamento: z.string().url().max(500).nullable().optional(), prazo_dias: z.number().int().min(0).max(365).nullable().optional(), postado_em: z.string().datetime().nullable().optional(), entregue_em: z.string().datetime().nullable().optional() }).strict();
export async function updateOrderDeliveryController(req: Request, res: Response, next: NextFunction) {
  try { const params = z.object({ pedidoId: z.string().uuid() }).safeParse(req.params); const body = schema.safeParse(req.body); if (!params.success || !body.success) { res.status(422).json({ success: false, message: "Dados de entrega inválidos." }); return; } const entrega = await updateOrderDelivery(params.data.pedidoId, body.data, req.usuario!.id); res.json({ success: true, data: { entrega } }); } catch (e) { next(e); }
}
