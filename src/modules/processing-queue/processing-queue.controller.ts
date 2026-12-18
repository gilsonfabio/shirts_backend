import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { processDueQueue, requeueFailedJob } from "./processing-queue.service";
export async function processQueueController(_req: Request, res: Response, next: NextFunction) {
  try { const result = await processDueQueue(50); res.json({ success: true, data: { processados: result.length, resultados: result } }); } catch (e) { next(e); }
}
export async function requeueFailedJobController(req: Request, res: Response, next: NextFunction) {
  try { const params = z.object({ id: z.string().uuid() }).safeParse(req.params); if (!params.success) { res.status(422).json({ success: false, message: "ID da tarefa inválido." }); return; } const tarefa = await requeueFailedJob(params.data.id); res.json({ success: true, data: { tarefa } }); } catch (e) { next(e); }
}
