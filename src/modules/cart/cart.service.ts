
import { randomUUID } from "crypto";
import type { Knex } from "knex";

import db from "../../config/database";

import type {
  AddCartItemInput,
  UpdateCartItemInput,
} from "./cart.validator";

const CARTS_TABLE = "sh_carrinhos";
const ITEMS_TABLE = "sh_carrinho_itens";
const VARIATIONS_TABLE = "sh_produto_variacoes";
const PRODUCTS_TABLE = "sh_produtos";
const USERS_TABLE = "sh_usuarios";

type CartStatus = "ABERTO" | "FINALIZADO" | "ABANDONADO";

type CartRecord = {
  id: string;
  usuario_id: string;
  status: CartStatus;
  created_at: Date;
  updated_at: Date;
};

type CartItemRecord = {
  id: string;
  carrinho_id: string;
  variacao_id: string;
  quantidade: number;
  preco_unitario: string | number;
  created_at: Date;
  updated_at: Date;

  produto_ativo?: number | boolean;
  variacao_ativa?: number | boolean;
  produto_excluido?: Date | string | null;
  variacao_excluida?: Date | string | null;
  quantidade_estoque?: number;
  quantidade_reservada?: number;
};

type VariationOptions = {
  resolvePrice?: boolean;
  requirePositiveStock?: boolean;
};

function isActive(value: unknown): boolean {
  return value === true || value === 1 || value === "1";
}

function normalizeCartItem(item: CartItemRecord) {
  const quantidade = Number(item.quantidade);
  const precoUnitario = Number(item.preco_unitario);

  const quantidadeEstoque = Number(
    item.quantidade_estoque ?? 0
  );

  const quantidadeReservada = Number(
    item.quantidade_reservada ?? 0
  );

  const estoqueValido =
    Number.isSafeInteger(quantidadeEstoque) &&
    quantidadeEstoque >= 0;

  const reservaValida =
    Number.isSafeInteger(quantidadeReservada) &&
    quantidadeReservada >= 0 &&
    quantidadeReservada <= quantidadeEstoque;

  const quantidadeValida =
    Number.isSafeInteger(quantidade) &&
    quantidade > 0;

  const precoValido =
    Number.isFinite(precoUnitario) &&
    precoUnitario > 0;

  const controleEstoqueValido =
    estoqueValido && reservaValida;

  const quantidadeDisponivel = controleEstoqueValido
    ? quantidadeEstoque - quantidadeReservada
    : 0;

  const produtoAtivo =
    isActive(item.produto_ativo) &&
    !item.produto_excluido;

  const variacaoAtiva =
    isActive(item.variacao_ativa) &&
    !item.variacao_excluida;

  const disponivel =
    produtoAtivo &&
    variacaoAtiva &&
    controleEstoqueValido &&
    quantidadeValida &&
    precoValido &&
    quantidadeDisponivel >= quantidade;

  const subtotal =
    quantidadeValida && precoValido
      ? Number((quantidade * precoUnitario).toFixed(2))
      : 0;

  return {
    ...item,
    quantidade,
    preco_unitario: precoUnitario,
    subtotal,
    produto_ativo: produtoAtivo,
    variacao_ativa: variacaoAtiva,
    quantidade_disponivel: quantidadeDisponivel,
    disponivel,
  };
}

/**
 * Recupera ou cria o carrinho aberto.
 *
 * Ordem padronizada de bloqueio:
 * 1. Usuário.
 * 2. Carrinho.
 *
 * Todas as operações de alteração do carrinho devem
 * utilizar esta função antes de bloquear outros registros.
 */
async function getOrCreateOpenCart(
  trx: Knex.Transaction,
  usuarioId: string
): Promise<CartRecord> {
  const usuario = await trx(USERS_TABLE)
    .select("id")
    .where({
      id: usuarioId,
      status: "ATIVO",
    })
    .whereNull("deleted_at")
    .forUpdate()
    .first();

  if (!usuario) {
    throw new Error(
      "Usuário não encontrado ou inativo."
    );
  }

  const existingCart = await trx(CARTS_TABLE)
    .where({
      usuario_id: usuarioId,
      status: "ABERTO",
    })
    .forUpdate()
    .first();

  if (existingCart) {
    return existingCart as CartRecord;
  }

  const id = randomUUID();
  const now = new Date();

  await trx(CARTS_TABLE).insert({
    id,
    usuario_id: usuarioId,
    status: "ABERTO",
    created_at: now,
    updated_at: now,
  });

  return {
    id,
    usuario_id: usuarioId,
    status: "ABERTO",
    created_at: now,
    updated_at: now,
  };
}

/**
 * Recupera e bloqueia uma variação disponível.
 *
 * A variação é bloqueada antes do produto,
 * seguindo a mesma ordem utilizada pelo checkout.
 */
async function getAvailableVariation(
  trx: Knex.Transaction,
  variacaoId: string,
  options: VariationOptions = {}
) {
  const {
    resolvePrice = true,
    requirePositiveStock = true,
  } = options;

  const variation = await trx(VARIATIONS_TABLE)
    .where({
      id: variacaoId,
      ativo: true,
    })
    .whereNull("deleted_at")
    .forUpdate()
    .first();

  if (!variation) {
    throw new Error(
      "Variação de produto não encontrada ou inativa."
    );
  }

  const product = await trx(PRODUCTS_TABLE)
    .where({
      id: variation.produto_id,
      ativo: true,
    })
    .whereNull("deleted_at")
    .forUpdate()
    .first();

  if (!product) {
    throw new Error(
      "Produto não encontrado ou inativo."
    );
  }

  const quantidadeEstoque = Number(
    variation.quantidade_estoque
  );

  const quantidadeReservada = Number(
    variation.quantidade_reservada
  );

  const estoqueValido =
    Number.isSafeInteger(quantidadeEstoque) &&
    quantidadeEstoque >= 0;

  const reservaValida =
    Number.isSafeInteger(quantidadeReservada) &&
    quantidadeReservada >= 0 &&
    quantidadeReservada <= quantidadeEstoque;

  if (!estoqueValido || !reservaValida) {
    throw new Error(
      "Os dados de estoque desta variação são inválidos."
    );
  }

  const quantidadeDisponivel =
    quantidadeEstoque - quantidadeReservada;

  if (
    requirePositiveStock &&
    quantidadeDisponivel <= 0
  ) {
    throw new Error(
      "Esta variação não possui estoque disponível."
    );
  }

  let precoUnitario: number | undefined;

  if (resolvePrice) {
    const precoVariacao =
      variation.preco == null
        ? null
        : Number(variation.preco);

    const precoPromocional =
      product.preco_promocional == null
        ? null
        : Number(product.preco_promocional);

    const precoProduto =
      product.preco == null
        ? null
        : Number(product.preco);

    precoUnitario =
      precoVariacao ??
      precoPromocional ??
      precoProduto ??
      undefined;

    if (
      precoUnitario === undefined ||
      !Number.isFinite(precoUnitario) ||
      precoUnitario <= 0
    ) {
      throw new Error(
        "O preço da variação é inválido."
      );
    }
  }

  return {
    variacao: variation,
    produto: product,
    quantidade_disponivel: quantidadeDisponivel,
    preco_unitario: precoUnitario,
  };
}

/**
 * Busca um item pertencente ao carrinho já bloqueado.
 *
 * O carrinho deve ser bloqueado antes desta consulta.
 */
async function getCartItem(
  trx: Knex.Transaction,
  cartId: string,
  itemId: string
) {
  const item = await trx(ITEMS_TABLE)
    .where({
      id: itemId,
      carrinho_id: cartId,
    })
    .forUpdate()
    .first();

  if (!item) {
    throw new Error(
      "Item não encontrado no carrinho."
    );
  }

  return item;
}

/**
 * Consulta os itens de um carrinho.
 */
async function getCartItems(
  trx: Knex.Transaction,
  cartId: string
) {
  const items = await trx(`${ITEMS_TABLE} as ci`)
    .join(
      `${VARIATIONS_TABLE} as v`,
      "v.id",
      "ci.variacao_id"
    )
    .join(
      `${PRODUCTS_TABLE} as p`,
      "p.id",
      "v.produto_id"
    )
    .select(
      "ci.id",
      "ci.carrinho_id",
      "ci.variacao_id",
      "ci.quantidade",
      "ci.preco_unitario",
      "ci.created_at",
      "ci.updated_at",

      "v.sku",
      "v.tamanho",
      "v.cor",
      "v.cor_hexadecimal",
      "v.ativo as variacao_ativa",
      "v.deleted_at as variacao_excluida",
      "v.quantidade_estoque",
      "v.quantidade_reservada",

      "p.id as produto_id",
      "p.nome as produto_nome",
      "p.slug as produto_slug",
      "p.ativo as produto_ativo",
      "p.deleted_at as produto_excluido"
    )
    .where("ci.carrinho_id", cartId)
    .orderBy("ci.created_at", "asc");

  return items.map((item) =>
    normalizeCartItem(item as CartItemRecord)
  );
}

/**
 * Recuperar ou criar carrinho e consultar seus itens.
 */
export async function getCart(usuarioId: string) {
  return db.transaction(async (trx) => {
    const cart = await getOrCreateOpenCart(
      trx,
      usuarioId
    );

    const itens = await getCartItems(
      trx,
      cart.id
    );

    const subtotalInCents = itens.reduce(
      (total, item) =>
        total +
        Math.round(item.subtotal * 100),
      0
    );

    return {
      ...cart,
      itens,
      quantidade_itens: itens.reduce(
        (total, item) =>
          total + item.quantidade,
        0
      ),
      subtotal: subtotalInCents / 100,
    };
  });
}

/**
 * Adicionar item ao carrinho.
 *
 * O preço é registrado somente na primeira inclusão.
 * Inclusões posteriores da mesma variação preservam
 * o preço original.
 */
export async function addCartItem(
  usuarioId: string,
  input: AddCartItemInput
) {
  if (
    !Number.isSafeInteger(input.quantidade) ||
    input.quantidade <= 0
  ) {
    throw new Error(
      "A quantidade informada é inválida."
    );
  }

  await db.transaction(async (trx) => {
    // 1. Bloqueia usuário e carrinho.
    const cart = await getOrCreateOpenCart(
      trx,
      usuarioId
    );

    // 2. Bloqueia variação e produto.
    const {
      quantidade_disponivel,
      preco_unitario,
    } = await getAvailableVariation(
      trx,
      input.variacao_id,
      {
        resolvePrice: true,
      }
    );

    // 3. Bloqueia o item existente, se houver.
    const existingItem = await trx(ITEMS_TABLE)
      .where({
        carrinho_id: cart.id,
        variacao_id: input.variacao_id,
      })
      .forUpdate()
      .first();

    const quantidadeAtual = existingItem
      ? Number(existingItem.quantidade)
      : 0;

    if (
      !Number.isSafeInteger(quantidadeAtual) ||
      quantidadeAtual < 0
    ) {
      throw new Error(
        "A quantidade atual do carrinho é inválida."
      );
    }

    const novaQuantidade =
      quantidadeAtual + input.quantidade;

    if (!Number.isSafeInteger(novaQuantidade)) {
      throw new Error(
        "A quantidade solicitada ultrapassa o limite permitido."
      );
    }

    if (novaQuantidade > quantidade_disponivel) {
      throw new Error(
        `Estoque insuficiente. Quantidade disponível: ${quantidade_disponivel}.`
      );
    }

    const now = new Date();

    if (existingItem) {
      // Preserva o preço original.
      await trx(ITEMS_TABLE)
        .where({
          id: existingItem.id,
          carrinho_id: cart.id,
        })
        .update({
          quantidade: novaQuantidade,
          updated_at: now,
        });
    } else {
      if (
        preco_unitario === undefined ||
        !Number.isFinite(preco_unitario) ||
        preco_unitario <= 0
      ) {
        throw new Error(
          "Não foi possível determinar o preço da variação."
        );
      }

      await trx(ITEMS_TABLE).insert({
        id: randomUUID(),
        carrinho_id: cart.id,
        variacao_id: input.variacao_id,
        quantidade: input.quantidade,
        preco_unitario,
        created_at: now,
        updated_at: now,
      });
    }

    await trx(CARTS_TABLE)
      .where({
        id: cart.id,
        status: "ABERTO",
      })
      .update({
        updated_at: now,
      });
  });

  return getCart(usuarioId);
}

/**
 * Atualizar quantidade de um item.
 *
 * A ordem de bloqueio é a mesma do checkout:
 * usuário -> carrinho -> variação -> item.
 */
export async function updateCartItem(
  usuarioId: string,
  itemId: string,
  input: UpdateCartItemInput
) {
  if (
    !Number.isSafeInteger(input.quantidade) ||
    input.quantidade <= 0
  ) {
    throw new Error(
      "A quantidade informada é inválida."
    );
  }

  await db.transaction(async (trx) => {
    // 1. Bloqueia usuário e carrinho.
    const cart = await getOrCreateOpenCart(
      trx,
      usuarioId
    );

    // 2. Identifica o item dentro do carrinho bloqueado.
    const itemReference = await trx(ITEMS_TABLE)
      .select("id", "variacao_id")
      .where({
        id: itemId,
        carrinho_id: cart.id,
      })
      .first();

    if (!itemReference) {
      throw new Error(
        "Item não encontrado no carrinho."
      );
    }

    // 3. Bloqueia variação e produto.
    const {
      quantidade_disponivel,
    } = await getAvailableVariation(
      trx,
      itemReference.variacao_id,
      {
        resolvePrice: false,
        requirePositiveStock: false,
      }
    );

    // 4. Bloqueia e confirma o item.
    await getCartItem(
      trx,
      cart.id,
      itemId
    );

    if (input.quantidade > quantidade_disponivel) {
      throw new Error(
        `Estoque insuficiente. Quantidade disponível: ${quantidade_disponivel}.`
      );
    }

    const now = new Date();

    await trx(ITEMS_TABLE)
      .where({
        id: itemId,
        carrinho_id: cart.id,
      })
      .update({
        quantidade: input.quantidade,
        updated_at: now,
      });

    await trx(CARTS_TABLE)
      .where({
        id: cart.id,
        status: "ABERTO",
      })
      .update({
        updated_at: now,
      });
  });

  return getCart(usuarioId);
}

/**
 * Remover um item do carrinho.
 */
export async function removeCartItem(
  usuarioId: string,
  itemId: string
) {
  await db.transaction(async (trx) => {
    // 1. Bloqueia usuário e carrinho.
    const cart = await getOrCreateOpenCart(
      trx,
      usuarioId
    );

    // 2. Identifica o item.
    const itemReference = await trx(ITEMS_TABLE)
      .select("id", "variacao_id")
      .where({
        id: itemId,
        carrinho_id: cart.id,
      })
      .first();

    if (!itemReference) {
      throw new Error(
        "Item não encontrado no carrinho."
      );
    }

    // 3. Bloqueia a variação.
    // Mesmo se a variação tiver sido removida fisicamente,
    // a remoção do item do carrinho continua permitida.
    await trx(VARIATIONS_TABLE)
      .where({
        id: itemReference.variacao_id,
      })
      .forUpdate()
      .first();

    // 4. Bloqueia o item.
    await getCartItem(
      trx,
      cart.id,
      itemId
    );

    await trx(ITEMS_TABLE)
      .where({
        id: itemId,
        carrinho_id: cart.id,
      })
      .delete();

    await trx(CARTS_TABLE)
      .where({
        id: cart.id,
        status: "ABERTO",
      })
      .update({
        updated_at: new Date(),
      });
  });

  return getCart(usuarioId);
}

/**
 * Limpar todos os itens do carrinho.
 */
export async function clearCart(usuarioId: string) {
  await db.transaction(async (trx) => {
    // Bloqueia usuário e carrinho antes de remover itens.
    const cart = await getOrCreateOpenCart(
      trx,
      usuarioId
    );

    await trx(ITEMS_TABLE)
      .where({
        carrinho_id: cart.id,
      })
      .delete();

    await trx(CARTS_TABLE)
      .where({
        id: cart.id,
        status: "ABERTO",
      })
      .update({
        updated_at: new Date(),
      });
  });

  return getCart(usuarioId);
}
