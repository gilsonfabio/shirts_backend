
import { randomUUID } from "crypto";

import db from "../../config/database";

const O = "sh_pedidos";
const P = "sh_pagamentos";
const R = "sh_pedido_reservas";
const V = "sh_produto_variacoes";
const H = "sh_pedido_historicos";

type PaymentMethod =
  | "PIX"
  | "CREDITO"
  | "DEBITO"
  | "BOLETO"
  | "MANUAL";

type ApprovalOptions = {
  usuarioId?: string;
  codigoAutorizacao?: string;
  transacaoId?: string;
  gateway?: string;
};

/**
 * Aprova um pagamento e consome as reservas de estoque.
 *
 * A operação inteira acontece em uma única transação.
 */
export async function approvePayment(
  pagamentoId: string,
  options: ApprovalOptions = {}
) {
  return db.transaction(async (trx) => {
    const paymentRef = await trx(P)
      .where({ id: pagamentoId })
      .first();

    if (!paymentRef) {
      throw new Error("Pagamento não encontrado.");
    }

    // O pedido é bloqueado primeiro para serializar
    // aprovação, cancelamento e expiração.
    const order = await trx(O)
      .where({ id: paymentRef.pedido_id })
      .forUpdate()
      .first();

    if (!order) {
      throw new Error("Pedido não encontrado.");
    }

    const payment = await trx(P)
      .where({ id: pagamentoId })
      .forUpdate()
      .first();

    if (!payment) {
      throw new Error("Pagamento não encontrado.");
    }

    if (payment.status === "APROVADO") {
      return {
        pedido_id: order.id,
        status: "APROVADO",
        repetido: true,
      };
    }

    if (payment.status !== "PENDENTE") {
      throw new Error(
        "A tentativa de pagamento não está pendente."
      );
    }

    if (order.status_pagamento === "APROVADO") {
      throw new Error(
        "Este pedido já possui um pagamento aprovado."
      );
    }

    // Somente pedidos aguardando pagamento podem ser aprovados.
    if (order.status !== "AGUARDANDO_PAGAMENTO") {
      throw new Error(
        "Somente pedidos aguardando pagamento podem ser aprovados."
      );
    }

    const now = new Date();

    if (
      order.aguardando_pagamento_ate &&
      new Date(order.aguardando_pagamento_ate).getTime() <=
        now.getTime()
    ) {
      throw new Error(
        "O prazo para pagamento deste pedido expirou."
      );
    }

    const reservations = await trx(R)
      .where({
        pedido_id: order.id,
        status: "ATIVA",
      })
      .forUpdate();

    if (!reservations.length) {
      throw new Error(
        "Não existem reservas ativas para este pedido."
      );
    }

    // Consome todas as reservas dentro da mesma transação.
    for (const reservation of reservations) {
      const variation = await trx(V)
        .where({ id: reservation.variacao_id })
        .forUpdate()
        .first();

      if (!variation) {
        throw new Error(
          "Variação não encontrada ao concluir o pagamento."
        );
      }

      const reservedQuantity = Number(
        variation.quantidade_reservada
      );

      const stockQuantity = Number(
        variation.quantidade_estoque
      );

      const reservationQuantity = Number(
        reservation.quantidade
      );

      if (
        !Number.isFinite(reservationQuantity) ||
        reservationQuantity <= 0 ||
        reservedQuantity < reservationQuantity ||
        stockQuantity < reservationQuantity
      ) {
        throw new Error(
          "Estoque reservado inconsistente para concluir o pagamento."
        );
      }

      await trx(V)
        .where({ id: variation.id })
        .update({
          quantidade_reservada: trx.raw(
            "quantidade_reservada - ?",
            [reservationQuantity]
          ),
          quantidade_estoque: trx.raw(
            "quantidade_estoque - ?",
            [reservationQuantity]
          ),
          updated_at: now,
        });

      await trx(R)
        .where({ id: reservation.id })
        .update({
          status: "CONSUMIDA",
          consumida_em: now,
          updated_at: now,
        });
    }

    // Aprova o pagamento.
    await trx(P)
      .where({ id: pagamentoId })
      .update({
        status: "APROVADO",
        aprovado_em: now,
        codigo_autorizacao:
          options.codigoAutorizacao ?? null,
        transacao_id: options.transacaoId ?? null,
        gateway: options.gateway ?? payment.gateway,
        updated_at: now,
      });

    // Cancela outras tentativas que ainda estejam pendentes.
    await trx(P)
      .where({ pedido_id: order.id })
      .whereNot({ id: pagamentoId })
      .where({ status: "PENDENTE" })
      .update({
        status: "CANCELADO",
        updated_at: now,
      });

    // Atualiza o pedido.
    await trx(O)
      .where({ id: order.id })
      .update({
        status_pagamento: "APROVADO",
        status: "EM_PREPARACAO",
        pago_em: now,
        aguardando_pagamento_ate: null,
        updated_at: now,
      });

    // Registra o histórico.
    await trx(H).insert({
      id: randomUUID(),
      pedido_id: order.id,
      usuario_id: options.usuarioId ?? null,
      acao: "PAGAMENTO_APROVADO",
      status_anterior: order.status,
      status_novo: "EM_PREPARACAO",
      descricao:
        "Pagamento aprovado e estoque consumido.",
      dados_adicionais: JSON.stringify({
        pagamento_id: pagamentoId,
        gateway: options.gateway ?? payment.gateway,
      }),
      created_at: now,
    });

    return {
      pedido_id: order.id,
      status: "APROVADO",
      repetido: false,
    };
  });
}

/**
 * Cria uma nova tentativa de pagamento para um pedido.
 */
export async function createPaymentAttempt(
  usuarioId: string,
  pedidoId: string,
  metodo: PaymentMethod,
  quantidadeParcelas = 1
) {
  return db.transaction(async (trx) => {
    const order = await trx(O)
      .where({
        id: pedidoId,
        usuario_id: usuarioId,
      })
      .forUpdate()
      .first();

    if (!order) {
      throw new Error("Pedido não encontrado.");
    }

    if (
      order.status !== "AGUARDANDO_PAGAMENTO" ||
      order.status_pagamento !== "PENDENTE"
    ) {
      throw new Error(
        "Este pedido não aceita uma nova tentativa de pagamento."
      );
    }

    if (
      order.aguardando_pagamento_ate &&
      new Date(order.aguardando_pagamento_ate).getTime() <=
        Date.now()
    ) {
      throw new Error(
        "O prazo para pagamento deste pedido expirou."
      );
    }

    if (
      !Number.isSafeInteger(quantidadeParcelas) ||
      quantidadeParcelas < 1
    ) {
      throw new Error(
        "Quantidade de parcelas inválida."
      );
    }

    if (
      metodo !== "CREDITO" &&
      quantidadeParcelas !== 1
    ) {
      throw new Error(
        "Parcelamento está disponível somente para cartão de crédito."
      );
    }

    const setting = await trx("sh_pedido_configuracoes")
      .where({ chave: "parcelamento_maximo" })
      .first();

    const configuredMaxValue = setting
      ? Number(
          typeof setting.valor === "string"
            ? JSON.parse(setting.valor)
            : setting.valor
        )
      : 12;

    const configuredMax =
      Number.isSafeInteger(configuredMaxValue) &&
      configuredMaxValue > 0
        ? Math.min(configuredMaxValue, 12)
        : 12;

    if (
      metodo === "CREDITO" &&
      quantidadeParcelas > configuredMax
    ) {
      throw new Error(
        `O número máximo de parcelas permitido é ${configuredMax}.`
      );
    }

    const pending = await trx(P)
      .where({
        pedido_id: pedidoId,
        status: "PENDENTE",
      })
      .first();

    if (pending) {
      throw new Error(
        "Já existe uma tentativa de pagamento pendente para este pedido."
      );
    }

    const count = await trx(P)
      .where({ pedido_id: pedidoId })
      .count({ total: "id" })
      .first();

    const attempt = Number(count?.total ?? 0) + 1;

    const now = new Date();
    const id = randomUUID();

    const orderTotal = Number(order.valor_total);

    if (
      !Number.isFinite(orderTotal) ||
      orderTotal <= 0
    ) {
      throw new Error(
        "Valor total do pedido inválido."
      );
    }

    await trx(P).insert({
      id,
      pedido_id: pedidoId,
      metodo_pagamento: metodo,
      status: "PENDENTE",
      valor: orderTotal,
      quantidade_parcelas: quantidadeParcelas,
      valor_parcela: Number(
        (orderTotal / quantidadeParcelas).toFixed(2)
      ),
      valor_juros: 0,
      tentativa_numero: attempt,
      tentado_em: now,
      expira_em: order.aguardando_pagamento_ate,
      created_at: now,
      updated_at: now,
    });

    return {
      id,
      pedido_id: pedidoId,
      metodo_pagamento: metodo,
      status: "PENDENTE",
      valor: orderTotal,
      quantidade_parcelas: quantidadeParcelas,
      tentativa_numero: attempt,
    };
  });
}

/**
 * Aprova manualmente um pagamento.
 */
export async function approveManualPayment(
  pagamentoId: string,
  usuarioId: string
) {
  const payment = await db(P)
    .where({ id: pagamentoId })
    .first();

  if (!payment) {
    throw new Error("Pagamento não encontrado.");
  }

  if (payment.metodo_pagamento !== "MANUAL") {
    throw new Error(
      "A aprovação manual está disponível somente para pagamentos do tipo MANUAL."
    );
  }

  return approvePayment(pagamentoId, {
    usuarioId,
    gateway: "MANUAL_ADMIN",
  });
}

/**
 * Atualiza uma tentativa de pagamento para RECUSADO ou CANCELADO.
 */
export async function updatePaymentAttemptStatus(
  pagamentoId: string,
  status: "RECUSADO" | "CANCELADO",
  gateway?: string
) {
  return db.transaction(async (trx) => {
    const reference = await trx(P)
      .where({ id: pagamentoId })
      .first();

    if (!reference) {
      throw new Error("Pagamento não encontrado.");
    }

    const order = await trx(O)
      .where({ id: reference.pedido_id })
      .forUpdate()
      .first();

    if (!order) {
      throw new Error("Pedido não encontrado.");
    }

    const payment = await trx(P)
      .where({ id: pagamentoId })
      .forUpdate()
      .first();

    if (!payment) {
      throw new Error("Pagamento não encontrado.");
    }

    if (payment.status === "APROVADO") {
      throw new Error(
        "Não é possível alterar um pagamento já aprovado."
      );
    }

    if (payment.status !== "PENDENTE") {
      return {
        pagamento_id: pagamentoId,
        status: payment.status,
        repetido: true,
      };
    }

    await trx(P)
      .where({ id: pagamentoId })
      .update({
        status,
        gateway: gateway ?? payment.gateway,
        updated_at: new Date(),
      });

    return {
      pagamento_id: pagamentoId,
      status,
      repetido: false,
    };
  });
}
