import { z } from "zod";
import { UserRole, UserStatus } from "../generated/prisma/enums.ts";
import { HttpError } from "../utils/httpError.js";

const SORT_ORDERS = ["asc", "desc"];
const USER_ROLES = Object.values(UserRole);
const USER_STATUSES = Object.values(UserStatus);
const USER_SORT_FIELDS = ["id", "name", "email", "role", "status", "createdAt", "updatedAt"];
const GENRE_SORT_FIELDS = ["id", "name", "mediaItemsCount"];

const formatZodErrors = (issues) =>
  issues.flatMap((issue) => {
    if (issue.code === "unrecognized_keys") {
      return issue.keys.map((key) => ({ field: key, message: `${key} is not allowed` }));
    }

    return { field: issue.path.join(".") || "body", message: issue.message };
  });

const singleValue = (value) => (Array.isArray(value) ? value[0] : value);

const trimmedString = (field, max = 200) =>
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

const positiveInteger = (field) =>
  z.number({ message: `${field} must be a number` }).int(`${field} must be a number`).min(1, `${field} must be at least 1`);

const adminUsersQuerySchema = z
  .object({
    search: optionalTrimmedString(),
    role: enumFromQuery(USER_ROLES, "role"),
    status: enumFromQuery(USER_STATUSES, "status"),
    page: integerFromQuery("page", { defaultValue: 1 }),
    limit: integerFromQuery("limit", { defaultValue: 20, max: 100 }),
    sortBy: z.preprocess((value) => (value === undefined ? "createdAt" : String(singleValue(value))), z.enum(USER_SORT_FIELDS, { message: `sortBy must be one of: ${USER_SORT_FIELDS.join(", ")}` })),
    sortOrder: z.preprocess((value) => (value === undefined ? "desc" : String(singleValue(value)).toLowerCase()), z.enum(SORT_ORDERS, { message: "sortOrder must be asc or desc" })),
  })
  .strict();

const adminGenreQuerySchema = z
  .object({
    search: optionalTrimmedString(),
    page: integerFromQuery("page", { defaultValue: 1 }),
    limit: integerFromQuery("limit", { defaultValue: 20, max: 100 }),
    sortBy: z.preprocess((value) => (value === undefined ? "name" : String(singleValue(value))), z.enum(GENRE_SORT_FIELDS, { message: `sortBy must be one of: ${GENRE_SORT_FIELDS.join(", ")}` })),
    sortOrder: z.preprocess((value) => (value === undefined ? "asc" : String(singleValue(value)).toLowerCase()), z.enum(SORT_ORDERS, { message: "sortOrder must be asc or desc" })),
  })
  .strict();

const idSchema = z
  .object({
    id: z.preprocess((value) => (/^\d+$/.test(String(value)) ? Number(value) : String(value)), positiveInteger("id")),
  })
  .strict();

const updateUserStatusSchema = z.object({ status: z.enum(USER_STATUSES) }).strict();
const updateUserRoleSchema = z.object({ role: z.enum(USER_ROLES) }).strict();
const createGenreSchema = z.object({ name: trimmedString("name", 100) }).strict();
const updateGenreSchema = createGenreSchema;

const validate = (schema, source, target, message) => (req, _res, next) => {
  const result = schema.safeParse(req[source]);

  if (!result.success) {
    next(new HttpError(400, message, formatZodErrors(result.error.issues)));
    return;
  }

  req[target] = result.data;
  next();
};

export const validateAdminUsersQuery = validate(adminUsersQuerySchema, "query", "validatedQuery", "Invalid query parameters");
export const validateAdminUserId = validate(idSchema, "params", "validatedParams", "Validation failed");
export const validateUpdateUserStatus = validate(updateUserStatusSchema, "body", "validatedBody", "Validation failed");
export const validateUpdateUserRole = validate(updateUserRoleSchema, "body", "validatedBody", "Validation failed");
export const validateAdminGenreQuery = validate(adminGenreQuerySchema, "query", "validatedQuery", "Invalid query parameters");
export const validateCreateGenre = validate(createGenreSchema, "body", "validatedBody", "Validation failed");
export const validateUpdateGenre = validate(updateGenreSchema, "body", "validatedBody", "Validation failed");
