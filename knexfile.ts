import dotenv from "dotenv";
import path from "path";
import type { Knex } from "knex";
import databaseConfig from "./src/config/database.config";

dotenv.config();

const config: Record<string, Knex.Config> = {
  development: {
    client: "mysql2",
    connection: {
      host: process.env.DATABASE_HOST,
      port: Number(process.env.DATABASE_PORT || 3306),
      user: process.env.DATABASE_USER,
      password: process.env.DATABASE_PASSWORD || "",
      database: process.env.DATABASE_NAME,
      charset: "utf8mb4",
      timezone: "Z",
    },
    pool: {
      min: 0,
      max: 10,
    },
    migrations: {
      directory: path.join(__dirname, "src/database/migrations"),
      tableName: "shirts_knex_migrations",
      extension: "ts",
    },
    acquireConnectionTimeout: 10000,
  },
};

export default databaseConfig;
