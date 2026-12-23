
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import cookieParser from "cookie-parser";

import { env } from "./config/env";
import routes from "./routes";
import { errorMiddleware } from "./middlewares/error.middleware";

const app = express();

const allowedOrigins = env.corsOrigin
  .split(",")
  .map((item) => item.trim())
  .filter(Boolean);

const ADMIN_ACCESS_COOKIE = "shirts_admin_access";

const safeMethods = ["GET", "HEAD", "OPTIONS"];

// Segurança HTTP
app.use(helmet());

// CORS
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error("Origem não permitida pelo CORS."));
    },
    credentials: true,
  }),
);

app.use(cookieParser());

// Proteção CSRF para autenticação administrativa
app.use((req, res, next) => {
  const origin = req.get("origin");

  const isAdminAuthRoute =
    req.path.startsWith("/api/auth/admin/");

  const hasAdminCookie =
    typeof req.cookies?.[ADMIN_ACCESS_COOKIE] === "string" &&
    Boolean(req.cookies[ADMIN_ACCESS_COOKIE]);

  const isUnsafeMethod = !safeMethods.includes(req.method);

  const requiresOriginValidation =
    isAdminAuthRoute ||
    (hasAdminCookie && isUnsafeMethod);

  if (
    requiresOriginValidation &&
    (!origin || !allowedOrigins.includes(origin))
  ) {
    res.status(403).json({
      success: false,
      message: "Origem não autorizada para esta operação.",
    });
    return;
  }

  next();
});

// Processamento de requisições
app.use(express.json({ limit: "1mb" }));

app.use(
  express.urlencoded({
    extended: true,
  }),
);

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    status: false,
    message: "Muitas requisições. Tente novamente mais tarde.",
  },
});

app.use("/api", limiter);

// Rotas
app.use("/api", routes);

// Rota não encontrada
app.use((_req, res) => {
  res.status(404).json({
    status: false,
    message: "Rota não encontrada.",
  });
});

// Tratamento global de erros
app.use(errorMiddleware);

export default app;
