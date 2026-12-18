export interface AuthenticatedUser {
  id: string;
  nome: string;
  email: string;
  tipo: string;
  status: string;
}

declare global {
  namespace Express {
    interface Request {
      usuario?: AuthenticatedUser;
    }
  }
}

export {};