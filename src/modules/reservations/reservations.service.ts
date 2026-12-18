import { randomUUID } from "crypto";

import db from "../../config/database";

export async function expireOrderReservation(pedidoId: string) {
  return db.transaction(async (trx) => {
    const now = new Date();

    // Bloqueia o pedido para impedir concorrência
    // com a confirmação de pagamento.
    const order = await trx("sh_pedidos")
      .where({ id: pedidoId })
      .forUpdate()
      .first();

    if (!order) {
      return {
        pedido_id: pedidoId,
        expirado: false,
        motivo: "PEDIDO_NAO_ENCONTRADO",
      };
    }

    // Pagamento já confirmado: não liberar estoque.
    if (
      order.status_pagamento === "APROVADO" ||
      ["EM_PREPARACAO", "ENVIADO", "ENTREGUE"].includes(order.status)
    ) {
      return {
        pedido_id: pedidoId,
        expirado: false,
        motivo: "PAGAMENTO_CONFIRMADO",
      };
    }

    if (order.status === "CANCELADO") {
      return {
        pedido_id: pedidoId,
        expirado: false,
        motivo: "JA_CANCELADO",
      };
    }

    // Somente pedidos aguardando pagamento podem expirar.
    if (order.status !== "AGUARDANDO_PAGAMENTO") {
      return {
        pedido_id: pedidoId,
        expirado: false,
        motivo: "STATUS_NAO_EXPIRAVEL",
      };
    }

    if (order.status_pagamento !== "PENDENTE") {
      throw new Error(
        `Status de pagamento inconsistente para o pedido ${pedidoId}.`
      );
    }

    // O pedido precisa possuir um prazo válido.
    if (!order.aguardando_pagamento_ate) {
      throw new Error(
        `Pedido ${pedidoId} sem prazo de pagamento definido.`
      );
    }

    const deadline = new Date(order.aguardando_pagamento_ate);

    if (!Number.isFinite(deadline.getTime())) {
      throw new Error(
        `Prazo de pagamento inválido para o pedido ${pedidoId}.`
      );
    }

    // Ainda existe prazo para pagamento.
    if (deadline.getTime() > now.getTime()) {
      return {
        pedido_id: pedidoId,
        expirado: false,
        motivo: "AINDA_NO_PRAZO",
        executar_em: deadline,
      };
    }

    // Busca e bloqueia as reservas ativas.
    const reservations = await trx("sh_pedido_reservas")
      .where({
        pedido_id: pedidoId,
        status: "ATIVA",
      })
      .forUpdate();

    // Pedido aguardando pagamento deve possuir reservas.
    if (reservations.length === 0) {
      throw new Error(
        `Nenhuma reserva ativa encontrada para o pedido ${pedidoId}.`
      );
    }

    let reservationsReleased = 0;

    for (const reservation of reservations) {
      const variation = await trx("sh_produto_variacoes")
        .where({ id: reservation.variacao_id })
        .forUpdate()
        .first();

      // Não podemos expirar uma reserva sem encontrar
      // sua respectiva variação.
      if (!variation) {
        throw new Error(
          `Variação ${reservation.variacao_id} não encontrada ao expirar o pedido ${pedidoId}.`
        );
      }

      const currentReserved = Number(
        variation.quantidade_reservada
      );

      const quantity = Number(reservation.quantidade);

      if (
        !Number.isFinite(currentReserved) ||
        !Number.isFinite(quantity) ||
        quantity <= 0 ||
        currentReserved < quantity
      ) {
        throw new Error(
          `Estoque reservado inconsistente ao expirar o pedido ${pedidoId}.`
        );
      }

      // Libera a quantidade reservada.
      await trx("sh_produto_variacoes")
        .where({ id: variation.id })
        .update({
          quantidade_reservada: trx.raw(
            "quantidade_reservada - ?",
            [quantity]
          ),
          updated_at: now,
        });

      // Marca a reserva como expirada.
      await trx("sh_pedido_reservas")
        .where({
          id: reservation.id,
          status: "ATIVA",
        })
        .update({
          status: "EXPIRADA",
          liberada_em: now,
          updated_at: now,
        });

      reservationsReleased++;
    }

    // Cancela tentativas de pagamento ainda pendentes.
    await trx("sh_pagamentos")
      .where({
        pedido_id: pedidoId,
        status: "PENDENTE",
      })
      .update({
        status: "CANCELADO",
        updated_at: now,
      });

    // Cancela o pedido.
    await trx("sh_pedidos")
      .where({ id: pedidoId })
      .update({
        status: "CANCELADO",
        status_pagamento: "CANCELADO",
        cancelado_em: now,
        updated_at: now,
      });

    // Registra o histórico da operação.
    await trx("sh_pedido_historicos").insert({
      id: randomUUID(),
      pedido_id: pedidoId,
      acao: "RESERVA_EXPIRADA",
      status_anterior: order.status,
      status_novo: "CANCELADO",
      descricao:
        "Prazo de pagamento expirado; estoque liberado.",
      created_at: now,
    });

    return {
      pedido_id: pedidoId,
      expirado: true,
      reservas_liberadas: reservationsReleased,
    };
  });
}
