import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";

import { env } from "./config/env";
import routes from "./routes";
import { errorMiddleware } from "./middlewares/error.middleware";

const app = express();

// Segurança HTTP
app.use(helmet());

// CORS
app.use(
  cors({
    origin: env.corsOrigin,
    credentials: true,
  })
);

// Processamento de requisições
app.use(express.json({ limit: "1mb" }));

app.use(
  express.urlencoded({
    extended: true,
  })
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
