import { prisma } from "../lib/prisma.js";
import { HttpError, notFound } from "../utils/httpError.js";

const mediaInclude = {
  genres: {
    include: { genre: true },
    orderBy: { genre: { name: "asc" } },
  },
};

const mapMediaItem = (mediaItem) => ({
  id: mediaItem.id,
  userId: mediaItem.userId,
  title: mediaItem.title,
  description: mediaItem.description,
  type: mediaItem.type,
  releaseYear: mediaItem.releaseYear,
  coverUrl: mediaItem.coverUrl,
  durationMinutes: mediaItem.durationMinutes,
  seasonsCount: mediaItem.seasonsCount,
  episodesCount: mediaItem.episodesCount,
  author: mediaItem.author,
  pagesCount: mediaItem.pagesCount,
  status: mediaItem.status,
  rating: mediaItem.rating,
  note: mediaItem.note,
  progressPercent: mediaItem.progressPercent,
  currentSeason: mediaItem.currentSeason,
  currentEpisode: mediaItem.currentEpisode,
  currentPage: mediaItem.currentPage,
  startedAt: mediaItem.startedAt,
  completedAt: mediaItem.completedAt,
  createdAt: mediaItem.createdAt,
  updatedAt: mediaItem.updatedAt,
  genres: mediaItem.genres.map(({ genre }) => ({ id: genre.id, name: genre.name })),
});

const buildMediaWhere = (userId, { search, type, status, genre, releaseYear }) => ({
  userId,
  ...(search ? { title: { contains: search, mode: "insensitive" } } : {}),
  ...(type ? { type } : {}),
  ...(status ? { status } : {}),
  ...(releaseYear ? { releaseYear } : {}),
  ...(genre
    ? {
        genres: {
          some: {
            genre: { name: { equals: genre, mode: "insensitive" } },
          },
        },
      }
    : {}),
});

const findOwnedMedia = async (userId, id) => {
  return prisma.mediaItem.findFirst({
    where: { id, userId },
    include: mediaInclude,
  });
};

const ensureGenresExist = async (tx, genreIds) => {
  if (!genreIds || genreIds.length === 0) return;

  const count = await tx.genre.count({ where: { id: { in: genreIds } } });
  if (count !== genreIds.length) {
    throw new HttpError(400, "One or more genres do not exist");
  }
};

const hasValue = (data, field) => data[field] !== undefined && data[field] !== null;

const assertTypeSpecificFields = (type, data, existing = null) => {
  const next = { ...(existing ?? {}), ...data, type };
  const requireValue = (field, message) => {
    if (!hasValue(next, field)) throw new HttpError(400, message);
  };
  const forbid = (field, message) => {
    if (hasValue(data, field)) throw new HttpError(400, message);
  };

  if (type === "MOVIE") {
    requireValue("durationMinutes", "durationMinutes is required for movies");
    forbid("seasonsCount", "seasonsCount is not allowed for movies");
    forbid("episodesCount", "episodesCount is not allowed for movies");
    forbid("author", "author is not allowed for movies");
    forbid("pagesCount", "pagesCount is not allowed for movies");
    forbid("currentSeason", "currentSeason is not allowed for movies");
    forbid("currentEpisode", "currentEpisode is not allowed for movies");
    forbid("currentPage", "currentPage is not allowed for movies");
  }

  if (type === "SERIES") {
    requireValue("seasonsCount", "seasonsCount is required for series");
    requireValue("episodesCount", "episodesCount is required for series");
    forbid("durationMinutes", "durationMinutes is not allowed for series");
    forbid("author", "author is not allowed for series");
    forbid("pagesCount", "pagesCount is not allowed for series");
    forbid("currentPage", "currentPage is not allowed for series");
  }

  if (type === "BOOK") {
    requireValue("author", "author is required for books");
    requireValue("pagesCount", "pagesCount is required for books");
    forbid("durationMinutes", "durationMinutes is not allowed for books");
    forbid("seasonsCount", "seasonsCount is not allowed for books");
    forbid("episodesCount", "episodesCount is not allowed for books");
    forbid("currentSeason", "currentSeason is not allowed for books");
    forbid("currentEpisode", "currentEpisode is not allowed for books");
  }

  if (type === "SERIES") {
    if (hasValue(next, "currentSeason") && hasValue(next, "seasonsCount") && next.currentSeason > next.seasonsCount) {
      throw new HttpError(400, "currentSeason cannot exceed seasonsCount");
    }

    if (hasValue(next, "currentEpisode") && hasValue(next, "episodesCount") && next.currentEpisode > next.episodesCount) {
      throw new HttpError(400, "currentEpisode cannot exceed episodesCount");
    }
  }

  if (type === "BOOK" && hasValue(next, "currentPage") && hasValue(next, "pagesCount") && next.currentPage > next.pagesCount) {
    throw new HttpError(400, "currentPage cannot exceed pagesCount");
  }
};

const clearFieldsForType = (type, data) => {
  const next = { ...data };

  if (type === "MOVIE") {
    next.seasonsCount = null;
    next.episodesCount = null;
    next.author = null;
    next.pagesCount = null;
    next.currentSeason = null;
    next.currentEpisode = null;
    next.currentPage = null;
  }

  if (type === "SERIES") {
    next.durationMinutes = null;
    next.author = null;
    next.pagesCount = null;
    next.currentPage = null;
  }

  if (type === "BOOK") {
    next.durationMinutes = null;
    next.seasonsCount = null;
    next.episodesCount = null;
    next.currentSeason = null;
    next.currentEpisode = null;
  }

  return next;
};

const applyBookProgress = (type, data, existing = null) => {
  const next = { ...(existing ?? {}), ...data, type };

  if (type === "BOOK" && next.currentPage !== null && next.currentPage !== undefined && next.pagesCount) {
    return {
      ...data,
      progressPercent: Math.round((next.currentPage / next.pagesCount) * 100),
    };
  }

  return data;
};

const applyStatusRules = (data, existing = null, now = new Date()) => {
  const next = { ...data };
  const status = next.status ?? existing?.status ?? "PLANNED";

  if (status === "PLANNED") {
    next.progressPercent = 0;
    next.completedAt = null;
  }

  if (status === "IN_PROGRESS") {
    if (next.startedAt === undefined && !existing?.startedAt) {
      next.startedAt = now;
    }
    next.completedAt = null;
  }

  if (status === "COMPLETED") {
    next.progressPercent = 100;
    if (next.completedAt === undefined && !existing?.completedAt) {
      next.completedAt = now;
    }
    if (next.startedAt === undefined && !existing?.startedAt) {
      next.startedAt = now;
    }
  }

  if (status === "DROPPED") {
    next.completedAt = null;
  }

  return next;
};

const normalizeMediaData = (data, existing = null) => {
  const type = data.type ?? existing?.type;
  assertTypeSpecificFields(type, data, existing);
  const withoutForbiddenState = clearFieldsForType(type, data);
  const withBookProgress = applyBookProgress(type, withoutForbiddenState, existing);
  return applyStatusRules(withBookProgress, existing);
};

export const getMedia = async (userId, query) => {
  const where = buildMediaWhere(userId, query);
  const skip = (query.page - 1) * query.limit;

  const [items, totalItems] = await prisma.$transaction([
    prisma.mediaItem.findMany({
      where,
      include: mediaInclude,
      orderBy: [{ [query.sortBy]: query.sortOrder }, { id: "asc" }],
      skip,
      take: query.limit,
    }),
    prisma.mediaItem.count({ where }),
  ]);

  return {
    items: items.map(mapMediaItem),
    pagination: {
      page: query.page,
      limit: query.limit,
      totalItems,
      totalPages: Math.ceil(totalItems / query.limit),
    },
  };
};

export const getMediaById = async (userId, id) => {
  const media = await findOwnedMedia(userId, id);

  if (!media) {
    throw notFound("Media item not found");
  }

  return mapMediaItem(media);
};

export const createMedia = async (userId, data) => {
  const { genreIds, ...mediaData } = data;
  const normalizedData = normalizeMediaData(mediaData);

  const media = await prisma.$transaction(async (tx) => {
    await ensureGenresExist(tx, genreIds);

    const created = await tx.mediaItem.create({
      data: {
        userId,
        ...normalizedData,
      },
    });

    if (genreIds.length > 0) {
      await tx.mediaGenre.createMany({
        data: genreIds.map((genreId) => ({ mediaId: created.id, genreId })),
      });
    }

    return tx.mediaItem.findUniqueOrThrow({ where: { id: created.id }, include: mediaInclude });
  });

  return mapMediaItem(media);
};

export const updateMedia = async (userId, id, data) => {
  const existing = await findOwnedMedia(userId, id);

  if (!existing) {
    throw notFound("Media item not found");
  }

  const { genreIds, ...mediaData } = data;
  const normalizedData = normalizeMediaData(mediaData, existing);

  const media = await prisma.$transaction(async (tx) => {
    if (genreIds !== undefined) {
      await ensureGenresExist(tx, genreIds);
    }

    await tx.mediaItem.update({
      where: { id: existing.id },
      data: normalizedData,
    });

    if (genreIds !== undefined) {
      await tx.mediaGenre.deleteMany({ where: { mediaId: existing.id } });

      if (genreIds.length > 0) {
        await tx.mediaGenre.createMany({
          data: genreIds.map((genreId) => ({ mediaId: existing.id, genreId })),
        });
      }
    }

    return tx.mediaItem.findUniqueOrThrow({ where: { id: existing.id }, include: mediaInclude });
  });

  return mapMediaItem(media);
};

export const deleteMedia = async (userId, id) => {
  const media = await prisma.mediaItem.findFirst({
    where: { id, userId },
    select: { id: true },
  });

  if (!media) {
    throw notFound("Media item not found");
  }

  await prisma.mediaItem.delete({ where: { id: media.id } });
};

const roundStat = (value) => Math.round(value * 100) / 100;

export const getMediaStatistics = async (userId) => {
  const entries = await prisma.mediaItem.findMany({
    where: { userId },
    select: {
      status: true,
      type: true,
      rating: true,
    },
  });

  const total = entries.length;
  const completed = entries.filter((entry) => entry.status === "COMPLETED").length;
  const ratedEntries = entries.filter((entry) => entry.rating !== null);

  return {
    total,
    byStatus: {
      planned: entries.filter((entry) => entry.status === "PLANNED").length,
      inProgress: entries.filter((entry) => entry.status === "IN_PROGRESS").length,
      completed,
      dropped: entries.filter((entry) => entry.status === "DROPPED").length,
    },
    byType: {
      movies: entries.filter((entry) => entry.type === "MOVIE").length,
      series: entries.filter((entry) => entry.type === "SERIES").length,
      books: entries.filter((entry) => entry.type === "BOOK").length,
    },
    averageRating:
      ratedEntries.length === 0
        ? null
        : roundStat(ratedEntries.reduce((sum, entry) => sum + entry.rating, 0) / ratedEntries.length),
    completionRate: total === 0 ? 0 : roundStat((completed / total) * 100),
  };
};
