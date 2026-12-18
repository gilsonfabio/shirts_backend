import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { listOrderSettings, upsertOrderSetting } from "./order-settings.service";
const schema = z.object({ valor: z.unknown().refine((value) => value !== undefined, "Informe o valor da configuração."), descricao: z.string().max(255).nullable().optional() }).strict();
export async function listOrderSettingsController(_req: Request, res: Response, next: NextFunction) { try { const configuracoes = await listOrderSettings(); res.json({ success: true, data: { configuracoes } }); } catch (e) { next(e); } }
export async function upsertOrderSettingController(req: Request, res: Response, next: NextFunction) {
  try { const params = z.object({ chave: z.string().trim().min(2).max(100).regex(/^[a-z0-9_]+$/) }).safeParse(req.params); const body = schema.safeParse(req.body); if (!params.success || !body.success) { res.status(422).json({ success: false, message: "Configuração inválida." }); return; } const configuracao = await upsertOrderSetting(params.data.chave, body.data.valor, body.data.descricao ?? null, req.usuario?.id); res.json({ success: true, data: { configuracao } }); } catch (e) { next(e); }
}
