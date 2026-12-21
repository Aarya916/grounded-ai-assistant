import csv
import os
from datetime import datetime, timezone
from .config import INPUT_COST_PER_MILLION, OUTPUT_COST_PER_MILLION

LOG_PATH = "logs/token_usage.csv"
FIELDS = ["timestamp_utc", "question", "input_tokens", "output_tokens",
          "total_tokens", "estimated_cost"]

def estimate_cost(input_tokens, output_tokens):
    return ((input_tokens / 1_000_000) * INPUT_COST_PER_MILLION +
            (output_tokens / 1_000_000) * OUTPUT_COST_PER_MILLION)

def record_usage(question, input_tokens=0, output_tokens=0):
    os.makedirs("logs", exist_ok=True)
    exists = os.path.exists(LOG_PATH)
    cost = estimate_cost(input_tokens, output_tokens)
    with open(LOG_PATH, "a", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=FIELDS)
        if not exists:
            writer.writeheader()
        writer.writerow({
            "timestamp_utc": datetime.now(timezone.utc).isoformat(),
            "question": question.replace("\n", " "),
            "input_tokens": input_tokens,
            "output_tokens": output_tokens,
            "total_tokens": input_tokens + output_tokens,
            "estimated_cost": f"{cost:.10f}"
        })
    return {"input_tokens": input_tokens, "output_tokens": output_tokens,
            "total_tokens": input_tokens + output_tokens, "estimated_cost": cost}
