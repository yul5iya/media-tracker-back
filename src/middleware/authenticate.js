import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma.js";
import { HttpError } from "../utils/httpError.js";
import { verifyAuthToken } from "../utils/jwt.js";
import { publicUserSelect, toPublicUser } from "../utils/user.js";

export const authenticate = async (req, _res, next) => {
  try {
    const authorization = req.get("Authorization");

    if (!authorization) {
      next(new HttpError(401, "Authentication token is required"));
      return;
    }

    const [scheme, token, extra] = authorization.split(" ");

    if (scheme !== "Bearer" || !token || extra) {
      next(new HttpError(401, "Invalid authentication token"));
      return;
    }

    const payload = verifyAuthToken(token);
    const userId = Number(payload.sub);

    if (!Number.isInteger(userId) || userId < 1) {
      next(new HttpError(401, "Invalid authentication token"));
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: publicUserSelect,
    });

    if (!user) {
      next(new HttpError(401, "Invalid authentication token"));
      return;
    }

    if (user.status === "BLOCKED") {
      next(new HttpError(403, "User is blocked"));
      return;
    }

    req.user = toPublicUser(user);
    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      next(new HttpError(401, "Authentication token has expired"));
      return;
    }

    if (error instanceof jwt.JsonWebTokenError) {
      next(new HttpError(401, "Invalid authentication token"));
      return;
    }

    next(error);
  }
};
