import { z } from "zod";
import { HttpError } from "../utils/httpError.js";

const passwordSchema = z
  .string()
  .min(8, "Password must contain at least 8 characters")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter")
  .regex(/\d/, "Password must contain at least one digit");

const registerSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required"),
    email: z.string().trim().toLowerCase().email("Invalid email"),
    password: passwordSchema,
  })
  .strict();

const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email("Invalid email"),
    password: z.string().min(1, "Password is required"),
  })
  .strict();

const formatZodErrors = (issues) =>
  issues.flatMap((issue) => {
    if (issue.code === "unrecognized_keys") {
      return issue.keys.map((key) => ({
        field: key,
        message: `${key} is not allowed`,
      }));
    }

    return {
      field: issue.path.join(".") || "body",
      message: issue.message,
    };
  });

const validateBody = (schema) => (req, _res, next) => {
  const result = schema.safeParse(req.body);

  if (!result.success) {
    next(new HttpError(400, "Validation failed", formatZodErrors(result.error.issues)));
    return;
  }

  req.validatedBody = result.data;
  next();
};

export const validateRegister = validateBody(registerSchema);
export const validateLogin = validateBody(loginSchema);
