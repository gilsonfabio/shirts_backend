import type { Request, Response, NextFunction } from "express";

import { lookupCep } from "./addresses.cep.service";
import { lookupCepSchema } from "./addresses.validator";

export async function lookupCepController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const validation = lookupCepSchema.safeParse({
      cep: req.params.cep,
    });

    if (!validation.success) {
      res.status(422).json({
        success: false,
        message: "CEP inválido.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const endereco = await lookupCep(validation.data.cep);

    res.status(200).json({
      success: true,
      data: { endereco },
    });
  } catch (error) {
    next(error);
  }
}
