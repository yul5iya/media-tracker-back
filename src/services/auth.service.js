import bcrypt from "bcrypt";
import { prisma } from "../lib/prisma.js";
import { HttpError } from "../utils/httpError.js";
import { signAuthToken } from "../utils/jwt.js";
import { publicUserSelect, toPublicUser } from "../utils/user.js";

const BCRYPT_SALT_ROUNDS = 10;
const INVALID_CREDENTIALS_MESSAGE = "Invalid email or password";

export const registerUser = async ({ name, email, password }) => {
  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existingUser) {
    throw new HttpError(409, "Email is already in use");
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

  try {
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: "USER",
        status: "ACTIVE",
      },
      select: publicUserSelect,
    });

    return {
      user: toPublicUser(user),
      token: signAuthToken(user),
    };
  } catch (error) {
    if (error.code === "P2002") {
      throw new HttpError(409, "Email is already in use");
    }

    throw error;
  }
};

export const loginUser = async ({ email, password }) => {
  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    throw new HttpError(401, INVALID_CREDENTIALS_MESSAGE);
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);

  if (!passwordMatches) {
    throw new HttpError(401, INVALID_CREDENTIALS_MESSAGE);
  }

  if (user.status === "BLOCKED") {
    throw new HttpError(403, "User is blocked");
  }

  const publicUser = toPublicUser(user);

  return {
    user: publicUser,
    token: signAuthToken(publicUser),
  };
};
