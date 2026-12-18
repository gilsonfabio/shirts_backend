import { Router } from "express";

import { authMiddleware } from "../../middlewares/auth.middleware";

import {
  getCartController,
  addCartItemController,
  updateCartItemController,
  removeCartItemController,
  clearCartController,
} from "./cart.controller";

const router = Router();

// Todas as rotas exigem autenticação
router.use(authMiddleware);

// Consultar carrinho
router.get("/", getCartController);

// Adicionar item
router.post("/items", addCartItemController);

// Atualizar quantidade
router.patch("/items/:itemId", updateCartItemController);

// Remover item
router.delete("/items/:itemId", removeCartItemController);

// Limpar carrinho
router.delete("/", clearCartController);

export default router;
