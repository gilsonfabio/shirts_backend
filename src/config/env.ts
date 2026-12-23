import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),

  PORT: z.coerce.number().int().min(1).max(65535).default(3333),

  DATABASE_CLIENT: z.literal("mysql2").default("mysql2"),
  DATABASE_HOST: z.string().min(1),
  DATABASE_PORT: z.coerce.number().int().min(1).max(65535).default(3306),
  DATABASE_NAME: z.string().min(1),
  DATABASE_USER: z.string().min(1),
  DATABASE_PASSWORD: z.string().default(""),

  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default("15m"),

  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_REFRESH_EXPIRES_IN: z.string().default("7h"),

  CORS_ORIGIN: z.string().default("http://localhost:3000"),

  NOTIFICATION_ENCRYPTION_KEY: z.string().optional(),

  CLOUDINARY_CLOUD_NAME: z.string().min(1),
  CLOUDINARY_API_KEY: z.string().min(1),
  CLOUDINARY_API_SECRET: z.string().min(1),
  CLOUDINARY_FOLDER: z.string().default("shirts/produtos"),
  CLOUDINARY_COLLECTIONS_FOLDER: z.string().default("shirts/colecoes"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(
    "Erro nas variáveis de ambiente:",
    z.treeifyError(parsed.error)
  );

  throw new Error("Configuração de ambiente inválida.");
}

export const env = {
  nodeEnv: parsed.data.NODE_ENV,
  port: parsed.data.PORT,

  database: {
    client: parsed.data.DATABASE_CLIENT,
    host: parsed.data.DATABASE_HOST,
    port: parsed.data.DATABASE_PORT,
    name: parsed.data.DATABASE_NAME,
    user: parsed.data.DATABASE_USER,
    password: parsed.data.DATABASE_PASSWORD,
  },

  jwt: {
    secret: parsed.data.JWT_SECRET,
    expiresIn: parsed.data.JWT_EXPIRES_IN,
    refreshSecret: parsed.data.JWT_REFRESH_SECRET,
    refreshExpiresIn: parsed.data.JWT_REFRESH_EXPIRES_IN,
  },

  cloudinary: {
    cloudName: parsed.data.CLOUDINARY_CLOUD_NAME,
    apiKey: parsed.data.CLOUDINARY_API_KEY,
    apiSecret: parsed.data.CLOUDINARY_API_SECRET,
    folder: parsed.data.CLOUDINARY_FOLDER,
    collectionsFolder: parsed.data.CLOUDINARY_COLLECTIONS_FOLDER,
  },

  corsOrigin: parsed.data.CORS_ORIGIN,

  notificationEncryptionKey:
    parsed.data.NOTIFICATION_ENCRYPTION_KEY,
};
