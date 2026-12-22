export interface TokenUsage {
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  estimated_cost: number;
}

export interface AssistantResponse {
  answer: string;
  status:
    | "answered"
    | "off_topic"
    | "unsafe"
    | "not_in_documents"
    | "invalid";
  sources: string[];
  usage: TokenUsage;
}

export interface ChatTurn {
  id: string;
  query: string;
  response: AssistantResponse;
}

export interface DocumentStats {
  files: string[];
  indexedFiles: string[];
  chunkCount: number;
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

export interface TokenLogEntry extends TokenUsage {
  timestamp_utc: string;
  question: string;
}

export interface TokenLogData {
  entries: TokenLogEntry[];
  totals: TokenUsage;
  hasCsv: boolean;
}
