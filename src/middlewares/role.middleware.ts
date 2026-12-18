import type { RequestHandler } from "express";

type UserRole = "CLIENTE" | "ADMIN" | "VENDEDOR";

export const authorizeRoles = (
  ...roles: UserRole[]
): RequestHandler => {
  return (req, res, next) => {
    if (!req.usuario) {
      res.status(401).json({
        status: false,
        message: "Não autenticado.",
      });
      return;
    }

    if (!roles.includes(req.usuario.tipo as UserRole)) {
      res.status(403).json({
        status: false,
        message: "Você não tem permissão para acessar este recurso.",
      });
      return;
    }

    next();
  };
};