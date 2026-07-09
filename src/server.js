import "dotenv/config";
import { app } from "./app.js";
import { validateRequiredEnv } from "./config/env.js";
import { prisma } from "./lib/prisma.js";

const PORT = Number(process.env.PORT) || 3000;

try {
  validateRequiredEnv();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const server = app.listen(PORT, async () => {
  try {
    await prisma.$connect();
    console.log(`MediaTracker API is running on port ${PORT}`);
  } catch (error) {
    console.error("Failed to connect to database", error);
    server.close(() => process.exit(1));
  }
});

const shutdown = async (signal) => {
  console.log(`${signal} received. Shutting down...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
