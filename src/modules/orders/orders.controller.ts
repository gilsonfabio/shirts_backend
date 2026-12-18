import type { Request, Response, NextFunction } from "express";
import { checkoutSchema, listOrdersSchema, orderIdParamsSchema } from "./orders.validator";
import { cancelOwnOrder, checkout, getOrderById, listOrders } from "./orders.service";

export async function checkoutController(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.usuario) { res.status(401).json({ success: false, message: "Não autenticado." }); return; }
    const parsed = checkoutSchema.safeParse(req.body);
    if (!parsed.success) { res.status(422).json({ success: false, message: "Dados do checkout inválidos.", errors: parsed.error.flatten().fieldErrors }); return; }
    const key = req.header("Idempotency-Key") ?? "";
    const pedido = await checkout(req.usuario.id, parsed.data, key, req.ip);
    res.status(201).json({ success: true, data: { pedido } });
  } catch (error) { next(error); }
}

export async function listOrdersController(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.usuario) { res.status(401).json({ success: false, message: "Não autenticado." }); return; }
    const parsed = listOrdersSchema.safeParse(req.query);
    if (!parsed.success) { res.status(422).json({ success: false, message: "Filtros inválidos.", errors: parsed.error.flatten().fieldErrors }); return; }
    const data = await listOrders(req.usuario.id, parsed.data);
    res.status(200).json({ success: true, data });
  } catch (error) { next(error); }
}

export async function getOrderController(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.usuario) { res.status(401).json({ success: false, message: "Não autenticado." }); return; }
    const parsed = orderIdParamsSchema.safeParse(req.params);
    if (!parsed.success) { res.status(422).json({ success: false, message: "ID do pedido inválido." }); return; }
    const pedido = await getOrderById(req.usuario.id, parsed.data.id);
    res.status(200).json({ success: true, data: { pedido } });
  } catch (error) { next(error); }
}

export async function cancelOwnOrderController(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.usuario) { res.status(401).json({ success: false, message: "Não autenticado." }); return; }
    const parsed = orderIdParamsSchema.safeParse(req.params);
    if (!parsed.success) { res.status(422).json({ success: false, message: "ID do pedido inválido." }); return; }
    const pedido = await cancelOwnOrder(req.usuario.id, parsed.data.id, req.ip);
    res.json({ success: true, data: { pedido } });
  } catch (error) { next(error); }
}
