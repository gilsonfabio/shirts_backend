import { randomUUID } from "crypto";
import db from "../../config/database";

export async function requestRefund(input: { pedidoId: string; pagamentoId: string; valor: number; motivo: string; usuarioId?: string }) {
  return db.transaction(async (trx) => {
    const order = await trx("sh_pedidos").where({ id: input.pedidoId }).forUpdate().first();
    if (!order) throw new Error("Pedido não encontrado.");
    const payment = await trx("sh_pagamentos").where({ id: input.pagamentoId, pedido_id: input.pedidoId }).forUpdate().first();
    if (!payment || payment.status !== "APROVADO") throw new Error("Pagamento aprovado não encontrado para este pedido.");
    const previousRefunds = await trx("sh_reembolsos").where({ pagamento_id: input.pagamentoId }).whereIn("status", ["SOLICITADO", "PROCESSANDO", "REEMBOLSADO", "PARCIAL"]).select("status", "valor_solicitado", "valor_reembolsado");
    const requestedAmount = Number(input.valor.toFixed(2));
    const already = previousRefunds.reduce((sum, refund) => {
      const amount = ["SOLICITADO", "PROCESSANDO"].includes(refund.status)
        ? Number(refund.valor_solicitado)
        : Number(refund.valor_reembolsado);
      return sum + amount;
    }, 0);
    const paid = Number(payment.valor);
    if (!Number.isFinite(requestedAmount) || requestedAmount <= 0 || Number((already + requestedAmount).toFixed(2)) > paid) throw new Error("O valor do reembolso excede o saldo disponível do pagamento.");
    const id = randomUUID();
    const now = new Date();
    await trx("sh_reembolsos").insert({ id, pedido_id: input.pedidoId, pagamento_id: input.pagamentoId, valor_solicitado: requestedAmount, valor_reembolsado: 0, status: "SOLICITADO", motivo: input.motivo, solicitado_por: input.usuarioId ?? null, solicitado_em: now, created_at: now, updated_at: now });
    await trx("sh_pedido_historicos").insert({ id: randomUUID(), pedido_id: input.pedidoId, usuario_id: input.usuarioId ?? null, acao: "REEMBOLSO_SOLICITADO", descricao: `Solicitado reembolso de R$ ${requestedAmount.toFixed(2)}.`, dados_adicionais: JSON.stringify({ reembolso_id: id, pagamento_id: input.pagamentoId }), created_at: now });
    return { id, pedido_id: input.pedidoId, pagamento_id: input.pagamentoId, valor_solicitado: requestedAmount, status: "SOLICITADO" };
  });
}

export async function processRefund(id: string, valorReembolsado: number, processadoPor?: string, transacaoId?: string) {
  return db.transaction(async (trx) => {
    const reference = await trx("sh_reembolsos").where({ id }).first();
    if (!reference) throw new Error("Reembolso não encontrado.");
    // Ordem de bloqueio consistente com a solicitação: pedido -> pagamento -> reembolso.
    const order = await trx("sh_pedidos").where({ id: reference.pedido_id }).forUpdate().first();
    const payment = await trx("sh_pagamentos").where({ id: reference.pagamento_id }).forUpdate().first();
    const refund = await trx("sh_reembolsos").where({ id }).forUpdate().first();
    if (!order || !payment || !refund) throw new Error("Reembolso não encontrado.");
    if (!["SOLICITADO", "PROCESSANDO"].includes(refund.status)) throw new Error("Este reembolso não pode mais ser processado.");
    const refundedAmount = Number(valorReembolsado.toFixed(2));
    if (!Number.isFinite(refundedAmount) || refundedAmount < 0 || refundedAmount > Number(refund.valor_solicitado)) throw new Error("Valor reembolsado inválido.");
    const now = new Date();
    const status = refundedAmount === 0 ? "FALHOU" : refundedAmount < Number(refund.valor_solicitado) ? "PARCIAL" : "REEMBOLSADO";
    await trx("sh_reembolsos").where({ id }).update({ valor_reembolsado: refundedAmount, status, processado_por: processadoPor ?? null, processado_em: now, transacao_reembolso_id: transacaoId ?? null, updated_at: now });
    if (refundedAmount > 0) {
      const otherRefunds = await trx("sh_reembolsos").where({ pagamento_id: refund.pagamento_id }).whereNot({ id }).whereIn("status", ["REEMBOLSADO", "PARCIAL"]).sum({ total: "valor_reembolsado" }).first();
      const totalRefunded = Number(otherRefunds?.total ?? 0) + refundedAmount;
      if (totalRefunded >= Number(payment.valor)) {
        await trx("sh_pagamentos").where({ id: refund.pagamento_id }).update({ status: "REEMBOLSADO", updated_at: now });
        await trx("sh_pedidos").where({ id: refund.pedido_id }).update({ status_pagamento: "REEMBOLSADO", updated_at: now });
      }
    }
    await trx("sh_pedido_historicos").insert({ id: randomUUID(), pedido_id: refund.pedido_id, usuario_id: processadoPor ?? null, acao: "REEMBOLSO_PROCESSADO", descricao: `Reembolso ${status.toLowerCase()} no valor de R$ ${refundedAmount.toFixed(2)}.`, dados_adicionais: JSON.stringify({ reembolso_id: id, valor_solicitado: Number(refund.valor_solicitado), valor_reembolsado: refundedAmount }), created_at: now });
    return { id, status, valor_reembolsado: refundedAmount };
  });
}
