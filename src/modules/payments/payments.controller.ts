import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { approveManualPayment, createPaymentAttempt } from "./payments.service";
const schema = z.object({
  metodo_pagamento: z.enum(["PIX", "CREDITO", "DEBITO", "BOLETO", "MANUAL"]),
  quantidade_parcelas: z.number().int().min(1).max(12).default(1),
}).strict();
export async function createPaymentAttemptController(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.usuario) { res.status(401).json({ success: false, message: "Não autenticado." }); return; }
    const params = z.object({ pedidoId: z.string().uuid() }).safeParse(req.params);
    const body = schema.safeParse(req.body);
    if (!params.success || !body.success) { res.status(422).json({ success: false, message: "Dados da tentativa de pagamento inválidos." }); return; }
    const pagamento = await createPaymentAttempt(req.usuario.id, params.data.pedidoId, body.data.metodo_pagamento, body.data.quantidade_parcelas);
    res.status(201).json({ success: true, data: { pagamento } });
  } catch (error) { next(error); }
}

export async function approvePaymentController(req: Request, res: Response, next: NextFunction) {
  try {
    const params = z.object({ pagamentoId: z.string().uuid() }).safeParse(req.params);
    if (!params.success) { res.status(422).json({ success: false, message: "ID do pagamento inválido." }); return; }
    const result = await approveManualPayment(params.data.pagamentoId, req.usuario!.id);
    res.json({ success: true, data: { pagamento: result } });
  } catch (error) { next(error); }
}
