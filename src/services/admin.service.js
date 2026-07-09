import { prisma } from "../lib/prisma.js";
import { HttpError, notFound } from "../utils/httpError.js";

const userSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { mediaItems: true } },
};

const roundStat = (value) => Math.round(value * 100) / 100;

const mapAdminUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  status: user.status,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
  mediaItemsCount: user._count?.mediaItems ?? 0,
});

const mapAdminGenre = (genre) => ({
  id: genre.id,
  name: genre.name,
  mediaItemsCount: genre._count?.mediaItems ?? 0,
});

const buildUserWhere = ({ search, role, status }) => ({
  ...(search
    ? {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { email: { contains: search, mode: "insensitive" } },
        ],
      }
    : {}),
  ...(role ? { role } : {}),
  ...(status ? { status } : {}),
});

const ensureCanRemoveActiveAdmin = async (targetUserId) => {
  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { role: true, status: true },
  });

  if (!target) {
    throw notFound("User not found");
  }

  if (target.role === "ADMIN" && target.status === "ACTIVE") {
    const activeAdminsCount = await prisma.user.count({
      where: { role: "ADMIN", status: "ACTIVE" },
    });

    if (activeAdminsCount <= 1) {
      throw new HttpError(400, "Cannot leave the system without an active administrator");
    }
  }
};

export const listAdminUsers = async (query) => {
  const where = buildUserWhere(query);
  const skip = (query.page - 1) * query.limit;

  const [items, totalItems] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      select: userSelect,
      orderBy: [{ [query.sortBy]: query.sortOrder }, { id: "asc" }],
      skip,
      take: query.limit,
    }),
    prisma.user.count({ where }),
  ]);

  return {
    items: items.map(mapAdminUser),
    pagination: {
      page: query.page,
      limit: query.limit,
      totalItems,
      totalPages: Math.ceil(totalItems / query.limit),
    },
  };
};

export const getAdminUserDetails = async (id) => {
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      ...userSelect,
      mediaItems: {
        select: {
          status: true,
          type: true,
        },
      },
    },
  });

  if (!user) {
    throw notFound("User not found");
  }

  return {
    ...mapAdminUser(user),
    mediaByStatus: {
      planned: user.mediaItems.filter((item) => item.status === "PLANNED").length,
      inProgress: user.mediaItems.filter((item) => item.status === "IN_PROGRESS").length,
      completed: user.mediaItems.filter((item) => item.status === "COMPLETED").length,
      dropped: user.mediaItems.filter((item) => item.status === "DROPPED").length,
    },
    mediaByType: {
      movies: user.mediaItems.filter((item) => item.type === "MOVIE").length,
      series: user.mediaItems.filter((item) => item.type === "SERIES").length,
      books: user.mediaItems.filter((item) => item.type === "BOOK").length,
    },
  };
};

export const updateUserStatus = async (adminUserId, targetUserId, status) => {
  if (adminUserId === targetUserId && status === "BLOCKED") {
    throw new HttpError(400, "Cannot block yourself");
  }

  if (status === "BLOCKED") {
    await ensureCanRemoveActiveAdmin(targetUserId);
  }

  const user = await prisma.user.update({
    where: { id: targetUserId },
    data: { status },
    select: userSelect,
  }).catch((error) => {
    if (error.code === "P2025") throw notFound("User not found");
    throw error;
  });

  return mapAdminUser(user);
};

export const updateUserRole = async (adminUserId, targetUserId, role) => {
  if (adminUserId === targetUserId && role !== "ADMIN") {
    throw new HttpError(400, "Cannot downgrade your own role");
  }

  if (role !== "ADMIN") {
    await ensureCanRemoveActiveAdmin(targetUserId);
  }

  const user = await prisma.user.update({
    where: { id: targetUserId },
    data: { role },
    select: userSelect,
  }).catch((error) => {
    if (error.code === "P2025") throw notFound("User not found");
    throw error;
  });

  return mapAdminUser(user);
};

export const listAdminGenres = async (query) => {
  const where = query.search ? { name: { contains: query.search, mode: "insensitive" } } : {};
  const skip = (query.page - 1) * query.limit;
  const orderBy =
    query.sortBy === "mediaItemsCount"
      ? [{ mediaItems: { _count: query.sortOrder } }, { id: "asc" }]
      : [{ [query.sortBy]: query.sortOrder }, { id: "asc" }];

  const [items, totalItems] = await prisma.$transaction([
    prisma.genre.findMany({
      where,
      include: { _count: { select: { mediaItems: true } } },
      orderBy,
      skip,
      take: query.limit,
    }),
    prisma.genre.count({ where }),
  ]);

  return {
    items: items.map(mapAdminGenre),
    pagination: {
      page: query.page,
      limit: query.limit,
      totalItems,
      totalPages: Math.ceil(totalItems / query.limit),
    },
  };
};

const ensureGenreNameAvailable = async (name, currentGenreId = null) => {
  const existing = await prisma.genre.findFirst({
    where: { name: { equals: name, mode: "insensitive" } },
    select: { id: true },
  });

  if (existing && existing.id !== currentGenreId) {
    throw new HttpError(409, "Genre name is already in use");
  }
};

export const createAdminGenre = async ({ name }) => {
  await ensureGenreNameAvailable(name);

  const genre = await prisma.genre.create({
    data: { name },
    include: { _count: { select: { mediaItems: true } } },
  }).catch((error) => {
    if (error.code === "P2002") throw new HttpError(409, "Genre name is already in use");
    throw error;
  });

  return mapAdminGenre(genre);
};

export const updateAdminGenre = async (id, { name }) => {
  const existing = await prisma.genre.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    throw notFound("Genre not found");
  }

  await ensureGenreNameAvailable(name, id);

  const genre = await prisma.genre.update({
    where: { id },
    data: { name },
    include: { _count: { select: { mediaItems: true } } },
  });

  return mapAdminGenre(genre);
};

export const deleteAdminGenre = async (id) => {
  const genre = await prisma.genre.findUnique({
    where: { id },
    include: { _count: { select: { mediaItems: true } } },
  });

  if (!genre) {
    throw notFound("Genre not found");
  }

  if (genre._count.mediaItems > 0) {
    throw new HttpError(409, "Genre is used by media items and cannot be deleted");
  }

  await prisma.genre.delete({ where: { id } });
};

export const getAdminStatistics = async () => {
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const registrationsStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));
  const mediaStart = registrationsStart;

  const [
    usersTotal,
    usersActive,
    usersBlocked,
    admins,
    newThisMonth,
    mediaTotal,
    mediaRatings,
    statuses,
    types,
    genres,
    registrations,
    mediaCreated,
  ] = await prisma.$transaction([
    prisma.user.count(),
    prisma.user.count({ where: { status: "ACTIVE" } }),
    prisma.user.count({ where: { status: "BLOCKED" } }),
    prisma.user.count({ where: { role: "ADMIN" } }),
    prisma.user.count({ where: { createdAt: { gte: monthStart } } }),
    prisma.mediaItem.count(),
    prisma.mediaItem.aggregate({ where: { rating: { not: null } }, _avg: { rating: true } }),
    prisma.mediaItem.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.mediaItem.groupBy({ by: ["type"], _count: { _all: true } }),
    prisma.genre.findMany({ include: { _count: { select: { mediaItems: true } } } }),
    prisma.user.findMany({ where: { createdAt: { gte: registrationsStart } }, select: { createdAt: true } }),
    prisma.mediaItem.findMany({ where: { createdAt: { gte: mediaStart } }, select: { createdAt: true } }),
  ]);

  const groupedCount = (items, key, value) => items.find((item) => item[key] === value)?._count._all ?? 0;
  const createMonthBuckets = () => {
    const buckets = new Map();
    for (let offset = 11; offset >= 0; offset -= 1) {
      const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
      buckets.set(date.toISOString().slice(0, 7), 0);
    }
    return buckets;
  };

  const registrationsByMonth = createMonthBuckets();
  for (const user of registrations) {
    const key = user.createdAt.toISOString().slice(0, 7);
    if (registrationsByMonth.has(key)) registrationsByMonth.set(key, registrationsByMonth.get(key) + 1);
  }

  const mediaByMonth = createMonthBuckets();
  for (const media of mediaCreated) {
    const key = media.createdAt.toISOString().slice(0, 7);
    if (mediaByMonth.has(key)) mediaByMonth.set(key, mediaByMonth.get(key) + 1);
  }

  const popularGenres = genres
    .map((genre) => ({ id: genre.id, name: genre.name, mediaItemsCount: genre._count.mediaItems }))
    .sort((a, b) => b.mediaItemsCount - a.mediaItemsCount || a.id - b.id)
    .slice(0, 5);

  return {
    users: {
      total: usersTotal,
      active: usersActive,
      blocked: usersBlocked,
      admins,
      newThisMonth,
    },
    media: {
      total: mediaTotal,
      byType: {
        movies: groupedCount(types, "type", "MOVIE"),
        series: groupedCount(types, "type", "SERIES"),
        books: groupedCount(types, "type", "BOOK"),
      },
      byStatus: {
        planned: groupedCount(statuses, "status", "PLANNED"),
        inProgress: groupedCount(statuses, "status", "IN_PROGRESS"),
        completed: groupedCount(statuses, "status", "COMPLETED"),
        dropped: groupedCount(statuses, "status", "DROPPED"),
      },
      averageRating: mediaRatings._avg.rating === null ? null : roundStat(mediaRatings._avg.rating),
      byMonth: Array.from(mediaByMonth.entries()).map(([month, count]) => ({ month, count })),
    },
    popularTypes: [
      { type: "MOVIE", count: groupedCount(types, "type", "MOVIE") },
      { type: "SERIES", count: groupedCount(types, "type", "SERIES") },
      { type: "BOOK", count: groupedCount(types, "type", "BOOK") },
    ].sort((a, b) => b.count - a.count || a.type.localeCompare(b.type)),
    popularGenres,
    registrationsByMonth: Array.from(registrationsByMonth.entries()).map(([month, count]) => ({ month, count })),
  };
};
