import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable("sh_pedido_sequencias", (table) => {
    table.uuid("id").primary();
    table.integer("ano").unsigned().notNullable().unique();
    table.integer("ultimo_numero").unsigned().notNullable().defaultTo(0);
    table.timestamps(true, true);
  });

  await knex.schema.createTable("sh_pedidos", (table) => {
    table.uuid("id").primary();
    table.string("numero_pedido", 40).notNullable().unique();
    table.uuid("usuario_id").nullable().references("id").inTable("sh_usuarios").onDelete("SET NULL");
    table.string("cliente_nome", 150).notNullable();
    table.string("cliente_email", 191).notNullable();
    table.string("cliente_telefone", 20).nullable();
    table.uuid("endereco_id").nullable().references("id").inTable("sh_enderecos").onDelete("SET NULL");
    table.string("entrega_destinatario", 150).notNullable();
    table.string("entrega_telefone", 20).notNullable();
    table.string("entrega_cep", 9).notNullable();
    table.string("entrega_estado", 2).notNullable();
    table.string("entrega_cidade", 100).notNullable();
    table.string("entrega_bairro", 100).notNullable();
    table.string("entrega_logradouro", 150).notNullable();
    table.string("entrega_numero", 20).notNullable();
    table.string("entrega_complemento", 100).nullable();
    table.string("entrega_referencia", 150).nullable();
    table.string("status", 30).notNullable().defaultTo("AGUARDANDO_PAGAMENTO");
    table.string("status_pagamento", 20).notNullable().defaultTo("PENDENTE");
    table.decimal("subtotal", 12, 2).notNullable();
    table.decimal("valor_frete", 12, 2).notNullable().defaultTo(0);
    table.decimal("desconto", 12, 2).notNullable().defaultTo(0);
    table.decimal("valor_total", 12, 2).notNullable();
    table.string("observacoes", 1000).nullable();
    table.timestamp("aguardando_pagamento_ate").nullable();
    table.timestamp("pago_em").nullable();
    table.timestamp("cancelado_em").nullable();
    table.timestamps(true, true);
    table.index(["usuario_id", "created_at"], "idx_pedidos_usuario_data");
    table.index(["status", "created_at"], "idx_pedidos_status_data");
    table.index(["status_pagamento", "aguardando_pagamento_ate"], "idx_pedidos_expiracao");
  });

  await knex.schema.createTable("sh_pedido_itens", (table) => {
    table.uuid("id").primary();
    table.uuid("pedido_id").notNullable().references("id").inTable("sh_pedidos").onDelete("RESTRICT");
    table.uuid("produto_id").nullable().references("id").inTable("sh_produtos").onDelete("SET NULL");
    table.uuid("variacao_id").nullable().references("id").inTable("sh_produto_variacoes").onDelete("SET NULL");
    table.string("produto_nome", 191).notNullable();
    table.string("produto_slug", 191).nullable();
    table.string("sku", 100).notNullable();
    table.string("tamanho", 30).nullable();
    table.string("cor", 50).nullable();
    table.string("cor_hexadecimal", 7).nullable();
    table.decimal("preco_unitario", 12, 2).notNullable();
    table.integer("quantidade").unsigned().notNullable();
    table.decimal("subtotal", 12, 2).notNullable();
    table.timestamps(true, true);
    table.index(["pedido_id"], "idx_pedido_itens_pedido");
  });

  await knex.schema.createTable("sh_pagamentos", (table) => {
    table.uuid("id").primary();
    table.uuid("pedido_id").notNullable().references("id").inTable("sh_pedidos").onDelete("RESTRICT");
    table.string("metodo_pagamento", 30).notNullable();
    table.string("status", 20).notNullable().defaultTo("PENDENTE");
    table.decimal("valor", 12, 2).notNullable();
    table.integer("quantidade_parcelas").unsigned().notNullable().defaultTo(1);
    table.decimal("valor_parcela", 12, 2).nullable();
    table.decimal("valor_juros", 12, 2).notNullable().defaultTo(0);
    table.string("gateway", 60).nullable();
    table.string("transacao_id", 191).nullable();
    table.string("codigo_autorizacao", 100).nullable();
    table.integer("tentativa_numero").unsigned().notNullable();
    table.timestamp("tentado_em").notNullable();
    table.timestamp("aprovado_em").nullable();
    table.timestamp("expira_em").nullable();
    table.json("dados_adicionais").nullable();
    table.timestamps(true, true);
    table.unique(["pedido_id", "tentativa_numero"], "uk_pagamento_tentativa");
    table.index(["pedido_id", "status"], "idx_pagamentos_pedido_status");
    table.unique(["gateway", "transacao_id"], "uk_pagamentos_gateway_transacao");
  });

  await knex.schema.createTable("sh_reembolsos", (table) => {
    table.uuid("id").primary();
    table.uuid("pedido_id").notNullable().references("id").inTable("sh_pedidos").onDelete("RESTRICT");
    table.uuid("pagamento_id").notNullable().references("id").inTable("sh_pagamentos").onDelete("RESTRICT");
    table.decimal("valor_solicitado", 12, 2).notNullable();
    table.decimal("valor_reembolsado", 12, 2).notNullable().defaultTo(0);
    table.string("status", 20).notNullable().defaultTo("SOLICITADO");
    table.string("motivo", 500).notNullable();
    table.string("gateway", 60).nullable();
    table.string("transacao_reembolso_id", 191).nullable();
    table.uuid("solicitado_por").nullable().references("id").inTable("sh_usuarios").onDelete("SET NULL");
    table.uuid("processado_por").nullable().references("id").inTable("sh_usuarios").onDelete("SET NULL");
    table.timestamp("solicitado_em").notNullable();
    table.timestamp("processado_em").nullable();
    table.json("dados_adicionais").nullable();
    table.timestamps(true, true);
    table.index(["pedido_id", "status"], "idx_reembolsos_pedido_status");
  });

  await knex.schema.createTable("sh_pedido_reservas", (table) => {
    table.uuid("id").primary();
    table.uuid("pedido_id").notNullable().references("id").inTable("sh_pedidos").onDelete("RESTRICT");
    table.uuid("pedido_item_id").notNullable().references("id").inTable("sh_pedido_itens").onDelete("RESTRICT");
    table.uuid("variacao_id").notNullable().references("id").inTable("sh_produto_variacoes").onDelete("RESTRICT");
    table.integer("quantidade").unsigned().notNullable();
    table.string("status", 20).notNullable().defaultTo("ATIVA");
    table.timestamp("expira_em").notNullable();
    table.timestamp("consumida_em").nullable();
    table.timestamp("liberada_em").nullable();
    table.timestamps(true, true);
    table.index(["status", "expira_em"], "idx_reservas_expiracao");
    table.index(["pedido_id", "status"], "idx_reservas_pedido_status");
  });

  await knex.schema.createTable("sh_pedido_historicos", (table) => {
    table.uuid("id").primary();
    table.uuid("pedido_id").notNullable().references("id").inTable("sh_pedidos").onDelete("RESTRICT");
    table.uuid("usuario_id").nullable().references("id").inTable("sh_usuarios").onDelete("SET NULL");
    table.string("acao", 80).notNullable();
    table.string("status_anterior", 30).nullable();
    table.string("status_novo", 30).nullable();
    table.text("descricao").nullable();
    table.json("dados_adicionais").nullable();
    table.string("ip", 45).nullable();
    table.timestamp("created_at").notNullable().defaultTo(knex.fn.now());
    table.index(["pedido_id", "created_at"], "idx_pedido_historicos_pedido_data");
  });

  await knex.schema.createTable("sh_pedido_configuracoes", (table) => {
    table.uuid("id").primary();
    table.string("chave", 100).notNullable().unique();
    table.json("valor").notNullable();
    table.string("descricao", 255).nullable();
    table.uuid("atualizado_por").nullable().references("id").inTable("sh_usuarios").onDelete("SET NULL");
    table.timestamps(true, true);
  });

  await knex.schema.createTable("sh_pagamento_eventos", (table) => {
    table.uuid("id").primary();
    table.uuid("pagamento_id").notNullable().references("id").inTable("sh_pagamentos").onDelete("RESTRICT");
    table.string("gateway", 60).notNullable();
    table.string("evento_id", 191).notNullable();
    table.string("tipo_evento", 100).notNullable();
    table.json("payload").notNullable();
    table.boolean("assinatura_validada").notNullable().defaultTo(false);
    table.boolean("processado").notNullable().defaultTo(false);
    table.timestamp("processado_em").nullable();
    table.text("erro").nullable();
    table.timestamp("created_at").notNullable().defaultTo(knex.fn.now());
    table.unique(["gateway", "evento_id"], "uk_pagamento_evento_gateway_id");
    table.index(["processado", "created_at"], "idx_pagamento_eventos_pendentes");
  });

  await knex.schema.createTable("sh_processamento_fila", (table) => {
    table.uuid("id").primary();
    table.string("tipo", 100).notNullable();
    table.json("payload").notNullable();
    table.string("status", 20).notNullable().defaultTo("PENDENTE");
    table.integer("tentativas").unsigned().notNullable().defaultTo(0);
    table.integer("max_tentativas").unsigned().notNullable().defaultTo(5);
    table.timestamp("executar_em").notNullable();
    table.timestamp("iniciado_em").nullable();
    table.timestamp("concluido_em").nullable();
    table.text("ultimo_erro").nullable();
    table.timestamps(true, true);
    table.index(["status", "executar_em"], "idx_fila_status_execucao");
  });

  await knex.schema.createTable("sh_pedido_entregas", (table) => {
    table.uuid("id").primary();
    table.uuid("pedido_id").notNullable().unique().references("id").inTable("sh_pedidos").onDelete("RESTRICT");
    table.string("modalidade", 80).notNullable();
    table.string("transportadora", 100).nullable();
    table.string("servico", 100).nullable();
    table.decimal("valor", 12, 2).notNullable().defaultTo(0);
    table.string("codigo_rastreamento", 100).nullable();
    table.string("url_rastreamento", 500).nullable();
    table.integer("prazo_dias").unsigned().nullable();
    table.timestamp("postado_em").nullable();
    table.timestamp("entregue_em").nullable();
    table.json("dados_adicionais").nullable();
    table.timestamps(true, true);
  });

  await knex.schema.createTable("sh_opcoes_frete", (table) => {
    table.uuid("id").primary();
    table.string("nome", 100).notNullable();
    table.string("modalidade", 80).notNullable();
    table.string("transportadora", 100).nullable();
    table.string("servico", 100).nullable();
    table.decimal("valor", 12, 2).notNullable();
    table.integer("prazo_dias").unsigned().nullable();
    table.boolean("ativo").notNullable().defaultTo(true);
    table.timestamps(true, true);
    table.timestamp("deleted_at").nullable();
    table.index(["ativo", "deleted_at"], "idx_opcoes_frete_ativas");
  });

  await knex.schema.createTable("sh_checkout_idempotencias", (table) => {
    table.uuid("id").primary();
    table.uuid("usuario_id").notNullable().references("id").inTable("sh_usuarios").onDelete("RESTRICT");
    table.string("chave", 120).notNullable();
    table.string("hash_requisicao", 64).notNullable();
    table.uuid("pedido_id").nullable().references("id").inTable("sh_pedidos").onDelete("SET NULL");
    table.string("status", 20).notNullable().defaultTo("PROCESSANDO");
    table.timestamps(true, true);
    table.unique(["usuario_id", "chave"], "uk_checkout_idempotencia_usuario_chave");
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("sh_checkout_idempotencias");
  await knex.schema.dropTableIfExists("sh_opcoes_frete");
  await knex.schema.dropTableIfExists("sh_pedido_entregas");
  await knex.schema.dropTableIfExists("sh_processamento_fila");
  await knex.schema.dropTableIfExists("sh_pagamento_eventos");
  await knex.schema.dropTableIfExists("sh_pedido_configuracoes");
  await knex.schema.dropTableIfExists("sh_pedido_historicos");
  await knex.schema.dropTableIfExists("sh_pedido_reservas");
  await knex.schema.dropTableIfExists("sh_reembolsos");
  await knex.schema.dropTableIfExists("sh_pagamentos");
  await knex.schema.dropTableIfExists("sh_pedido_itens");
  await knex.schema.dropTableIfExists("sh_pedidos");
  await knex.schema.dropTableIfExists("sh_pedido_sequencias");
}
