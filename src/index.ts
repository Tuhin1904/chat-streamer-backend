import "dotenv/config";
import express from "express";
import cors from "cors";
import { initDb } from "./config/db";
import { apiRouter } from "./routes";
import { notFoundHandler, errorHandler } from "./middlewares/errorHandler";

const app = express();
const PORT = Number(process.env.PORT) || 4000;
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";

app.use(
  cors({
    origin: FRONTEND_URL.split(",").map((url) => url.trim()),
  })
);
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api", apiRouter);

app.use(notFoundHandler);
app.use(errorHandler);

async function start() {
  await initDb();
  app.listen(PORT, () => {
    console.log(`Chat Streamer backend listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error("Failed to start backend server:", err);
  process.exit(1);
});
