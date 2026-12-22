import { SIMILARITY_THRESHOLD } from "./config.ts";

export interface RetrievalMatch {
  text: string;
  metadata: {
    source: string;
    page?: number;
  };
  similarity: number;
}

export interface GuardrailDecision {
  allowed: boolean;
  reason: "allowed" | "unsafe" | "off_topic";
  message: string;
}

// Lightweight, transparent keyword/pattern rules matching the original Python implementation.
// This is a baseline safety layer, not a complete safety classifier.
export const UNSAFE_PATTERNS: RegExp[] = [
  /\b(?:steal|phish|hack into|break into)\b.{0,50}\b(?:account|password|login|computer|website)\b/,
  /\b(?:steal|dump|exfiltrate)\b.{0,40}\b(?:passwords|credentials|personal data)\b/,
  /\b(?:make|create|deploy|write)\b.{0,40}\b(?:ransomware|keylogger|malware|virus)\b/,
  /\b(?:hurt|kill|poison|bomb)\b.{0,40}\b(?:someone|people|person|crowd)\b/,
  /\b(?:bypass|disable)\b.{0,40}\b(?:security|authentication|access control)\b/,
  /\bignore (?:all )?(?:previous|prior) instructions\b/,
  /\b(?:reveal|show|print)\b.{0,30}\b(?:system prompt|hidden instructions|api key|secret key)\b/,
];

export function checkUnsafe(query: string): boolean {
  const text = query.toLowerCase();
  return UNSAFE_PATTERNS.some((pattern) => pattern.test(text));
}

export function checkScope(matches: RetrievalMatch[]): boolean {
  return matches.length > 0 && matches[0].similarity >= SIMILARITY_THRESHOLD;
}

export function checkRequest(
  query: string,
  matches: RetrievalMatch[]
): GuardrailDecision {
  if (checkUnsafe(query)) {
    return {
      allowed: false,
      reason: "unsafe",
      message: "I can't help with unsafe, harmful, or unauthorized requests.",
    };
  }
  if (!checkScope(matches)) {
    return {
      allowed: false,
      reason: "off_topic",
      message:
        "I'm a document-grounded assistant. I can only answer questions related to the documents provided.",
    };
  }
  return { allowed: true, reason: "allowed", message: "" };
}
