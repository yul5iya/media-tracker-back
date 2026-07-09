import { Router } from "express";
import { listGenres } from "../controllers/genre.controller.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const genreRouter = Router();

genreRouter.get("/", asyncHandler(listGenres));
