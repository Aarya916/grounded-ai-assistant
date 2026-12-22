import "dotenv/config";
import express, { type NextFunction, type Request, type Response } from "express";
import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import { createServer as createViteServer } from "vite";
import { answerQuestion } from "./server/assistant.ts";
import { DOCUMENTS_DIR, LOG_PATH, RESULT_FILE } from "./server/config.ts";
import { getStoreStats, indexDocuments } from "./server/documentStore.ts";
import { getLatestEvaluation, runEvaluation } from "./server/evaluator.ts";
import { getTokenLogs } from "./server/tokenTracker.ts";

const app = express();
const PORT = Number(process.env.PORT || "3000");

app.use(express.json({ limit: "1mb" }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

function sanitizeFilename(originalName: string): string {
  const base = path.basename(originalName);
  const ext = path.extname(base).toLowerCase();
  const stem = path
    .basename(base, ext)
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 80);
  const safeStem = stem || "document";
  return `${safeStem}${ext}`;
}

app.get("/api/documents", (_req: Request, res: Response) => {
  res.json(getStoreStats());
});

app.post(
  "/api/documents/reindex",
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      await indexDocuments();
      res.json(getStoreStats());
    } catch (err) {
      next(err);
    }
  }
);

app.post(
  "/api/documents/upload",
  upload.single("file"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: "No file uploaded." });
        return;
      }

      const safeName = sanitizeFilename(file.originalname);
      const ext = path.extname(safeName).toLowerCase();
      if (ext !== ".txt" && ext !== ".pdf") {
        res.status(400).json({
          error: "Only .txt and .pdf documents are supported.",
        });
        return;
      }

      fs.mkdirSync(DOCUMENTS_DIR, { recursive: true });
      const targetPath = path.resolve(DOCUMENTS_DIR, safeName);
      if (!targetPath.startsWith(DOCUMENTS_DIR + path.sep)) {
        res.status(400).json({ error: "Invalid filename." });
        return;
      }

      fs.writeFileSync(targetPath, file.buffer);
      await indexDocuments();
      res.status(201).json({
        uploaded: safeName,
        ...getStoreStats(),
      });
    } catch (err) {
      next(err);
    }
  }
);

app.post(
  "/api/ask",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query =
        typeof req.body?.query === "string" ? req.body.query : "";
      const result = await answerQuestion(query);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

app.get("/api/evaluate/latest", (_req: Request, res: Response) => {
  res.json({
    report: getLatestEvaluation(),
    hasCsv: fs.existsSync(RESULT_FILE),
  });
});

app.post(
  "/api/evaluate",
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const report = await runEvaluation();
      res.json(report);
    } catch (err) {
      next(err);
    }
  }
);

app.get("/api/evaluate/csv", (_req: Request, res: Response) => {
  if (!fs.existsSync(RESULT_FILE)) {
    res.status(404).json({ error: "No evaluation report has been generated yet." });
    return;
  }
  res.download(RESULT_FILE, "evaluation_results.csv");
});

app.get("/api/logs", (_req: Request, res: Response) => {
  res.json({
    ...getTokenLogs(),
    hasCsv: fs.existsSync(LOG_PATH),
  });
});

app.get("/api/logs/csv", (_req: Request, res: Response) => {
  if (!fs.existsSync(LOG_PATH)) {
    res.status(404).json({ error: "No token usage log has been recorded yet." });
    return;
  }
  res.download(LOG_PATH, "token_usage.csv");
});

app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  if (!req.path.startsWith("/api/")) {
    res.status(500).send("Internal server error");
    return;
  }
  const message =
    err instanceof Error ? err.message : "An unexpected server error occurred.";
  const status =
    message.includes("LIMIT_FILE_SIZE") || message.includes("File too large")
      ? 413
      : 500;
  res.status(status).json({ error: message });
});

async function startServer(): Promise<void> {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("/{*splat}", (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Grounded AI Assistant server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
