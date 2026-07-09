import express from "express";
import cors from "cors";
import { adminRouter } from "./routes/admin.routes.js";
import { authRouter } from "./routes/auth.routes.js";
import { setupSwagger } from "./config/swagger.js";
import { genreRouter } from "./routes/genre.routes.js";
import { healthRouter } from "./routes/health.routes.js";
import { mediaRouter } from "./routes/media.routes.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { notFoundHandler } from "./middleware/notFound.js";

export const app = express();

app.use(cors());
app.use(express.json());

setupSwagger(app);

app.use("/api/health", healthRouter);
app.use("/api/auth", authRouter);
app.use("/api/admin", adminRouter);
app.use("/api/media", mediaRouter);
app.use("/api/genres", genreRouter);

app.use(notFoundHandler);
app.use(errorHandler);
