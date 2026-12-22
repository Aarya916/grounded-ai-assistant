import fs from "node:fs";
import path from "node:path";
import {
  INPUT_COST_PER_MILLION,
  LOG_PATH,
  OUTPUT_COST_PER_MILLION,
} from "./config.ts";

export interface TokenUsage {
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  estimated_cost: number;
}

export interface TokenLogEntry extends TokenUsage {
  timestamp_utc: string;
  question: string;
}

const FIELDS = [
  "timestamp_utc",
  "question",
  "input_tokens",
  "output_tokens",
  "total_tokens",
  "estimated_cost",
];

const entries: TokenLogEntry[] = [];

export function escapeCsvCell(value: string | number | boolean): string {
  const raw = String(value).replace(/\r?\n/g, " ");
  // Guard against spreadsheet formula injection on untrusted text
  const safe =
    typeof value === "string" && /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function estimateCost(inputTokens: number, outputTokens: number): number {
  return (
    (inputTokens / 1_000_000) * INPUT_COST_PER_MILLION +
    (outputTokens / 1_000_000) * OUTPUT_COST_PER_MILLION
  );
}

export function recordUsage(
  question: string,
  inputTokens = 0,
  outputTokens = 0
): TokenUsage {
  const dir = path.dirname(LOG_PATH);
  fs.mkdirSync(dir, { recursive: true });
  const exists = fs.existsSync(LOG_PATH);

  const safeInput = Math.max(0, Math.round(inputTokens));
  const safeOutput = Math.max(0, Math.round(outputTokens));
  const totalTokens = safeInput + safeOutput;
  const cost = estimateCost(safeInput, safeOutput);
  const timestamp = new Date().toISOString();
  const cleanQuestion = question.replace(/\r?\n/g, " ");

  const entry: TokenLogEntry = {
    timestamp_utc: timestamp,
    question: cleanQuestion,
    input_tokens: safeInput,
    output_tokens: safeOutput,
    total_tokens: totalTokens,
    estimated_cost: cost,
  };
  entries.push(entry);

  const row = [
    escapeCsvCell(timestamp),
    escapeCsvCell(cleanQuestion),
    escapeCsvCell(safeInput),
    escapeCsvCell(safeOutput),
    escapeCsvCell(totalTokens),
    escapeCsvCell(cost.toFixed(10)),
  ].join(",");

  const content = exists ? `${row}\n` : `${FIELDS.join(",")}\n${row}\n`;
  fs.appendFileSync(LOG_PATH, content, "utf-8");

  return {
    input_tokens: safeInput,
    output_tokens: safeOutput,
    total_tokens: totalTokens,
    estimated_cost: cost,
  };
}

export function getTokenLogs(): {
  entries: TokenLogEntry[];
  totals: TokenUsage;
} {
  const totals = entries.reduce<TokenUsage>(
    (acc, item) => ({
      input_tokens: acc.input_tokens + item.input_tokens,
      output_tokens: acc.output_tokens + item.output_tokens,
      total_tokens: acc.total_tokens + item.total_tokens,
      estimated_cost: acc.estimated_cost + item.estimated_cost,
    }),
    { input_tokens: 0, output_tokens: 0, total_tokens: 0, estimated_cost: 0 }
  );

  return { entries: [...entries].reverse(), totals };
}
