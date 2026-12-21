import os
from dotenv import load_dotenv

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
INPUT_COST_PER_MILLION = float(os.getenv("INPUT_COST_PER_MILLION_TOKENS", "0"))
OUTPUT_COST_PER_MILLION = float(os.getenv("OUTPUT_COST_PER_MILLION_TOKENS", "0"))

DOCUMENTS_DIR = "documents"
CHROMA_DIR = "chroma_db"
COLLECTION_NAME = "grounded_assistant"
SIMILARITY_THRESHOLD = 0.40
TOP_K = 3
