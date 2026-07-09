import { Router } from "express";
import {
  getMediaItem,
  getMediaStats,
  listMedia,
  patchMedia,
  postMedia,
  removeMedia,
} from "../controllers/media.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  validateCreateMedia,
  validateMediaId,
  validateMediaQuery,
  validateUpdateMedia,
} from "../validators/media.validator.js";

export const mediaRouter = Router();

mediaRouter.use(asyncHandler(authenticate));

mediaRouter.get("/", validateMediaQuery, asyncHandler(listMedia));
mediaRouter.get("/statistics", asyncHandler(getMediaStats));
mediaRouter.get("/:id", validateMediaId, asyncHandler(getMediaItem));
mediaRouter.post("/", validateCreateMedia, asyncHandler(postMedia));
mediaRouter.patch("/:id", validateMediaId, validateUpdateMedia, asyncHandler(patchMedia));
mediaRouter.delete("/:id", validateMediaId, asyncHandler(removeMedia));
