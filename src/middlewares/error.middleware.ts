import type {
  Request,
  Response,
  NextFunction,
} from "express";

import multer from "multer";

import { AuthError } from "../modules/auth/auth.service";
import { CepServiceError } from "../modules/addresses/addresses.cep.service";

// ==========================================
// ERROR MIDDLEWARE
// ==========================================

export function errorMiddleware(
  error: Error,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  console.error("Erro na API:", {
    message: error.message,
    path: req.originalUrl,
    method: req.method,
    stack:
      process.env.NODE_ENV === "development"
        ? error.stack
        : undefined,
  });

  if (res.headersSent) {
    next(error);
    return;
  }

  // ==========================================
  // ERROS DO MULTER (UPLOAD DE ARQUIVOS)
  // ==========================================

  if (error instanceof multer.MulterError) {
    if (error.code === "LIMIT_FILE_SIZE") {
      res.status(413).json({
        status: false,
        message: "O arquivo enviado excede o tamanho máximo permitido.",
      });
      return;
    }

    if (error.code === "LIMIT_FILE_COUNT") {
      res.status(400).json({
        status: false,
        message: "A quantidade de arquivos enviados excede o limite permitido.",
      });
      return;
    }

    if (error.code === "LIMIT_UNEXPECTED_FILE") {
      res.status(400).json({
        status: false,
        message: "Campo de upload inválido ou quantidade de arquivos excedida.",
      });
      return;
    }

    if (
      error.code === "LIMIT_FIELD_COUNT" ||
      error.code === "LIMIT_FIELD_KEY" ||
      error.code === "LIMIT_FIELD_VALUE"
    ) {
      res.status(400).json({
        status: false,
        message: "Os dados enviados no formulário excedem os limites permitidos.",
      });
      return;
    }

    res.status(400).json({
      status: false,
      message: "Não foi possível processar os arquivos enviados.",
    });
    return;
  }

  // ==========================================
  // ERROS DE AUTENTICAÇÃO
  // ==========================================

  if (error instanceof AuthError) {
    res.status(error.statusCode).json({
      status: false,
      message: error.message,
    });
    return;
  }

  // ==========================================
  // ERROS DA CONSULTA DE CEP
  // ==========================================

  if (error instanceof CepServiceError) {
    res.status(error.statusCode).json({
      status: false,
      message: error.message,
    });
    return;
  }

  // ==========================================
  // ERROS DE VALIDAÇÃO DE UPLOAD
  // ==========================================

  const uploadValidationErrors = [
    "Nenhum arquivo foi enviado.",
    "Formato de imagem não permitido.",
    "O arquivo enviado não é uma imagem válida.",
    "Informe o produto para realizar o upload das imagens.",
  ];

  if (uploadValidationErrors.includes(error.message)) {
    res.status(400).json({
      status: false,
      message: error.message,
    });
    return;
  }

  // ==========================================
  // RECURSOS NÃO ENCONTRADOS
  // ==========================================

  const notFoundErrors = [
    "Endereço não encontrado.",
    "Usuário não encontrado.",
    "Usuário não encontrado ou inativo.",
    "CEP não encontrado.",
    "Produto não encontrado.",
    "Produto não encontrado ou inativo.",
    "Variação de produto não encontrada.",
    "Variação de produto não encontrada ou inativa.",
    "Imagem de produto não encontrada.",
    "Categoria não encontrada.",
    "Categoria pai não encontrada ou inativa.",
    "Vínculo entre produto e categoria não encontrado.",
    "Coleção não encontrada.",
    "Carrinho não encontrado.",
    "Item não encontrado no carrinho.",
    "Pedido não encontrado.",
    "Pagamento não encontrado.",
    "Reembolso não encontrado.",
    "Dados de entrega não encontrados.",
    "Opção de frete não encontrada.",
    "Opção de frete não encontrada ou indisponível.",
    "Tarefa da fila não encontrada.",
  ];

  if (notFoundErrors.includes(error.message)) {
    res.status(404).json({
      status: false,
      message: error.message,
    });
    return;
  }

  // ==========================================
  // CONFLITOS DE CADASTRO E ESTADO DOS RECURSOS
  // ==========================================

  const conflictErrors = [
    "Já existe um produto cadastrado com este slug.",
    "Já existe uma variação cadastrada com este SKU.",
    "Já existe uma categoria cadastrada com este slug.",
    "Já existe uma coleção cadastrada com este slug.",
    "Os dados de estoque desta variação são inválidos.",
    "A chave de idempotência já foi utilizada com dados diferentes.",
    "Esta operação de checkout ainda está sendo processada.",
    "Este pedido já possui um pagamento aprovado.",
    "Não é possível aprovar pagamento de pedido cancelado ou expirado.",
    "O prazo para pagamento deste pedido expirou.",
    "A aprovação manual está disponível somente para pagamentos do tipo MANUAL.",
    "Não é possível atualizar a entrega de um pedido não pago ou cancelado.",
    "Parcelamento está disponível somente para cartão de crédito.",
    "O cliente só pode cancelar pedidos que aguardam pagamento.",
    "Não existem reservas ativas para este pedido.",
    "Estoque reservado inconsistente para concluir o pagamento.",
    "Já existe uma tentativa de pagamento pendente para este pedido.",
    "Este pedido não aceita uma nova tentativa de pagamento.",
    "O valor do reembolso excede o saldo disponível do pagamento.",
    "Pagamento aprovado não encontrado para este pedido.",
    "Este reembolso não pode mais ser processado.",
    "Valor reembolsado inválido.",
    "Estoque reservado inconsistente ao expirar pedido.",
    "Estoque reservado inconsistente ao cancelar pedido.",
    "Pedido pago não pode ser cancelado sem processar o reembolso.",
    "Assinatura do evento de pagamento não validada.",
    "Evento de pagamento não validado.",
    "Não é possível alterar um pagamento já aprovado.",
    "A tentativa de pagamento não está pendente.",
    "Somente tarefas com falha podem ser reprocessadas manualmente.",
    "Não é possível criar um pedido com carrinho vazio.",
  ];

  if (
    conflictErrors.includes(error.message) ||
    error.message === "Esta variação não possui estoque disponível." ||
    /^Estoque insuficiente\. Quantidade disponível: \d+\.$/.test(
      error.message
    )
  ) {
    res.status(409).json({
      status: false,
      message: error.message,
    });
    return;
  }

  // ==========================================
  // REGRAS DE NEGÓCIO DOS PRODUTOS
  // ==========================================

  const productBusinessErrors = [
    "O preço promocional deve ser menor que o preço original.",
    "A quantidade reservada não pode ser maior que a quantidade em estoque.",
  ];

  // ==========================================
  // REGRAS DE NEGÓCIO DAS CATEGORIAS
  // ==========================================

  const categoryBusinessErrors = [
    "Uma categoria não pode ser pai dela mesma.",
    "Não é permitido criar uma hierarquia circular de categorias.",
    "Não é possível excluir uma categoria que possui subcategorias ativas.",
  ];

  // ==========================================
  // REGRAS DE NEGÓCIO DOS RELACIONAMENTOS
  // ==========================================

  const productCategoryBusinessErrors = [
    "Um ou mais produtos não foram encontrados ou estão inativos.",
    "Uma ou mais categorias não foram encontradas ou estão inativas.",
  ];

  // ==========================================
  // REGRAS DE NEGÓCIO DAS COLEÇÕES
  // ==========================================

  const collectionBusinessErrors = [
    "A data de término deve ser posterior à data de início.",
    "A lista contém produtos duplicados.",
    "Um ou mais produtos não foram encontrados.",
  ];

  // ==========================================
  // REGRAS DE NEGÓCIO DO CARRINHO
  // ==========================================

  const cartBusinessErrors = [
    "O preço da variação é inválido.",
    "Não foi possível determinar o preço da variação.",
    "O carrinho está vazio.",
    "O preço registrado no carrinho é inválido.",
    "O valor total do pedido deve ser maior que zero.",
    "Informe uma chave de idempotência válida no cabeçalho Idempotency-Key.",
    "Uma variação do carrinho não está mais disponível.",
    "Um produto do carrinho não está mais disponível.",
    "Uma ou mais reservas não podem ser liberadas.",
  ];

  const businessErrors = [
    ...productBusinessErrors,
    ...categoryBusinessErrors,
    ...productCategoryBusinessErrors,
    ...collectionBusinessErrors,
    ...cartBusinessErrors,
  ];

  if (businessErrors.includes(error.message)) {
    res.status(400).json({
      status: false,
      message: error.message,
    });
    return;
  }

  // ==========================================
  // ERROS DINÂMICOS DE NEGÓCIO
  // ==========================================

  if (
    /^Estoque insuficiente para o SKU .+\.$/.test(error.message) ||
    /^Transição de status não permitida: .+ para .+\.$/.test(error.message) ||
    /^O número máximo de parcelas permitido é \d+\.$/.test(error.message)
  ) {
    res.status(409).json({
      status: false,
      message: error.message,
    });
    return;
  }

  // ==========================================
  // ERROS DO CLOUDINARY
  // ==========================================

  if (
    error.message.toLowerCase().includes("cloudinary") ||
    error.message.toLowerCase().includes("upload failed")
  ) {
    res.status(502).json({
      status: false,
      message: "Não foi possível enviar a imagem para o serviço de armazenamento.",
    });
    return;
  }

  // ==========================================
  // ERROS INESPERADOS
  // ==========================================

  res.status(500).json({
    status: false,
    message: "Erro interno do servidor.",
  });
}
