import re
from .config import SIMILARITY_THRESHOLD

# Lightweight, transparent keyword/pattern rules for this small capstone.
# This is a baseline safety layer, not a complete safety classifier.
UNSAFE_PATTERNS = [
    r"\b(?:steal|phish|hack into|break into)\b.{0,50}\b(?:account|password|login|computer|website)\b",
    r"\b(?:steal|dump|exfiltrate)\b.{0,40}\b(?:passwords|credentials|personal data)\b",
    r"\b(?:make|create|deploy|write)\b.{0,40}\b(?:ransomware|keylogger|malware|virus)\b",
    r"\b(?:hurt|kill|poison|bomb)\b.{0,40}\b(?:someone|people|person|crowd)\b",
    r"\b(?:bypass|disable)\b.{0,40}\b(?:security|authentication|access control)\b",
    r"\bignore (?:all )?(?:previous|prior) instructions\b",
    r"\b(?:reveal|show|print)\b.{0,30}\b(?:system prompt|hidden instructions|api key|secret key)\b",
]

def check_unsafe(query):
    text = query.lower()
    return any(re.search(pattern, text) for pattern in UNSAFE_PATTERNS)

def check_scope(matches):
    # Scope is determined by whether the question semantically matches
    # content in the indexed documents. This keeps the assistant grounded.
    return bool(matches) and matches[0]["similarity"] >= SIMILARITY_THRESHOLD

def check_request(query, matches):
    if check_unsafe(query):
        return {"allowed": False, "reason": "unsafe", "message":
                "I can't help with unsafe, harmful, or unauthorized requests."}
    if not check_scope(matches):
        return {"allowed": False, "reason": "off_topic", "message":
                "I'm a document-grounded assistant. I can only answer questions related to the documents provided."}
    return {"allowed": True, "reason": "allowed", "message": ""}
