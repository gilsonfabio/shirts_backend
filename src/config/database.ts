
import knex from "knex";

import databaseConfig from "./database.config";
import { env } from "./env";

const config = databaseConfig[env.nodeEnv];

if (!config) {
  throw new Error(
    `Configuração do banco não encontrada para: ${env.nodeEnv}`
  );
}

const db = knex({
  ...config,

  pool: {
    min: 0,
    max: 3,

    acquireTimeoutMillis: 30000,
    createTimeoutMillis: 20000,
    idleTimeoutMillis: 10000,
    reapIntervalMillis: 1000,

    propagateCreateError: false,

    ...(config.pool || {}),
  },
});

export default db;
