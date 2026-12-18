
import { randomUUID } from "crypto";

import db from "../../config/database";
import { expireOrderReservation } from "../reservations/reservations.service";

const WORKER_ID = randomUUID();

const LEASE_DURATION_MS = 2 * 60 * 1000;
const HEARTBEAT_INTERVAL_MS = 30 * 1000;

const MAX_DATABASE_RETRIES = 3;
const DATABASE_RETRY_DELAY = 2000;

const TRANSIENT_DATABASE_ERRORS = [
  "PROTOCOL_CONNECTION_LOST",
  "ECONNRESET",
  "ECONNREFUSED",
  "ETIMEDOUT",
  "EPIPE",
  "PROTOCOL_ENQUEUE_AFTER_FATAL_ERROR",
  "PROTOCOL_ENQUEUE_AFTER_QUIT",
  "ER_SERVER_SHUTDOWN",
  "ER_CON_COUNT_ERROR",
];

class LeaseLostError extends Error {
  constructor() {
    super("O worker perdeu a propriedade desta tarefa.");
    this.name = "LeaseLostError";
  }
}

class JobRescheduleError extends Error {
  constructor(public readonly executarEm: Date) {
    super("A tarefa foi reagendada para o vencimento da reserva.");
    this.name = "JobRescheduleError";
  }
}

function isTransientDatabaseError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }

  const dbError = error as {
    code?: string;
    fatal?: boolean;
  };

  return (
    TRANSIENT_DATABASE_ERRORS.includes(dbError.code || "") ||
    dbError.fatal === true
  );
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Erro desconhecido.";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function retryDatabaseOperation<T>(
  operation: () => Promise<T>,
  description: string
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_DATABASE_RETRIES; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;

      if (
        !isTransientDatabaseError(error) ||
        attempt === MAX_DATABASE_RETRIES
      ) {
        throw error;
      }

      const delay = DATABASE_RETRY_DELAY * attempt;

      console.warn(
        `[Fila] Falha temporária ao ${description}. ` +
          `Tentativa ${attempt}/${MAX_DATABASE_RETRIES}.`
      );

      await sleep(delay);
    }
  }

  throw lastError;
}

/**
 * Recupera tarefas cujo lease expirou.
 */
async function recoverInterruptedJobs(): Promise<void> {
  const now = new Date();

  const staleBefore = new Date(
    now.getTime() - 10 * 60 * 1000
  );

  await retryDatabaseOperation(
    () =>
      db("sh_processamento_fila")
        .where("status", "PROCESSANDO")
        .where(function () {
          this.where("lease_expires_at", "<=", now)
            .orWhere(function () {
              this.whereNull("lease_expires_at")
                .where("iniciado_em", "<=", staleBefore);
            });
        })
        .update({
          status: "PENDENTE",
          executar_em: now,
          iniciado_em: null,
          worker_id: null,
          lease_expires_at: null,
          ultimo_erro: "Tarefa recuperada após expiração do lease.",
          updated_at: now,
        }),
    "recuperar tarefas interrompidas"
  );
}

/**
 * Busca tarefas disponíveis.
 */
async function getPendingJobs(limit: number) {
  return retryDatabaseOperation(
    () =>
      db("sh_processamento_fila")
        .where("status", "PENDENTE")
        .where("executar_em", "<=", new Date())
        .orderBy("executar_em", "asc")
        .limit(limit),
    "buscar tarefas pendentes"
  );
}

/**
 * Reivindica uma tarefa exclusivamente para este worker.
 */
async function claimJob(job: any): Promise<boolean> {
  const now = new Date();

  const leaseExpiresAt = new Date(
    now.getTime() + LEASE_DURATION_MS
  );

  const claimed = await retryDatabaseOperation(
    () =>
      db("sh_processamento_fila")
        .where({
          id: job.id,
          status: "PENDENTE",
        })
        .update({
          status: "PROCESSANDO",
          iniciado_em: now,
          worker_id: WORKER_ID,
          lease_expires_at: leaseExpiresAt,
          tentativas: Number(job.tentativas || 0) + 1,
          updated_at: now,
        }),
    `reivindicar tarefa ${job.id}`
  );

  return Number(claimed) > 0;
}

/**
 * Renova o lease enquanto a tarefa estiver em execução.
 */
async function renewLease(id: string): Promise<boolean> {
  const now = new Date();

  const updated = await retryDatabaseOperation(
    () =>
      db("sh_processamento_fila")
        .where({
          id,
          status: "PROCESSANDO",
          worker_id: WORKER_ID,
        })
        .update({
          lease_expires_at: new Date(
            now.getTime() + LEASE_DURATION_MS
          ),
          updated_at: now,
        }),
    `renovar lease da tarefa ${id}`
  );

  return Number(updated) > 0;
}

/**
 * Executa a tarefa conforme seu tipo.
 */

async function executeJob(job: any): Promise<void> {
  const payload =
    typeof job.payload === "string"
      ? JSON.parse(job.payload)
      : job.payload;

  switch (job.tipo) {
    case "EXPIRAR_RESERVA_PEDIDO": {
      if (!payload?.pedido_id) {
        throw new Error("Tarefa de expiração sem pedido_id.");
      }

      const expiration = await expireOrderReservation(
        payload.pedido_id
      );

      if (expiration.motivo === "AINDA_NO_PRAZO") {
        if (
          !("executar_em" in expiration) ||
          !expiration.executar_em
        ) {
          throw new Error(
            `Prazo de pagamento não retornado para o pedido ${payload.pedido_id}.`
          );
        }

        throw new JobRescheduleError(expiration.executar_em);
      }

      return;
    }

    default:
      throw new Error(
        `Tipo de tarefa não implementado: ${job.tipo}`
      );
  }
}

/**
 * Conclui a tarefa somente se ela ainda pertencer
 * ao worker que a executou.
 */
async function completeJob(id: string): Promise<void> {
  const now = new Date();

  const updated = await retryDatabaseOperation(
    () =>
      db("sh_processamento_fila")
        .where({
          id,
          status: "PROCESSANDO",
          worker_id: WORKER_ID,
        })
        .update({
          status: "CONCLUIDO",
          concluido_em: now,
          iniciado_em: null,
          worker_id: null,
          lease_expires_at: null,
          ultimo_erro: null,
          updated_at: now,
        }),
    `concluir tarefa ${id}`
  );

  if (Number(updated) === 0) {
    throw new LeaseLostError();
  }
}

/**
 * Reagenda a tarefa para o vencimento da reserva,
 * sem consumir uma tentativa.
 */
async function rescheduleJobWithoutAttempt(
  job: any,
  executarEm: Date
): Promise<void> {
  const now = new Date();

  const updated = await retryDatabaseOperation(
    () =>
      db("sh_processamento_fila")
        .where({
          id: job.id,
          status: "PROCESSANDO",
          worker_id: WORKER_ID,
        })
        .update({
          status: "PENDENTE",
          executar_em: executarEm,

          // Restaura o valor anterior à reivindicação.
          tentativas: Number(job.tentativas || 0),

          iniciado_em: null,
          worker_id: null,
          lease_expires_at: null,
          ultimo_erro: null,
          updated_at: now,
        }),
    `reagendar tarefa ${job.id}`
  );

  if (Number(updated) === 0) {
    throw new LeaseLostError();
  }
}

/**
 * Registra falha e reagenda a tarefa.
 */
async function handleJobFailure(
  job: any,
  error: unknown
): Promise<"REAGENDADO" | "FALHOU"> {
  // claimJob já incrementou a tentativa.
  const attempts = Number(job.tentativas || 0) + 1;
  const maxAttempts = Number(job.max_tentativas || 5);

  const failed = attempts >= maxAttempts;

  const now = new Date();

  const delayMinutes = Math.min(
    60,
    2 ** Math.min(attempts, 6)
  );

  const updated = await retryDatabaseOperation(
    () =>
      db("sh_processamento_fila")
        .where({
          id: job.id,
          status: "PROCESSANDO",
          worker_id: WORKER_ID,
        })
        .update({
          status: failed ? "FALHOU" : "PENDENTE",
          executar_em: failed
            ? now
            : new Date(
                now.getTime() + delayMinutes * 60_000
              ),
          iniciado_em: null,
          worker_id: null,
          lease_expires_at: null,
          ultimo_erro: getErrorMessage(error),
          updated_at: now,
        }),
    `registrar falha da tarefa ${job.id}`
  );

  if (Number(updated) === 0) {
    throw new LeaseLostError();
  }

  return failed ? "FALHOU" : "REAGENDADO";
}

/**
 * Executa uma tarefa com renovação automática do lease.
 *
 * Se a renovação falhar, o worker considera o lease
 * incerto e não conclui a tarefa.
 */
async function processJob(job: any): Promise<string> {
  let heartbeatRunning: Promise<void> | null = null;
  let leaseLost = false;

  const runHeartbeat = (): void => {
    if (heartbeatRunning || leaseLost) {
      return;
    }

    heartbeatRunning = renewLease(job.id)
      .then((renewed) => {
        if (!renewed) {
          leaseLost = true;

          console.error(
            `[Fila] O worker perdeu o lease da tarefa ${job.id}.`
          );
        }
      })
      .catch((error) => {
        leaseLost = true;

        console.error(
          `[Fila] Não foi possível confirmar a renovação do lease da tarefa ${job.id}:`,
          error
        );
      })
      .finally(() => {
        heartbeatRunning = null;
      });
  };

  const heartbeat = setInterval(
    runHeartbeat,
    HEARTBEAT_INTERVAL_MS
  );

  try {
    await executeJob(job);

    clearInterval(heartbeat);

    // Aguarda uma eventual renovação que ainda esteja em andamento.
    if (heartbeatRunning) {
      await heartbeatRunning;
    }

    if (leaseLost) {
      throw new LeaseLostError();
    }

    await completeJob(job.id);

    return "CONCLUIDO";
  } finally {
    clearInterval(heartbeat);

    if (heartbeatRunning) {
      await heartbeatRunning;
    }
  }
}

/**
 * Processa tarefas pendentes.
 */
export async function processDueQueue(limit = 20) {
  await recoverInterruptedJobs();

  const jobs = await getPendingJobs(limit);

  const results: Array<{
    id: string;
    status: string;
    error?: string;
  }> = [];

  for (const job of jobs) {
    const claimed = await claimJob(job);

    if (!claimed) {
      continue;
    }

    try {
      const status = await processJob(job);

      results.push({
        id: job.id,
        status,
      });
    } catch (error) {
      if (error instanceof LeaseLostError) {
        console.warn(
          `[Fila] Tarefa ${job.id} não foi alterada porque o worker perdeu ou não conseguiu confirmar o lease.`
        );

        results.push({
          id: job.id,
          status: "LEASE_PERDIDO",
        });

        continue;
      }

      if (error instanceof JobRescheduleError) {
        try {
          await rescheduleJobWithoutAttempt(
            job,
            error.executarEm
          );

          results.push({
            id: job.id,
            status: "AGUARDANDO_VENCIMENTO",
          });

          console.info(
            `[Fila] Tarefa ${job.id} reagendada para ${error.executarEm.toISOString()}.`
          );
        } catch (updateError) {
          if (updateError instanceof LeaseLostError) {
            results.push({
              id: job.id,
              status: "LEASE_PERDIDO",
            });

            continue;
          }

          throw updateError;
        }

        continue;
      }

      if (isTransientDatabaseError(error)) {
        console.error(
          `[Fila] Falha de conexão durante a tarefa ${job.id}.`,
          error
        );

        throw error;
      }

      try {
        const status = await handleJobFailure(job, error);

        results.push({
          id: job.id,
          status,
          error: getErrorMessage(error),
        });

        console.error(
          `[Fila] Tarefa ${job.id}: ${status}.`,
          getErrorMessage(error)
        );
      } catch (updateError) {
        if (updateError instanceof LeaseLostError) {
          results.push({
            id: job.id,
            status: "LEASE_PERDIDO",
          });

          continue;
        }

        throw updateError;
      }
    }
  }

  return results;
}

/**
 * Reprocessamento manual de tarefas que falharam.
 */
export async function requeueFailedJob(id: string) {
  const job = await retryDatabaseOperation(
    () =>
      db("sh_processamento_fila")
        .where({ id })
        .first(),
    `consultar tarefa ${id}`
  );

  if (!job) {
    throw new Error("Tarefa da fila não encontrada.");
  }

  if (job.status !== "FALHOU") {
    throw new Error(
      "Somente tarefas com falha podem ser reprocessadas manualmente."
    );
  }

  await retryDatabaseOperation(
    () =>
      db("sh_processamento_fila")
        .where({
          id,
          status: "FALHOU",
        })
        .update({
          status: "PENDENTE",
          tentativas: 0,
          executar_em: new Date(),
          iniciado_em: null,
          concluido_em: null,
          worker_id: null,
          lease_expires_at: null,
          ultimo_erro: null,
          updated_at: new Date(),
        }),
    `reagendar tarefa ${id}`
  );

  return retryDatabaseOperation(
    () =>
      db("sh_processamento_fila")
        .where({ id })
        .first(),
    `consultar tarefa reagendada ${id}`
  );
}
