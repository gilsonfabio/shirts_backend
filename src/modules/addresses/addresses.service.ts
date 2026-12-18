
import { randomUUID } from "crypto";

import db from "../../config/database";
import type {
  CreateAddressInput,
  UpdateAddressInput,
} from "./addresses.validator";

type AddressRecord = {
  id: string;
  usuario_id: string;
  identificacao: string;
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
  principal: boolean;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
};

async function lockUser(trx: typeof db, usuarioId: string): Promise<void> {
  const usuario = await trx("sh_usuarios")
    .select("id")
    .where({ id: usuarioId })
    .whereNull("deleted_at")
    .forUpdate()
    .first();

  if (!usuario) {
    throw new Error("Usuário não encontrado.");
  }
}

export async function getAddresses(
  usuarioId: string
): Promise<AddressRecord[]> {
  return db("sh_enderecos")
    .select("*")
    .where({ usuario_id: usuarioId })
    .whereNull("deleted_at")
    .orderBy("principal", "desc")
    .orderBy("created_at", "desc");
}

export async function getAddressById(
  usuarioId: string,
  enderecoId: string
): Promise<AddressRecord> {
  const endereco = await db("sh_enderecos")
    .select("*")
    .where({
      id: enderecoId,
      usuario_id: usuarioId,
    })
    .whereNull("deleted_at")
    .first();

  if (!endereco) {
    throw new Error("Endereço não encontrado.");
  }

  return endereco as AddressRecord;
}

export async function createAddress(
  usuarioId: string,
  data: CreateAddressInput
): Promise<AddressRecord> {
  return db.transaction(async (trx) => {
    await lockUser(trx as typeof db, usuarioId);

    if (data.principal) {
      await trx("sh_enderecos")
        .where({ usuario_id: usuarioId })
        .whereNull("deleted_at")
        .update({
          principal: false,
          updated_at: trx.fn.now(),
        });
    }

    const enderecoId = randomUUID();

    await trx("sh_enderecos").insert({
      id: enderecoId,
      usuario_id: usuarioId,
      identificacao: data.identificacao,
      destinatario: data.destinatario,
      telefone: data.telefone,
      cep: data.cep,
      estado: data.estado,
      cidade: data.cidade,
      bairro: data.bairro,
      logradouro: data.logradouro,
      numero: data.numero,
      complemento: data.complemento ?? null,
      referencia: data.referencia ?? null,
      principal: data.principal,
    });

    const endereco = await trx("sh_enderecos")
      .where({ id: enderecoId })
      .first();

    return endereco as AddressRecord;
  });
}

export async function updateAddress(
  usuarioId: string,
  enderecoId: string,
  data: UpdateAddressInput
): Promise<AddressRecord> {
  return db.transaction(async (trx) => {
    await lockUser(trx as typeof db, usuarioId);

    const endereco = await trx("sh_enderecos")
      .where({
        id: enderecoId,
        usuario_id: usuarioId,
      })
      .whereNull("deleted_at")
      .forUpdate()
      .first();

    if (!endereco) {
      throw new Error("Endereço não encontrado.");
    }

    await trx("sh_enderecos")
      .where({ id: enderecoId })
      .update({
        ...data,
        updated_at: trx.fn.now(),
      });

    const atualizado = await trx("sh_enderecos")
      .where({ id: enderecoId })
      .first();

    return atualizado as AddressRecord;
  });
}

export async function setPrimaryAddress(
  usuarioId: string,
  enderecoId: string
): Promise<AddressRecord> {
  return db.transaction(async (trx) => {
    await lockUser(trx as typeof db, usuarioId);

    const endereco = await trx("sh_enderecos")
      .where({
        id: enderecoId,
        usuario_id: usuarioId,
      })
      .whereNull("deleted_at")
      .first();

    if (!endereco) {
      throw new Error("Endereço não encontrado.");
    }

    await trx("sh_enderecos")
      .where({ usuario_id: usuarioId })
      .whereNull("deleted_at")
      .update({
        principal: false,
        updated_at: trx.fn.now(),
      });

    await trx("sh_enderecos")
      .where({ id: enderecoId })
      .update({
        principal: true,
        updated_at: trx.fn.now(),
      });

    const atualizado = await trx("sh_enderecos")
      .where({ id: enderecoId })
      .first();

    return atualizado as AddressRecord;
  });
}

export async function deleteAddress(
  usuarioId: string,
  enderecoId: string
): Promise<void> {
  await db.transaction(async (trx) => {
    await lockUser(trx as typeof db, usuarioId);

    const endereco = await trx("sh_enderecos")
      .where({
        id: enderecoId,
        usuario_id: usuarioId,
      })
      .whereNull("deleted_at")
      .forUpdate()
      .first();

    if (!endereco) {
      throw new Error("Endereço não encontrado.");
    }

    await trx("sh_enderecos")
      .where({ id: enderecoId })
      .update({
        principal: false,
        deleted_at: trx.fn.now(),
        updated_at: trx.fn.now(),
      });

    if (endereco.principal) {
      const proximoEndereco = await trx("sh_enderecos")
        .where({ usuario_id: usuarioId })
        .whereNull("deleted_at")
        .orderBy("created_at", "asc")
        .first();

      if (proximoEndereco) {
        await trx("sh_enderecos")
          .where({ id: proximoEndereco.id })
          .update({
            principal: true,
            updated_at: trx.fn.now(),
          });
      }
    }
  });
}
