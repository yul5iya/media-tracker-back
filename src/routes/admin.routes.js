import { Router } from "express";
import {
  checkAdminAccess,
  deleteGenre,
  getGenres,
  getStatistics,
  getUserById,
  getUsers,
  patchGenre,
  patchUserRole,
  patchUserStatus,
  postGenre,
} from "../controllers/admin.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { requireRole } from "../middleware/requireRoles.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  validateAdminGenreQuery,
  validateAdminUserId,
  validateAdminUsersQuery,
  validateCreateGenre,
  validateUpdateGenre,
  validateUpdateUserRole,
  validateUpdateUserStatus,
} from "../validators/admin.validator.js";

export const adminRouter = Router();

adminRouter.use(asyncHandler(authenticate), requireRole("ADMIN"));

adminRouter.get("/check", asyncHandler(checkAdminAccess));
adminRouter.get("/statistics", asyncHandler(getStatistics));

adminRouter.get("/users", validateAdminUsersQuery, asyncHandler(getUsers));
adminRouter.get("/users/:id", validateAdminUserId, asyncHandler(getUserById));
adminRouter.patch("/users/:id/status", validateAdminUserId, validateUpdateUserStatus, asyncHandler(patchUserStatus));
adminRouter.patch("/users/:id/role", validateAdminUserId, validateUpdateUserRole, asyncHandler(patchUserRole));

adminRouter.get("/genres", validateAdminGenreQuery, asyncHandler(getGenres));
adminRouter.post("/genres", validateCreateGenre, asyncHandler(postGenre));
adminRouter.patch("/genres/:id", validateAdminUserId, validateUpdateGenre, asyncHandler(patchGenre));
adminRouter.delete("/genres/:id", validateAdminUserId, asyncHandler(deleteGenre));
