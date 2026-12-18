
import { Router } from "express";

import { authMiddleware } from "../../middlewares/auth.middleware";

import {
  createAddressController,
  deleteAddressController,
  getAddressController,
  listAddressesController,
  setPrimaryAddressController,
  updateAddressController,
} from "./addresses.controller";

import { lookupCepController } from "./addresses.cep.controller";

const router = Router();

// Todas as rotas exigem autenticação.
router.use(authMiddleware);

// Listar endereços do usuário autenticado.
router.get("/", listAddressesController);

// Buscar endereço específico.
router.get("/:id", getAddressController);

// Cadastrar endereço.
router.post("/", createAddressController);

// Definir endereço principal.
router.patch("/:id/primary", setPrimaryAddressController);

// Atualizar endereço.
router.patch("/:id", updateAddressController);

// Excluir endereço (soft delete).
router.delete("/:id", deleteAddressController);

// Consultar endereço pelo CEP.
router.get("/cep/:cep", lookupCepController);

export default router;
