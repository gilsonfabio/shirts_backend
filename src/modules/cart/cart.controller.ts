
import type { Request, Response, NextFunction } from "express";

import {
  addCartItemSchema,
  updateCartItemSchema,
  cartItemParamsSchema,
} from "./cart.validator";

import {
  getCart,
  addCartItem,
  updateCartItem,
  removeCartItem,
  clearCart,
} from "./cart.service";

// ======================================================
// CONSULTAR CARRINHO
// ======================================================

export async function getCartController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.usuario) {
      res.status(401).json({
        success: false,
        message: "Não autenticado.",
      });
      return;
    }

    const cart = await getCart(req.usuario.id);

    res.status(200).json({
      success: true,
      data: { carrinho: cart },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// ADICIONAR ITEM AO CARRINHO
// ======================================================

export async function addCartItemController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.usuario) {
      res.status(401).json({
        success: false,
        message: "Não autenticado.",
      });
      return;
    }

    const validation = addCartItemSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Dados para adicionar item ao carrinho inválidos.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const cart = await addCartItem(
      req.usuario.id,
      validation.data,
    );

    res.status(200).json({
      success: true,
      data: { carrinho: cart },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// ATUALIZAR QUANTIDADE DO ITEM
// ======================================================

export async function updateCartItemController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.usuario) {
      res.status(401).json({
        success: false,
        message: "Não autenticado.",
      });
      return;
    }

    const paramsValidation = cartItemParamsSchema.safeParse({
      itemId: req.params.itemId,
    });

    if (!paramsValidation.success) {
      res.status(422).json({
        success: false,
        message: "Identificador do item inválido.",
        errors: paramsValidation.error.flatten().fieldErrors,
      });
      return;
    }

    const bodyValidation = updateCartItemSchema.safeParse(req.body);

    if (!bodyValidation.success) {
      res.status(422).json({
        success: false,
        message: "Dados para atualização do item inválidos.",
        errors: bodyValidation.error.flatten().fieldErrors,
      });
      return;
    }

    const cart = await updateCartItem(
      req.usuario.id,
      paramsValidation.data.itemId,
      bodyValidation.data,
    );

    res.status(200).json({
      success: true,
      data: { carrinho: cart },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// REMOVER ITEM DO CARRINHO
// ======================================================

export async function removeCartItemController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.usuario) {
      res.status(401).json({
        success: false,
        message: "Não autenticado.",
      });
      return;
    }

    const validation = cartItemParamsSchema.safeParse({
      itemId: req.params.itemId,
    });

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Identificador do item inválido.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const cart = await removeCartItem(
      req.usuario.id,
      validation.data.itemId,
    );

    res.status(200).json({
      success: true,
      data: { carrinho: cart },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================================
// LIMPAR CARRINHO
// ======================================================

export async function clearCartController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.usuario) {
      res.status(401).json({
        success: false,
        message: "Não autenticado.",
      });
      return;
    }

    const cart = await clearCart(req.usuario.id);

    res.status(200).json({
      success: true,
      data: { carrinho: cart },
    });
  } catch (error) {
    next(error);
  }
}
