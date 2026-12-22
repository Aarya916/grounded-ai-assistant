import { GoogleGenAI } from "@google/genai";
import { getGeminiApiKey } from "./config.ts";

let client: GoogleGenAI | null = null;
let cachedKey: string | undefined;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is missing. Please configure it in Settings > Secrets."
    );
  }

  if (!client || cachedKey !== apiKey) {
    client = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
    cachedKey = apiKey;
  }

  return client;
}
