import { randomUUID } from "crypto";
import db from "../../config/database";
import { approvePayment, updatePaymentAttemptStatus } from "../payments/payments.service";

export async function registerPaymentEvent(input: { pagamentoId: string; gateway: string; eventoId: string; tipoEvento: string; payload: unknown; assinaturaValidada: boolean }) {
  if (!input.assinaturaValidada) throw new Error("Assinatura do evento de pagamento não validada.");
  let event = await db("sh_pagamento_eventos").where({ gateway: input.gateway, evento_id: input.eventoId }).first();
  let duplicated = Boolean(event);
  if (!event) {
    const id = randomUUID();
    try {
      await db("sh_pagamento_eventos").insert({ id, pagamento_id: input.pagamentoId, gateway: input.gateway, evento_id: input.eventoId, tipo_evento: input.tipoEvento, payload: JSON.stringify(input.payload), assinatura_validada: true, processado: false, created_at: new Date() });
      event = { id, processado: false };
    } catch (error: any) {
      if (error?.code !== "ER_DUP_ENTRY" && error?.errno !== 1062) throw error;
      event = await db("sh_pagamento_eventos").where({ gateway: input.gateway, evento_id: input.eventoId }).first();
      duplicated = true;
    }
  }
  if (event.processado) return { duplicado: duplicated, processado: true, evento_id: event.id };
  // Em caso de repetição, o evento original persistido é a fonte de verdade.
  const persistedEvent = await db("sh_pagamento_eventos").where({ id: event.id }).first();
  if (!persistedEvent || !persistedEvent.assinatura_validada) throw new Error("Evento de pagamento não validado.");
  try {
    if (["payment.approved", "PAYMENT_APPROVED", "approved"].includes(persistedEvent.tipo_evento)) {
      await approvePayment(persistedEvent.pagamento_id, { gateway: persistedEvent.gateway });
    } else if (["payment.failed", "payment.rejected", "PAYMENT_REJECTED", "rejected"].includes(persistedEvent.tipo_evento)) {
      await updatePaymentAttemptStatus(persistedEvent.pagamento_id, "RECUSADO", persistedEvent.gateway);
    } else if (["payment.cancelled", "PAYMENT_CANCELLED", "cancelled"].includes(persistedEvent.tipo_evento)) {
      await updatePaymentAttemptStatus(persistedEvent.pagamento_id, "CANCELADO", persistedEvent.gateway);
    }
    await db("sh_pagamento_eventos").where({ id: event.id }).update({ processado: true, processado_em: new Date(), erro: null });
    return { duplicado: duplicated, processado: true, evento_id: event.id };
  } catch (error) {
    await db("sh_pagamento_eventos").where({ id: event.id }).update({ erro: error instanceof Error ? error.message : "Falha ao processar evento." });
    throw error;
  }
}
