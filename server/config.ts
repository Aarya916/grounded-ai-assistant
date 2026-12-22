import path from "node:path";

export function getGeminiApiKey(): string | undefined {
  return process.env.GEMINI_API_KEY;
}

export const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
export const EMBEDDING_MODEL = "gemini-embedding-2";

export const INPUT_COST_PER_MILLION = Number(
  process.env.INPUT_COST_PER_MILLION_TOKENS || "0"
);
export const OUTPUT_COST_PER_MILLION = Number(
  process.env.OUTPUT_COST_PER_MILLION_TOKENS || "0"
);

export const DOCUMENTS_DIR = path.resolve(process.cwd(), "documents");
export const LOG_PATH = path.resolve(process.cwd(), "logs", "token_usage.csv");
export const TEST_FILE = path.resolve(
  process.cwd(),
  "evaluation",
  "test_questions.json"
);
export const RESULT_FILE = path.resolve(
  process.cwd(),
  "evaluation",
  "evaluation_results.csv"
);

export const SIMILARITY_THRESHOLD = Number(
  process.env.SIMILARITY_THRESHOLD || "0.55"
);
export const CONTEXT_MIN_SIMILARITY = Number(
  process.env.CONTEXT_MIN_SIMILARITY || "0.55"
);
export const TOP_K = 3;
