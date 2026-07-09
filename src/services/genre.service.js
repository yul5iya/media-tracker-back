import { prisma } from "../lib/prisma.js";

export const getGenres = async () => {
  return prisma.genre.findMany({
    orderBy: {
      name: "asc",
    },
    select: {
      id: true,
      name: true,
    },
  });
};
