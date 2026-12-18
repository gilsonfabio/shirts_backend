import app from "./app";
import db from "./config/database";
import { env } from "./config/env";
import { processDueQueue } from "./modules/processing-queue/processing-queue.service";

const QUEUE_INTERVAL = 15_000;
const QUEUE_BATCH_SIZE = 25;
const QUEUE_ERROR_RETRY = 30_000;

async function startServer(): Promise<void> {
  try {
    await db.raw("SELECT 1");

    console.log("Banco de dados conectado com sucesso.");

    const server = app.listen(env.port, () => {
      console.log("====================================");
      console.log("             SHIRTS API");
      console.log("====================================");
      console.log(`Ambiente: ${env.nodeEnv}`);
      console.log(`Servidor: http://localhost:${env.port}`);
      console.log(`Health: http://localhost:${env.port}/api/health`);
      console.log("====================================");
    });

    let queueRun: Promise<void> | null = null;
    let shuttingDown = false;
    let nextQueueExecution = 0;

    async function runQueue(): Promise<void> {
      if (shuttingDown || queueRun) {
        return;
      }

      if (Date.now() < nextQueueExecution) {
        return;
      }

      queueRun = (async () => {
        try {
          const results = await processDueQueue(QUEUE_BATCH_SIZE);

          if (results.length > 0) {
            console.log(
              `[Fila] ${results.length} tarefa(s) processada(s).`
            );
          }

          nextQueueExecution = Date.now() + QUEUE_INTERVAL;
        } catch (error) {
          console.error(
            "[Fila] Falha ao processar tarefas:",
            error
          );

          // Evita tentativas contínuas quando o banco estiver indisponível.
          nextQueueExecution = Date.now() + QUEUE_ERROR_RETRY;
        }
      })().finally(() => {
        queueRun = null;
      });

      await queueRun;
    }

    // Executa a primeira verificação imediatamente.
    void runQueue();

    const queueInterval = setInterval(() => {
      void runQueue();
    }, 1000);

    async function shutdown(signal: string): Promise<void> {
      if (shuttingDown) {
        return;
      }

      shuttingDown = true;

      clearInterval(queueInterval);

      console.log(
        `Recebido ${signal}. Encerrando servidor...`
      );

      server.close(async (error) => {
        try {
          if (queueRun) {
            await queueRun;
          }

          await db.destroy();

          if (error) {
            console.error(
              "Erro ao encerrar servidor:",
              error
            );

            process.exitCode = 1;
            return;
          }

          console.log("Servidor e banco encerrados.");
        } catch (shutdownError) {
          console.error(
            "Erro durante o encerramento:",
            shutdownError
          );

          process.exitCode = 1;
        }
      });
    }

    process.on("SIGINT", () => {
      void shutdown("SIGINT");
    });

    process.on("SIGTERM", () => {
      void shutdown("SIGTERM");
    });

  } catch (error) {
    console.error(
      "Erro ao iniciar Shirts API:",
      error
    );

    await db.destroy();

    process.exitCode = 1;
  }
}

void startServer();
