import fs from "node:fs";
import path from "node:path";
import { extractText } from "unpdf";
import { DOCUMENTS_DIR, EMBEDDING_MODEL, TOP_K } from "./config.ts";
import { getGeminiClient } from "./geminiClient.ts";
import type { RetrievalMatch } from "./guardrails.ts";

interface DocumentRecord {
  text: string;
  page?: number;
}

interface StoredChunk {
  id: string;
  text: string;
  metadata: {
    source: string;
    page?: number;
  };
  embedding: number[];
}

let chunks: StoredChunk[] = [];
let indexedFiles: string[] = [];

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export async function loadFile(filePath: string): Promise<DocumentRecord[]> {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".txt") {
    const content = fs.readFileSync(filePath, "utf-8").trim();
    return content ? [{ text: content }] : [];
  }
  if (ext === ".pdf") {
    const bytes = new Uint8Array(fs.readFileSync(filePath));
    const extracted = await extractText(bytes, { mergePages: false });
    const pages = Array.isArray(extracted.text)
      ? extracted.text
      : [String(extracted.text || "")];
    const records: DocumentRecord[] = [];
    pages.forEach((pageText, index) => {
      const cleaned = pageText.trim();
      if (cleaned) {
        records.push({ text: cleaned, page: index + 1 });
      }
    });
    return records;
  }
  return [];
}

export function splitText(
  text: string,
  chunkSize = 500,
  overlap = 50
): string[] {
  const parts: string[] = [];
  let start = 0;
  while (start < text.length) {
    const part = text.slice(start, start + chunkSize).trim();
    if (part) {
      parts.push(part);
    }
    start += chunkSize - overlap;
  }
  return parts;
}

async function embedTexts(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const ai = getGeminiClient();
  const vectors: number[][] = [];
  const batchSize = 16;

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const result = await ai.models.embedContent({
      model: EMBEDDING_MODEL,
      contents: batch,
    });
    const embeddings = result.embeddings ?? [];
    for (const emb of embeddings) {
      vectors.push(emb.values ?? []);
    }
  }

  if (vectors.length !== texts.length) {
    throw new Error(
      `Embedding count mismatch: expected ${texts.length}, received ${vectors.length}.`
    );
  }
  return vectors;
}

export function listDocumentFiles(): string[] {
  fs.mkdirSync(DOCUMENTS_DIR, { recursive: true });
  return fs
    .readdirSync(DOCUMENTS_DIR)
    .filter((name) => {
      const full = path.join(DOCUMENTS_DIR, name);
      const ext = path.extname(name).toLowerCase();
      return (
        fs.statSync(full).isFile() && (ext === ".txt" || ext === ".pdf")
      );
    })
    .sort((a, b) => a.localeCompare(b));
}

export function getStoreStats(): {
  files: string[];
  indexedFiles: string[];
  chunkCount: number;
} {
  return {
    files: listDocumentFiles(),
    indexedFiles: [...indexedFiles],
    chunkCount: chunks.length,
  };
}

export async function indexDocuments(): Promise<number> {
  const files = listDocumentFiles();
  const pending: Array<{
    id: string;
    text: string;
    metadata: { source: string; page?: number };
  }> = [];

  for (const filename of files) {
    const fullPath = path.join(DOCUMENTS_DIR, filename);
    const records = await loadFile(fullPath);
    records.forEach((record, recordIndex) => {
      const textChunks = splitText(record.text);
      textChunks.forEach((chunk, chunkIndex) => {
        const metadata: { source: string; page?: number } = {
          source: filename,
        };
        if (record.page !== undefined) {
          metadata.page = record.page;
        }
        pending.push({
          id: `${filename}_${recordIndex}_${chunkIndex}`,
          text: chunk,
          metadata,
        });
      });
    });
  }

  if (pending.length === 0) {
    chunks = [];
    indexedFiles = [];
    return 0;
  }

  const embeddings = await embedTexts(pending.map((item) => item.text));
  chunks = pending.map((item, idx) => ({
    ...item,
    embedding: embeddings[idx],
  }));
  indexedFiles = files;
  return chunks.length;
}

export async function retrieve(
  query: string,
  topK = TOP_K
): Promise<RetrievalMatch[]> {
  if (chunks.length === 0) {
    await indexDocuments();
  }
  if (chunks.length === 0) {
    return [];
  }

  const [queryVector] = await embedTexts([query]);
  const scored: RetrievalMatch[] = chunks.map((chunk) => ({
    text: chunk.text,
    metadata: chunk.metadata,
    similarity: cosineSimilarity(queryVector, chunk.embedding),
  }));

  scored.sort((a, b) => b.similarity - a.similarity);
  return scored.slice(0, Math.min(topK, scored.length));
}
