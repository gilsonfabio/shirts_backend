
import type { Request, Response, NextFunction } from "express";

import {
  createAddress,
  deleteAddress,
  getAddressById,
  getAddresses,
  setPrimaryAddress,
  updateAddress,
} from "./addresses.service";

import {
  createAddressSchema,
  setPrimaryAddressSchema,
  updateAddressSchema,
} from "./addresses.validator";

function getUsuarioId(req: Request): string {
  if (!req.usuario?.id) {
    throw new Error("Usuário não autenticado.");
  }

  return req.usuario.id;
}

export async function listAddressesController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const usuarioId = getUsuarioId(req);

    const enderecos = await getAddresses(usuarioId);

    res.status(200).json({
      success: true,
      data: { enderecos },
    });
  } catch (error) {
    next(error);
  }
}

export async function getAddressController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const usuarioId = getUsuarioId(req);
    const enderecoId = req.params.id;

    const endereco = await getAddressById(usuarioId, enderecoId);

    res.status(200).json({
      success: true,
      data: { endereco },
    });
  } catch (error) {
    next(error);
  }
}

export async function createAddressController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const usuarioId = getUsuarioId(req);

    const validation = createAddressSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Dados do endereço inválidos.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const endereco = await createAddress(usuarioId, validation.data);

    res.status(201).json({
      success: true,
      message: "Endereço cadastrado com sucesso.",
      data: { endereco },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateAddressController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const usuarioId = getUsuarioId(req);
    const enderecoId = req.params.id;

    const validation = updateAddressSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Dados do endereço inválidos.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const endereco = await updateAddress(
      usuarioId,
      enderecoId,
      validation.data
    );

    res.status(200).json({
      success: true,
      message: "Endereço atualizado com sucesso.",
      data: { endereco },
    });
  } catch (error) {
    next(error);
  }
}

export async function setPrimaryAddressController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const usuarioId = getUsuarioId(req);
    const enderecoId = req.params.id;

    const validation = setPrimaryAddressSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "Dados inválidos para definir o endereço principal.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const endereco = await setPrimaryAddress(usuarioId, enderecoId);

    res.status(200).json({
      success: true,
      message: "Endereço principal atualizado com sucesso.",
      data: { endereco },
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteAddressController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const usuarioId = getUsuarioId(req);
    const enderecoId = req.params.id;

    await deleteAddress(usuarioId, enderecoId);

    res.status(200).json({
      success: true,
      message: "Endereço excluído com sucesso.",
    });
  } catch (error) {
    next(error);
  }
}
