import type { SignOptions } from "jsonwebtoken";
import type { StringValue } from "ms";

import { env } from "./env";

type JwtExpiration = NonNullable<SignOptions["expiresIn"]>;

export const jwtConfig = {
  accessToken: {
    secret: env.jwt.secret,
    expiresIn: env.jwt.expiresIn as StringValue,
    algorithm: "HS256",
  },

  refreshToken: {
    secret: env.jwt.refreshSecret,
    expiresIn: env.jwt.refreshExpiresIn as StringValue,
    algorithm: "HS256",
  },
} satisfies {
  accessToken: {
    secret: string;
    expiresIn: JwtExpiration;
    algorithm: "HS256";
  };

  refreshToken: {
    secret: string;
    expiresIn: JwtExpiration;
    algorithm: "HS256";
  };
};
