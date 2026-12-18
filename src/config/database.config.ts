
import type { Knex } from "knex";
import { env } from "./env";

const databaseConfig: Record<string, Knex.Config> = {
  development: {
    client: env.database.client,
    connection: {
      host: env.database.host,
      port: env.database.port,
      user: env.database.user,
      password: env.database.password,
      database: env.database.name,
      charset: "utf8mb4",
      timezone: "Z",

      // Conexão com MySQL remoto
      connectTimeout: 20000,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
    },
    pool: {
      min: 0,
      max: 3,
    },
    migrations: {
      directory: "./src/database/migrations",
      tableName: "shirts_knex_migrations",
      extension: "ts",
    },
    acquireConnectionTimeout: 30000,
  },

  test: {
    client: env.database.client,
    connection: {
      host: env.database.host,
      port: env.database.port,
      user: env.database.user,
      password: env.database.password,
      database: env.database.name,
      charset: "utf8mb4",
      timezone: "Z",

      connectTimeout: 20000,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
    },
    pool: {
      min: 0,
      max: 3,
    },
    migrations: {
      directory: "./src/database/migrations",
      tableName: "shirts_knex_migrations",
      extension: "ts",
    },
    acquireConnectionTimeout: 30000,
  },

  production: {
    client: env.database.client,
    connection: {
      host: env.database.host,
      port: env.database.port,
      user: env.database.user,
      password: env.database.password,
      database: env.database.name,
      charset: "utf8mb4",
      timezone: "Z",

      connectTimeout: 20000,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
    },
    pool: {
      min: 0,
      max: 3,
    },
    migrations: {
      directory: "./dist/database/migrations",
      tableName: "shirts_knex_migrations",
      extension: "js",
    },
    acquireConnectionTimeout: 30000,
  },
};

export default databaseConfig;
