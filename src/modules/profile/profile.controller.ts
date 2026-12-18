
import type { RequestHandler } from "express";

import profileService from "./profile.service";
import { updateProfileSchema } from "./profile.validator";

import { changePasswordSchema } from "./profile.validator";
import { deleteAccountSchema } from "./profile.validator";

/**
 * Consultar perfil autenticado
 */
export const getProfileController: RequestHandler = async (
  req,
  res,
  next
) => {
  try {
    const usuarioId = req.usuario?.id;

    if (!usuarioId) {
      res.status(401).json({
        success: false,
        message: "Usuário não autenticado.",
      });
      return;
    }

    const usuario = await profileService.getProfile(usuarioId);

    res.status(200).json({
      success: true,
      data: {
        usuario,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Atualizar perfil autenticado
 */
export const updateProfileController: RequestHandler = async (
  req,
  res,
  next
) => {
  try {
    const usuarioId = req.usuario?.id;

    if (!usuarioId) {
      res.status(401).json({
        success: false,
        message: "Usuário não autenticado.",
      });
      return;
    }

    const validation = updateProfileSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Dados inválidos.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const usuario = await profileService.updateProfile(
      usuarioId,
      validation.data
    );

    res.status(200).json({
      success: true,
      message: "Perfil atualizado com sucesso.",
      data: {
        usuario,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Alterar senha do usuário autenticado
 */

export const changePasswordController: RequestHandler = async (
  req,
  res,
  next
) => {
  try {
    const usuarioId = req.usuario?.id;

    if (!usuarioId) {
      res.status(401).json({
        success: false,
        message: "Usuário não autenticado.",
      });
      return;
    }

    const validation = changePasswordSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Dados inválidos.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    await profileService.changePassword(
      usuarioId,
      validation.data
    );

    res.status(200).json({
      success: true,
      message:
        "Senha alterada com sucesso. Faça login novamente.",
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Excluir logicamente a conta do usuário autenticado
*/

export const deleteAccountController: RequestHandler = async (
  req,
  res,
  next
) => {
  try {
    const usuarioId = req.usuario?.id;

    if (!usuarioId) {
      res.status(401).json({
        success: false,
        message: "Usuário não autenticado.",
      });
      return;
    }

    const validation = deleteAccountSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Dados inválidos.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    await profileService.deleteAccount(
      usuarioId,
      validation.data
    );

    res.status(200).json({
      success: true,
      message: "Conta excluída com sucesso.",
    });
  } catch (error) {
    next(error);
  }
};
