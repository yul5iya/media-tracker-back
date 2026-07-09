import { z } from "zod";
import { MediaStatus, MediaType } from "../generated/prisma/enums.ts";
import { HttpError } from "../utils/httpError.js";

const SORT_FIELDS = [
  "createdAt",
  "updatedAt",
  "status",
  "rating",
  "progressPercent",
  "startedAt",
  "completedAt",
  "title",
  "releaseYear",
  "type",
];
const SORT_ORDERS = ["asc", "desc"];
const STATUSES = Object.values(MediaStatus);
const MEDIA_TYPES = Object.values(MediaType);
const CURRENT_YEAR = new Date().getFullYear();

const singleValue = (value) => (Array.isArray(value) ? value[0] : value);

const formatZodErrors = (issues) =>
  issues.flatMap((issue) => {
    if (issue.code === "unrecognized_keys") {
      return issue.keys.map((key) => ({ field: key, message: `${key} is not allowed` }));
    }

    return { field: issue.path.join(".") || "body", message: issue.message };
  });

const trimmedString = (field, max = 255) =>
  z.string({ message: `${field} is required` }).trim().min(1, `${field} is required`).max(max, `${field} must contain at most ${max} characters`);

const optionalTrimmedString = (max = 200) =>
  z.preprocess((value) => {
    if (value === undefined) return undefined;
    return String(singleValue(value)).trim();
  }, z.string().max(max).optional());

const enumFromQuery = (values, field) =>
  z.preprocess((value) => {
    if (value === undefined) return undefined;
    return String(singleValue(value));
  }, z.enum(values, { message: `${field} must be one of: ${values.join(", ")}` }).optional());

const integerFromQuery = (field, { defaultValue, min = 1, max } = {}) =>
  z.preprocess((value) => {
    if (value === undefined) return defaultValue;
    const normalized = String(singleValue(value));
    return /^-?\d+$/.test(normalized) ? Number(normalized) : normalized;
  }, z.number({ message: `${field} must be a number` }).int(`${field} must be a number`).min(min, `${field} must be at least ${min}`).max(max ?? Number.MAX_SAFE_INTEGER, `${field} must be between ${min} and ${max}`));

const optionalIntegerFromQuery = (field, { min = 1, max } = {}) =>
  z.preprocess((value) => {
    if (value === undefined) return undefined;
    const normalized = String(singleValue(value));
    return /^-?\d+$/.test(normalized) ? Number(normalized) : normalized;
  }, z.number({ message: `${field} must be a number` }).int(`${field} must be a number`).min(min, `${field} must be at least ${min}`).max(max ?? Number.MAX_SAFE_INTEGER, `${field} must be between ${min} and ${max}`).optional());

const positiveInteger = (field) =>
  z.number({ message: `${field} must be a number` }).int(`${field} must be a number`).min(1, `${field} must be at least 1`);

const nonNegativeInteger = (field) =>
  z.number({ message: `${field} must be a number` }).int(`${field} must be a number`).min(0, `${field} must be at least 0`);

const nullableUrl = z.union([z.string().trim().url("coverUrl must be a valid URL"), z.null()]).optional();
const nullableText = (field, max = 2000) =>
  z.union([z.string().trim().max(max, `${field} must contain at most ${max} characters`), z.null()]).optional();

const nullableIsoDate = (field) =>
  z
    .string()
    .datetime({ offset: true, message: `${field} must be a valid ISO date` })
    .transform((value) => new Date(value))
    .nullable()
    .optional();

const uniquePositiveIds = z
  .array(positiveInteger("genreIds"))
  .refine((values) => new Set(values).size === values.length, "genreIds must contain unique values");

const baseMediaShape = {
  title: trimmedString("title"),
  description: nullableText("description"),
  type: z.enum(MEDIA_TYPES),
  releaseYear: z.number().int("releaseYear must be a number").min(1888, "releaseYear must be at least 1888").max(CURRENT_YEAR + 10, `releaseYear must be no later than ${CURRENT_YEAR + 10}`).nullable().optional(),
  coverUrl: nullableUrl,
  genreIds: uniquePositiveIds.optional(),
  durationMinutes: positiveInteger("durationMinutes").optional(),
  seasonsCount: positiveInteger("seasonsCount").optional(),
  episodesCount: positiveInteger("episodesCount").optional(),
  author: trimmedString("author").optional(),
  pagesCount: positiveInteger("pagesCount").optional(),
  status: z.enum(STATUSES).optional(),
  rating: z.number().int("rating must be a number").min(1, "rating must be between 1 and 10").max(10, "rating must be between 1 and 10").nullable().optional(),
  note: nullableText("note", 1000),
  progressPercent: z.number().int("progressPercent must be a number").min(0, "progressPercent must be between 0 and 100").max(100, "progressPercent must be between 0 and 100").optional(),
  currentSeason: positiveInteger("currentSeason").nullable().optional(),
  currentEpisode: positiveInteger("currentEpisode").nullable().optional(),
  currentPage: nonNegativeInteger("currentPage").nullable().optional(),
  startedAt: nullableIsoDate("startedAt"),
  completedAt: nullableIsoDate("completedAt"),
};

const mediaQuerySchema = z
  .object({
    search: optionalTrimmedString(),
    status: enumFromQuery(STATUSES, "status"),
    type: enumFromQuery(MEDIA_TYPES, "type"),
    genre: optionalTrimmedString(),
    releaseYear: optionalIntegerFromQuery("releaseYear", { min: 1 }),
    page: integerFromQuery("page", { defaultValue: 1 }),
    limit: integerFromQuery("limit", { defaultValue: 12, max: 100 }),
    sortBy: z.preprocess((value) => (value === undefined ? "createdAt" : String(singleValue(value))), z.enum(SORT_FIELDS, { message: `sortBy must be one of: ${SORT_FIELDS.join(", ")}` })),
    sortOrder: z.preprocess((value) => (value === undefined ? "desc" : String(singleValue(value)).toLowerCase()), z.enum(SORT_ORDERS, { message: "sortOrder must be asc or desc" })),
  })
  .strict();

const createMediaSchema = z
  .object({
    ...baseMediaShape,
    genreIds: uniquePositiveIds.optional().default([]),
    status: z.enum(STATUSES).optional().default("PLANNED"),
  })
  .strict();

const updateMediaSchema = z
  .object(Object.fromEntries(Object.entries(baseMediaShape).map(([key, schema]) => [key, key === "genreIds" ? uniquePositiveIds.optional() : schema.optional()])))
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: "Request body must contain at least one field" });

const pathIdSchema = z
  .object({
    id: z.preprocess((value) => (/^\d+$/.test(String(value)) ? Number(value) : String(value)), positiveInteger("id")),
  })
  .strict();

const validate = (schema, source, target, message) => (req, _res, next) => {
  const result = schema.safeParse(req[source]);

  if (!result.success) {
    next(new HttpError(400, message, formatZodErrors(result.error.issues)));
    return;
  }

  req[target] = result.data;
  next();
};

export const validateMediaQuery = validate(mediaQuerySchema, "query", "validatedQuery", "Invalid query parameters");
export const validateMediaId = validate(pathIdSchema, "params", "validatedParams", "Validation failed");
export const validateCreateMedia = validate(createMediaSchema, "body", "validatedBody", "Validation failed");
export const validateUpdateMedia = validate(updateMediaSchema, "body", "validatedBody", "Validation failed");
