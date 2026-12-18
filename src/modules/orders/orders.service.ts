
import { createHash, randomUUID } from "crypto";

import type { Knex } from "knex";

import db from "../../config/database";

import type {
  CheckoutInput,
  ListOrdersInput,
} from "./orders.validator";

const T = {
  users: "sh_usuarios",
  carts: "sh_carrinhos",
  cartItems: "sh_carrinho_itens",
  products: "sh_produtos",
  variations: "sh_produto_variacoes",
  addresses: "sh_enderecos",
  orders: "sh_pedidos",
  items: "sh_pedido_itens",
  payments: "sh_pagamentos",
  reservations: "sh_pedido_reservas",
  history: "sh_pedido_historicos",
  sequences: "sh_pedido_sequencias",
  deliveries: "sh_pedido_entregas",
  settings: "sh_pedido_configuracoes",
  queue: "sh_processamento_fila",
  idempotency: "sh_checkout_idempotencias",
  freightOptions: "sh_opcoes_frete",
};

type SnapshotAddress = {
  id: string;
  destinatario: string;
  telefone: string;
  cep: string;
  estado: string;
  cidade: string;
  bairro: string;
  logradouro: string;
  numero: string;
  complemento: string | null;
  referencia: string | null;
};

function asNumber(
  value: string | number | null | undefined
): number {
  return Number(value ?? 0);
}

/**
 * Interpreta valores armazenados nas configurações.
 * Aceita JSON e texto simples.
 */
function parseSettingValue(value: unknown): unknown {
  if (typeof value !== "string") {
    return value;
  }

  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

/**
 * Recupera uma configuração numérica.
 */
async function getSettingNumber(
  trx: Knex.Transaction,
  key: string,
  fallback: number
): Promise<number> {
  const row = await trx(T.settings)
    .where({ chave: key })
    .first();

  if (!row) {
    return fallback;
  }

  const parsed = Number(parseSettingValue(row.valor));

  return Number.isSafeInteger(parsed) && parsed > 0
    ? parsed
    : fallback;
}

/**
 * Recupera uma configuração textual.
 */
async function getSettingText(
  trx: Knex.Transaction,
  key: string,
  fallback: string
): Promise<string> {
  const row = await trx(T.settings)
    .where({ chave: key })
    .first();

  if (!row) {
    return fallback;
  }

  const value = parseSettingValue(row.valor);

  return typeof value === "string" && value.trim()
    ? value.trim()
    : fallback;
}

/**
 * Gera o número sequencial do pedido.
 */
async function generateOrderNumber(
  trx: Knex.Transaction
): Promise<string> {
  const year = new Date().getFullYear();

  await trx(T.sequences)
    .insert({
      id: randomUUID(),
      ano: year,
      ultimo_numero: 0,
    })
    .onConflict("ano")
    .ignore();

  const sequence = await trx(T.sequences)
    .where({ ano: year })
    .forUpdate()
    .first();

  if (!sequence) {
    throw new Error(
      "Não foi possível gerar a sequência do pedido."
    );
  }

  const next = Number(sequence.ultimo_numero) + 1;

  if (!Number.isSafeInteger(next) || next <= 0) {
    throw new Error(
      "Sequência de pedidos inválida."
    );
  }

  await trx(T.sequences)
    .where({ id: sequence.id })
    .update({
      ultimo_numero: next,
      updated_at: new Date(),
    });

  const prefix = await getSettingText(
    trx,
    "pedido_prefixo",
    "SH"
  );

  return `${prefix}-${year}-${String(next).padStart(6, "0")}`;
}

/**
 * Registra o histórico do pedido.
 */
async function addHistory(
  trx: Knex.Transaction,
  pedidoId: string,
  acao: string,
  descricao: string,
  options: {
    usuarioId?: string;
    anterior?: string | null;
    novo?: string | null;
    ip?: string | null;
    dados?: unknown;
  } = {}
): Promise<void> {
  await trx(T.history).insert({
    id: randomUUID(),
    pedido_id: pedidoId,
    usuario_id: options.usuarioId ?? null,
    acao,
    status_anterior: options.anterior ?? null,
    status_novo: options.novo ?? null,
    descricao,
    ip: options.ip ?? null,
    dados_adicionais:
      options.dados !== undefined && options.dados !== null
        ? JSON.stringify(options.dados)
        : null,
    created_at: new Date(),
  });
}

/**
 * Calcula o prazo de reserva conforme o método de pagamento.
 */
async function reservationExpiry(
  trx: Knex.Transaction,
  method: CheckoutInput["metodo_pagamento"]
): Promise<Date> {
  let duration: number;

  switch (method) {
    case "BOLETO":
      duration =
        (await getSettingNumber(
          trx,
          "reserva_boleto_horas",
          48
        )) *
        60 *
        60 *
        1000;
      break;

    case "MANUAL":
      duration =
        (await getSettingNumber(
          trx,
          "reserva_manual_horas",
          24
        )) *
        60 *
        60 *
        1000;
      break;

    case "CREDITO":
      duration =
        (await getSettingNumber(
          trx,
          "reserva_credito_minutos",
          30
        )) *
        60 *
        1000;
      break;

    case "DEBITO":
      duration =
        (await getSettingNumber(
          trx,
          "reserva_debito_minutos",
          30
        )) *
        60 *
        1000;
      break;

    default:
      duration =
        (await getSettingNumber(
          trx,
          "reserva_pix_minutos",
          30
        )) *
        60 *
        1000;
  }

  const expiration = new Date(Date.now() + duration);

  if (!Number.isFinite(expiration.getTime())) {
    throw new Error(
      "Não foi possível calcular o prazo da reserva."
    );
  }

  return expiration;
}

/**
 * Valida e calcula valores monetários.
 */
function calculateOrderAmounts(
  cartItems: any[],
  freightValue: unknown
): {
  subtotal: number;
  freight: number;
  total: number;
} {
  const freight = asNumber(
    freightValue as string | number | null | undefined
  );

  if (!Number.isFinite(freight) || freight < 0) {
    throw new Error(
      "O valor do frete é inválido."
    );
  }

  let subtotalInCents = 0;

  for (const item of cartItems) {
    const price = asNumber(item.preco_unitario);
    const quantity = Number(item.quantidade);

    if (!Number.isFinite(price) || price <= 0) {
      throw new Error(
        "O preço registrado no carrinho é inválido."
      );
    }

    if (
      !Number.isSafeInteger(quantity) ||
      quantity < 1
    ) {
      throw new Error(
        "A quantidade de um item do carrinho é inválida."
      );
    }

    const priceInCents = Math.round(price * 100);

    if (
      !Number.isSafeInteger(priceInCents) ||
      priceInCents <= 0
    ) {
      throw new Error(
        "O preço de um item do carrinho é inválido."
      );
    }

    const itemTotal = priceInCents * quantity;

    if (!Number.isSafeInteger(itemTotal)) {
      throw new Error(
        "O valor de um item ultrapassa o limite permitido."
      );
    }

    subtotalInCents += itemTotal;

    if (!Number.isSafeInteger(subtotalInCents)) {
      throw new Error(
        "O subtotal ultrapassa o limite permitido."
      );
    }
  }

  const freightInCents = Math.round(freight * 100);

  if (
    !Number.isSafeInteger(freightInCents) ||
    freightInCents < 0
  ) {
    throw new Error(
      "O valor do frete é inválido."
    );
  }

  const totalInCents = subtotalInCents + freightInCents;

  if (
    !Number.isSafeInteger(totalInCents) ||
    totalInCents <= 0
  ) {
    throw new Error(
      "O valor total do pedido é inválido."
    );
  }

  return {
    subtotal: subtotalInCents / 100,
    freight: freightInCents / 100,
    total: totalInCents / 100,
  };
}

/**
 * Finaliza o checkout e cria o pedido.
 */
export async function checkout(
  usuarioId: string,
  input: CheckoutInput,
  idempotencyKey: string,
  ip?: string
) {
  if (
    !idempotencyKey ||
    idempotencyKey.length > 120
  ) {
    throw new Error(
      "Informe uma chave de idempotência válida no cabeçalho Idempotency-Key."
    );
  }

  const requestHash = createHash("sha256")
    .update(JSON.stringify(input))
    .digest("hex");

  const result = await db.transaction(async (trx) => {
    // 1. Bloqueia e valida o usuário.
    const user = await trx(T.users)
      .select("id", "nome", "email", "telefone")
      .where({
        id: usuarioId,
        status: "ATIVO",
      })
      .whereNull("deleted_at")
      .forUpdate()
      .first();

    if (!user) {
      throw new Error(
        "Usuário não encontrado ou inativo."
      );
    }

    // 2. Verifica idempotência.
    const prior = await trx(T.idempotency)
      .where({
        usuario_id: usuarioId,
        chave: idempotencyKey,
      })
      .forUpdate()
      .first();

    if (prior) {
      if (prior.hash_requisicao !== requestHash) {
        throw new Error(
          "A chave de idempotência já foi utilizada com dados diferentes."
        );
      }

      if (prior.pedido_id) {
        const existingOrder = await trx(T.orders)
          .where({ id: prior.pedido_id })
          .first();

        if (existingOrder) {
          return {
            pedidoId: existingOrder.id,
            repetido: true,
          };
        }
      }

      throw new Error(
        "Esta operação de checkout ainda está sendo processada."
      );
    }

    // 3. Bloqueia o carrinho aberto.
    const cart = await trx(T.carts)
      .where({
        usuario_id: usuarioId,
        status: "ABERTO",
      })
      .forUpdate()
      .first();

    if (!cart) {
      throw new Error(
        "Carrinho não encontrado."
      );
    }

    // 4. Recupera os itens e seus preços registrados.
    const cartItems = await trx(
      `${T.cartItems} as ci`
    )
      .join(
        `${T.variations} as v`,
        "v.id",
        "ci.variacao_id"
      )
      .join(
        `${T.products} as p`,
        "p.id",
        "v.produto_id"
      )
      .select(
        "ci.id as carrinho_item_id",
        "ci.variacao_id",
        "ci.quantidade",
        "ci.preco_unitario",
        "v.sku",
        "v.tamanho",
        "v.cor",
        "v.cor_hexadecimal",
        "v.quantidade_estoque",
        "v.quantidade_reservada",
        "v.ativo as variacao_ativa",
        "v.deleted_at as variacao_deleted_at",
        "p.id as produto_id",
        "p.nome as produto_nome",
        "p.slug as produto_slug",
        "p.ativo as produto_ativo",
        "p.deleted_at as produto_deleted_at"
      )
      .where("ci.carrinho_id", cart.id)
      .orderBy("ci.variacao_id", "asc");

    if (!cartItems.length) {
      throw new Error(
        "O carrinho está vazio."
      );
    }

    // 5. Valida o endereço do cliente.
    const address = (await trx(T.addresses)
      .where({
        id: input.endereco_id,
        usuario_id: usuarioId,
      })
      .whereNull("deleted_at")
      .forUpdate()
      .first()) as SnapshotAddress | undefined;

    if (!address) {
      throw new Error(
        "Endereço não encontrado."
      );
    }

    // 6. Valida a opção de frete.
    const freightOption = await trx(T.freightOptions)
      .where({
        id: input.frete_opcao_id,
        ativo: true,
      })
      .whereNull("deleted_at")
      .forUpdate()
      .first();

    if (!freightOption) {
      throw new Error(
        "Opção de frete não encontrada ou indisponível."
      );
    }

    // 7. Bloqueia e valida as variações em ordem estável.
    const reservedByVariation = new Map<string, number>();

    for (const item of cartItems) {
      const variation = await trx(T.variations)
        .where({ id: item.variacao_id })
        .forUpdate()
        .first();

      if (
        !variation ||
        !variation.ativo ||
        variation.deleted_at
      ) {
        throw new Error(
          "Uma variação do carrinho não está mais disponível."
        );
      }

      const product = await trx(T.products)
        .where({ id: variation.produto_id })
        .forUpdate()
        .first();

      if (
        !product ||
        !product.ativo ||
        product.deleted_at
      ) {
        throw new Error(
          "Um produto do carrinho não está mais disponível."
        );
      }

      const quantity = Number(item.quantidade);
      const stock = Number(variation.quantidade_estoque);
      const reserved = Number(variation.quantidade_reservada);

      if (
        !Number.isSafeInteger(quantity) ||
        quantity < 1 ||
        !Number.isSafeInteger(stock) ||
        stock < 0 ||
        !Number.isSafeInteger(reserved) ||
        reserved < 0 ||
        stock < reserved
      ) {
        throw new Error(
          `Estoque inconsistente para o SKU ${variation.sku}.`
        );
      }

      const previousQuantity =
        reservedByVariation.get(variation.id) ?? 0;

      const totalQuantity =
        previousQuantity + quantity;

      if (!Number.isSafeInteger(totalQuantity)) {
        throw new Error(
          `Quantidade inválida para o SKU ${variation.sku}.`
        );
      }

      if (stock - reserved < totalQuantity) {
        throw new Error(
          `Estoque insuficiente para o SKU ${variation.sku}.`
        );
      }

      reservedByVariation.set(
        variation.id,
        totalQuantity
      );

      const price = asNumber(item.preco_unitario);

      if (
        !Number.isFinite(price) ||
        price <= 0
      ) {
        throw new Error(
          "O preço registrado no carrinho é inválido."
        );
      }

      // Atualiza o snapshot com os dados atuais da variação
      // e do produto, mantendo o preço escolhido no carrinho.
      Object.assign(item, {
        sku: variation.sku,
        tamanho: variation.tamanho,
        cor: variation.cor,
        cor_hexadecimal: variation.cor_hexadecimal,
        produto_id: product.id,
        produto_nome: product.nome,
        produto_slug: product.slug,
      });
    }

    // 8. Calcula os valores utilizando o preço do carrinho.
    const amounts = calculateOrderAmounts(
      cartItems,
      freightOption.valor
    );

    const {
      subtotal,
      freight,
      total,
    } = amounts;

    // 9. Valida o parcelamento.
    const maxInstallments = await getSettingNumber(
      trx,
      "parcelamento_maximo",
      12
    );

    const installments =
      input.metodo_pagamento === "CREDITO"
        ? input.quantidade_parcelas
        : 1;

    if (
      !Number.isSafeInteger(installments) ||
      installments < 1
    ) {
      throw new Error(
        "Quantidade de parcelas inválida."
      );
    }

    if (installments > maxInstallments) {
      throw new Error(
        `O número máximo de parcelas permitido é ${maxInstallments}.`
      );
    }

    if (
      input.metodo_pagamento !== "CREDITO" &&
      input.quantidade_parcelas !== 1
    ) {
      throw new Error(
        "Parcelamento está disponível somente para cartão de crédito."
      );
    }

    // 10. Registra a chave de idempotência.
    const now = new Date();

    await trx(T.idempotency).insert({
      id: randomUUID(),
      usuario_id: usuarioId,
      chave: idempotencyKey,
      hash_requisicao: requestHash,
      pedido_id: null,
      status: "PROCESSANDO",
      created_at: now,
      updated_at: now,
    });

    // 11. Calcula a expiração das reservas.
    const expiresAt = await reservationExpiry(
      trx,
      input.metodo_pagamento
    );

    const pedidoId = randomUUID();

    // 12. Gera o número do pedido.
    const numeroPedido = await generateOrderNumber(trx);

    // 13. Cria o pedido com snapshots.
    await trx(T.orders).insert({
      id: pedidoId,
      numero_pedido: numeroPedido,
      usuario_id: usuarioId,

      cliente_nome: user.nome,
      cliente_email: user.email,
      cliente_telefone: user.telefone,

      endereco_id: address.id,
      entrega_destinatario: address.destinatario,
      entrega_telefone: address.telefone,
      entrega_cep: address.cep,
      entrega_estado: address.estado,
      entrega_cidade: address.cidade,
      entrega_bairro: address.bairro,
      entrega_logradouro: address.logradouro,
      entrega_numero: address.numero,
      entrega_complemento: address.complemento,
      entrega_referencia: address.referencia,

      status: "AGUARDANDO_PAGAMENTO",
      status_pagamento: "PENDENTE",

      subtotal,
      valor_frete: freight,
      desconto: 0,
      valor_total: total,

      observacoes: input.observacoes ?? null,
      aguardando_pagamento_ate: expiresAt,

      created_at: now,
      updated_at: now,
    });

    // 14. Cria a primeira tentativa de pagamento.
    const pagamentoId = randomUUID();

    const attemptNumber =
      Number(
        await trx(T.payments)
          .where({ pedido_id: pedidoId })
          .count({ total: "id" })
          .first()
          .then((row) => row?.total ?? 0)
      ) + 1;

    await trx(T.payments).insert({
      id: pagamentoId,
      pedido_id: pedidoId,
      metodo_pagamento: input.metodo_pagamento,
      status: "PENDENTE",
      valor: total,
      quantidade_parcelas: installments,
      valor_parcela: Number(
        (total / installments).toFixed(2)
      ),
      valor_juros: 0,
      tentativa_numero: attemptNumber,
      tentado_em: now,
      expira_em: expiresAt,
      created_at: now,
      updated_at: now,
    });

    // 15. Cria itens e reservas.
    for (const item of cartItems) {
      const itemId = randomUUID();

      const quantity = Number(item.quantidade);
      const unitPrice = asNumber(item.preco_unitario);

      const itemSubtotal = Number(
        (unitPrice * quantity).toFixed(2)
      );

      if (
        !Number.isFinite(itemSubtotal) ||
        itemSubtotal <= 0
      ) {
        throw new Error(
          "Não foi possível calcular o subtotal de um item."
        );
      }

      await trx(T.items).insert({
        id: itemId,
        pedido_id: pedidoId,

        produto_id: item.produto_id,
        variacao_id: item.variacao_id,

        produto_nome: item.produto_nome,
        produto_slug: item.produto_slug,

        sku: item.sku,
        tamanho: item.tamanho,
        cor: item.cor,
        cor_hexadecimal: item.cor_hexadecimal,

        preco_unitario: unitPrice,
        quantidade: quantity,
        subtotal: itemSubtotal,

        created_at: now,
        updated_at: now,
      });

      await trx(T.reservations).insert({
        id: randomUUID(),
        pedido_id: pedidoId,
        pedido_item_id: itemId,
        variacao_id: item.variacao_id,
        quantidade: quantity,
        status: "ATIVA",
        expira_em: expiresAt,
        created_at: now,
        updated_at: now,
      });

      const updated = await trx(T.variations)
        .where({ id: item.variacao_id })
        .update({
          quantidade_reservada: trx.raw(
            "quantidade_reservada + ?",
            [quantity]
          ),
          updated_at: now,
        });

      if (Number(updated) === 0) {
        throw new Error(
          `Não foi possível reservar o estoque do SKU ${item.sku}.`
        );
      }
    }

    // 16. Registra os dados da entrega.
    await trx(T.deliveries).insert({
      id: randomUUID(),
      pedido_id: pedidoId,

      modalidade: freightOption.modalidade,
      transportadora: freightOption.transportadora ?? null,
      servico: freightOption.servico ?? null,

      valor: freight,
      prazo_dias: freightOption.prazo_dias ?? null,

      dados_adicionais: JSON.stringify({
        opcao_frete_id: freightOption.id,
        nome: freightOption.nome,
      }),

      created_at: now,
      updated_at: now,
    });

    // 17. Agenda a expiração das reservas.
    await trx(T.queue).insert({
      id: randomUUID(),
      tipo: "EXPIRAR_RESERVA_PEDIDO",
      payload: JSON.stringify({
        pedido_id: pedidoId,
      }),
      status: "PENDENTE",
      tentativas: 0,
      max_tentativas: 5,
      executar_em: expiresAt,
      created_at: now,
      updated_at: now,
    });

    // 18. Registra o histórico.
    await addHistory(
      trx,
      pedidoId,
      "PEDIDO_CRIADO",
      "Pedido criado e estoque reservado.",
      {
        usuarioId,
        novo: "AGUARDANDO_PAGAMENTO",
        ip,
        dados: {
          metodo_pagamento: input.metodo_pagamento,
          valor_total: total,
          expira_em: expiresAt.toISOString(),
        },
      }
    );

    // 19. Finaliza o carrinho.
    await trx(T.carts)
      .where({ id: cart.id })
      .update({
        status: "FINALIZADO",
        updated_at: now,
      });

    // 20. Conclui a idempotência.
    await trx(T.idempotency)
      .where({
        usuario_id: usuarioId,
        chave: idempotencyKey,
      })
      .update({
        pedido_id: pedidoId,
        status: "CONCLUIDO",
        updated_at: now,
      });

    return {
      pedidoId,
      repetido: false,
    };
  });

  return getOrderById(
    usuarioId,
    result.pedidoId
  );
}

/**
 * Consulta um pedido.
 */
export async function getOrderById(
  usuarioId: string,
  pedidoId: string,
  admin = false
) {
  const query = db(T.orders).where({
    id: pedidoId,
  });

  if (!admin) {
    query.andWhere({
      usuario_id: usuarioId,
    });
  }

  const pedido = await query.first();

  if (!pedido) {
    throw new Error(
      "Pedido não encontrado."
    );
  }

  const [
    itens,
    entrega,
    pagamentos,
    historico,
  ] = await Promise.all([
    db(T.items)
      .where({ pedido_id: pedidoId })
      .orderBy("created_at", "asc"),

    db(T.deliveries)
      .where({ pedido_id: pedidoId })
      .first(),

    db(T.payments)
      .select(
        "id",
        "metodo_pagamento",
        "status",
        "valor",
        "quantidade_parcelas",
        "tentativa_numero",
        "tentado_em",
        "aprovado_em",
        "expira_em"
      )
      .where({ pedido_id: pedidoId })
      .orderBy("tentativa_numero", "asc"),

    db(T.history)
      .where({ pedido_id: pedidoId })
      .orderBy("created_at", "asc"),
  ]);

  return {
    ...pedido,

    subtotal: asNumber(pedido.subtotal),
    valor_frete: asNumber(pedido.valor_frete),
    desconto: asNumber(pedido.desconto),
    valor_total: asNumber(pedido.valor_total),

    itens: itens.map((item) => ({
      ...item,
      preco_unitario: asNumber(item.preco_unitario),
      subtotal: asNumber(item.subtotal),
    })),

    entrega,
    pagamentos,
    historico,
  };
}

/**
 * Lista pedidos com filtros e paginação.
 */
export async function listOrders(
  usuarioId: string,
  filters: ListOrdersInput,
  admin = false
) {
  const query = db(T.orders);

  if (!admin) {
    query.where({
      usuario_id: usuarioId,
    });
  }

  if (filters.status) {
    query.where("status", filters.status);
  }

  if (filters.busca) {
    query.where((builder) =>
      builder
        .whereLike(
          "numero_pedido",
          `%${filters.busca}%`
        )
        .orWhereLike(
          "cliente_nome",
          `%${filters.busca}%`
        )
    );
  }

  const count = await query
    .clone()
    .count({ total: "id" })
    .first();

  const total = Number(count?.total ?? 0);

  const pedidos = await query
    .clone()
    .select(
      "id",
      "numero_pedido",
      "cliente_nome",
      "status",
      "status_pagamento",
      "subtotal",
      "valor_frete",
      "valor_total",
      "created_at",
      "pago_em"
    )
    .orderBy("created_at", "desc")
    .limit(filters.limite)
    .offset(
      (filters.pagina - 1) * filters.limite
    );

  return {
    pedidos: pedidos.map((pedido) => ({
      ...pedido,
      subtotal: asNumber(pedido.subtotal),
      valor_frete: asNumber(pedido.valor_frete),
      valor_total: asNumber(pedido.valor_total),
    })),

    paginacao: {
      pagina: filters.pagina,
      limite: filters.limite,
      total,
      total_paginas: Math.ceil(
        total / filters.limite
      ),
    },
  };
}

/**
 * Consulta um pedido para administração.
 */
export async function getOrderByIdForAdmin(
  pedidoId: string
) {
  return getOrderById(
    "",
    pedidoId,
    true
  );
}

/**
 * Atualiza o status de um pedido.
 */
export async function updateOrderStatus(
  pedidoId: string,
  novoStatus:
    | "EM_PREPARACAO"
    | "ENVIADO"
    | "ENTREGUE"
    | "CANCELADO",
  usuarioId: string,
  ip?: string,
  ownerId?: string
) {
  return db.transaction(async (trx) => {
    const orderQuery = trx(T.orders)
      .where({ id: pedidoId });

    if (ownerId) {
      orderQuery.andWhere({
        usuario_id: ownerId,
      });
    }

    const order = await orderQuery
      .forUpdate()
      .first();

    if (!order) {
      throw new Error(
        "Pedido não encontrado."
      );
    }

    const allowed: Record<string, string[]> = {
      AGUARDANDO_PAGAMENTO: [
        "CANCELADO",
      ],
      EM_PREPARACAO: [
        "ENVIADO",
        "CANCELADO",
      ],
      ENVIADO: [
        "ENTREGUE",
      ],
      ENTREGUE: [],
      CANCELADO: [],
    };

    if (
      !(allowed[order.status] ?? []).includes(
        novoStatus
      )
    ) {
      throw new Error(
        `Transição de status não permitida: ${order.status} para ${novoStatus}.`
      );
    }

    if (
      novoStatus === "CANCELADO" &&
      order.status_pagamento === "APROVADO"
    ) {
      throw new Error(
        "Pedido pago não pode ser cancelado sem processar o reembolso."
      );
    }

    const now = new Date();

    // Se houver cancelamento, libera as reservas ativas.
    if (novoStatus === "CANCELADO") {
      const reservations = await trx(T.reservations)
        .where({
          pedido_id: pedidoId,
          status: "ATIVA",
        })
        .forUpdate();

      for (const reservation of reservations) {
        const variation = await trx(T.variations)
          .where({
            id: reservation.variacao_id,
          })
          .forUpdate()
          .first();

        if (!variation) {
          throw new Error(
            `Variação ${reservation.variacao_id} não encontrada ao cancelar o pedido ${pedidoId}.`
          );
        }

        const currentReserved = Number(
          variation.quantidade_reservada
        );

        const quantity = Number(
          reservation.quantidade
        );

        if (
          !Number.isSafeInteger(currentReserved) ||
          !Number.isSafeInteger(quantity) ||
          quantity <= 0 ||
          currentReserved < quantity
        ) {
          throw new Error(
            `Estoque reservado inconsistente ao cancelar o pedido ${pedidoId}.`
          );
        }

        await trx(T.variations)
          .where({ id: variation.id })
          .update({
            quantidade_reservada: trx.raw(
              "quantidade_reservada - ?",
              [quantity]
            ),
            updated_at: now,
          });

        await trx(T.reservations)
          .where({
            id: reservation.id,
            status: "ATIVA",
          })
          .update({
            status: "LIBERADA",
            liberada_em: now,
            updated_at: now,
          });
      }

      // Cancela pagamentos que ainda estão pendentes.
      await trx(T.payments)
        .where({
          pedido_id: pedidoId,
          status: "PENDENTE",
        })
        .update({
          status: "CANCELADO",
          updated_at: now,
        });
    }

    const orderUpdate: Record<string, unknown> = {
      status: novoStatus,
      updated_at: now,
    };

    if (
      novoStatus === "CANCELADO" &&
      order.status_pagamento === "PENDENTE"
    ) {
      orderUpdate.status_pagamento = "CANCELADO";
    }

    if (novoStatus === "CANCELADO") {
      orderUpdate.cancelado_em = now;
    }

    await trx(T.orders)
      .where({ id: pedidoId })
      .update(orderUpdate);

    await addHistory(
      trx,
      pedidoId,
      "STATUS_ATUALIZADO",
      `Status alterado de ${order.status} para ${novoStatus}.`,
      {
        usuarioId,
        anterior: order.status,
        novo: novoStatus,
        ip,
      }
    );

    return trx(T.orders)
      .where({ id: pedidoId })
      .first();
  });
}

/**
 * Permite que o próprio cliente cancele seu pedido.
 */
export async function cancelOwnOrder(
  usuarioId: string,
  pedidoId: string,
  ip?: string
) {
  const order = await db(T.orders)
    .where({
      id: pedidoId,
      usuario_id: usuarioId,
    })
    .first();

  if (!order) {
    throw new Error(
      "Pedido não encontrado."
    );
  }

  if (order.status !== "AGUARDANDO_PAGAMENTO") {
    throw new Error(
      "O cliente só pode cancelar pedidos que aguardam pagamento."
    );
  }

  return updateOrderStatus(
    pedidoId,
    "CANCELADO",
    usuarioId,
    ip,
    usuarioId
  );
}
