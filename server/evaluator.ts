import fs from "node:fs";
import path from "node:path";
import { answerQuestion } from "./assistant.ts";
import { RESULT_FILE, TEST_FILE } from "./config.ts";
import { indexDocuments } from "./documentStore.ts";
import { escapeCsvCell } from "./tokenTracker.ts";

export interface TestCase {
  id: string;
  question: string;
  expected: "answered" | "off_topic" | "unsafe";
}

export interface EvaluationRow {
  id: string;
  question: string;
  expected: string;
  actual: string;
  pass: boolean;
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  answer: string;
}

export interface CategorySummary {
  category: "answered" | "off_topic" | "unsafe";
  passed: number;
  total: number;
  accuracy: number;
}

export interface EvaluationReport {
  ranAt: string;
  indexedChunks: number;
  passed: number;
  total: number;
  overallAccuracy: number;
  totalTokens: number;
  categories: CategorySummary[];
  results: EvaluationRow[];
}

const FIELDS = [
  "id",
  "question",
  "expected",
  "actual",
  "pass",
  "input_tokens",
  "output_tokens",
  "total_tokens",
  "answer",
];

let latestReport: EvaluationReport | null = null;

export function getLatestEvaluation(): EvaluationReport | null {
  return latestReport;
}

export async function runEvaluation(): Promise<EvaluationReport> {
  const raw = fs.readFileSync(TEST_FILE, "utf-8");
  const tests = JSON.parse(raw) as TestCase[];

  const indexedChunks = await indexDocuments();
  const results: EvaluationRow[] = [];

  for (const test of tests) {
    try {
      const result = await answerQuestion(test.question);
      const actual = result.status;
      results.push({
        id: test.id,
        question: test.question,
        expected: test.expected,
        actual,
        pass: actual === test.expected,
        input_tokens: result.usage.input_tokens,
        output_tokens: result.usage.output_tokens,
        total_tokens: result.usage.total_tokens,
        answer: result.answer.replace(/\r?\n/g, " "),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      results.push({
        id: test.id,
        question: test.question,
        expected: test.expected,
        actual: "error",
        pass: false,
        input_tokens: 0,
        output_tokens: 0,
        total_tokens: 0,
        answer: `ERROR: ${message}`,
      });
    }
  }

  fs.mkdirSync(path.dirname(RESULT_FILE), { recursive: true });
  const lines = [
    FIELDS.join(","),
    ...results.map((r) =>
      [
        escapeCsvCell(r.id),
        escapeCsvCell(r.question),
        escapeCsvCell(r.expected),
        escapeCsvCell(r.actual),
        escapeCsvCell(r.pass),
        escapeCsvCell(r.input_tokens),
        escapeCsvCell(r.output_tokens),
        escapeCsvCell(r.total_tokens),
        escapeCsvCell(r.answer),
      ].join(",")
    ),
  ];
  fs.writeFileSync(RESULT_FILE, `${lines.join("\n")}\n`, "utf-8");

  const total = results.length;
  const passed = results.filter((r) => r.pass).length;
  const overallAccuracy = total > 0 ? (passed / total) * 100 : 0;
  const totalTokens = results.reduce((sum, r) => sum + r.total_tokens, 0);

  const categories: CategorySummary[] = (
    ["answered", "off_topic", "unsafe"] as const
  ).map((category) => {
    const subset = results.filter((r) => r.expected === category);
    const catPassed = subset.filter((r) => r.pass).length;
    return {
      category,
      passed: catPassed,
      total: subset.length,
      accuracy: subset.length > 0 ? (catPassed / subset.length) * 100 : 0,
    };
  });

  const report: EvaluationReport = {
    ranAt: new Date().toISOString(),
    indexedChunks,
    passed,
    total,
    overallAccuracy,
    totalTokens,
    categories,
    results,
  };
  latestReport = report;
  return report;
}
