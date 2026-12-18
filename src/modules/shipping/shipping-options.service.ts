import { randomUUID } from "crypto";
import db from "../../config/database";

export type FreightOptionInput = {
  nome: string; modalidade: string; transportadora?: string | null;
  servico?: string | null; valor: number; prazo_dias?: number | null; ativo?: boolean;
};

export async function listFreightOptions(includeInactive = false) {
  const query = db("sh_opcoes_frete").whereNull("deleted_at");
  if (!includeInactive) query.where({ ativo: true });
  const rows = await query.orderBy("valor", "asc").select("id", "nome", "modalidade", "transportadora", "servico", "valor", "prazo_dias", "ativo", "created_at", "updated_at");
  return rows.map((row) => ({ ...row, valor: Number(row.valor) }));
}

export async function createFreightOption(input: FreightOptionInput) {
  const id = randomUUID();
  const now = new Date();
  await db("sh_opcoes_frete").insert({ id, nome: input.nome, modalidade: input.modalidade, transportadora: input.transportadora ?? null, servico: input.servico ?? null, valor: Number(input.valor.toFixed(2)), prazo_dias: input.prazo_dias ?? null, ativo: input.ativo ?? true, created_at: now, updated_at: now });
  return getFreightOptionById(id);
}

export async function getFreightOptionById(id: string) {
  const row = await db("sh_opcoes_frete").where({ id }).whereNull("deleted_at").first();
  if (!row) throw new Error("Opção de frete não encontrada.");
  return { ...row, valor: Number(row.valor) };
}

export async function updateFreightOption(id: string, input: Partial<FreightOptionInput>) {
  await getFreightOptionById(id);
  const definedInput = Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined));
  if (typeof definedInput.valor === "number") definedInput.valor = Number(definedInput.valor.toFixed(2));
  await db("sh_opcoes_frete").where({ id }).whereNull("deleted_at").update({ ...definedInput, updated_at: new Date() });
  return getFreightOptionById(id);
}

export async function deleteFreightOption(id: string) {
  await getFreightOptionById(id);
  await db("sh_opcoes_frete").where({ id }).whereNull("deleted_at").update({ ativo: false, deleted_at: new Date(), updated_at: new Date() });
}
