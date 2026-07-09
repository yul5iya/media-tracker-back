import { Router } from "express";
import { getCurrentUser, login, register } from "../controllers/auth.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { validateLogin, validateRegister } from "../validators/auth.validator.js";

export const authRouter = Router();

authRouter.post("/register", validateRegister, asyncHandler(register));
authRouter.post("/login", validateLogin, asyncHandler(login));
authRouter.get("/me", asyncHandler(authenticate), asyncHandler(getCurrentUser));
