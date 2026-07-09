import jwt from "jsonwebtoken";
import { getJwtConfig } from "../config/env.js";

export const signAuthToken = (user) => {
  const { secret, expiresIn } = getJwtConfig();

  return jwt.sign(
    {
      role: user.role,
    },
    secret,
    {
      subject: String(user.id),
      expiresIn,
    },
  );
};

export const verifyAuthToken = (token) => {
  const { secret } = getJwtConfig();
  return jwt.verify(token, secret);
};
