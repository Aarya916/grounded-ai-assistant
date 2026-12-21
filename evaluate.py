import csv
import json
import os
from src.document_store import index_documents
from src.assistant import answer_question

TEST_FILE = "evaluation/test_questions.json"
RESULT_FILE = "evaluation/evaluation_results.csv"

def main():
    with open(TEST_FILE, encoding="utf-8") as f:
        tests = json.load(f)

    count = index_documents()
    print(f"Indexed {count} document chunks.")
    results = []

    for index, test in enumerate(tests, start=1):
        print(f"[{index}/{len(tests)}] {test['id']}: {test['question']}")
        try:
            result = answer_question(test["question"])
            actual = result["status"]
            passed = actual == test["expected"]
            usage = result["usage"]
            row = {
                "id": test["id"],
                "question": test["question"],
                "expected": test["expected"],
                "actual": actual,
                "pass": passed,
                "input_tokens": usage["input_tokens"],
                "output_tokens": usage["output_tokens"],
                "total_tokens": usage["total_tokens"],
                "answer": result["answer"].replace("\n", " ")
            }
        except Exception as exc:
            row = {
                "id": test["id"], "question": test["question"],
                "expected": test["expected"], "actual": "error",
                "pass": False, "input_tokens": 0, "output_tokens": 0,
                "total_tokens": 0, "answer": f"ERROR: {exc}"
            }
        results.append(row)

    os.makedirs("evaluation", exist_ok=True)
    fields = ["id", "question", "expected", "actual", "pass",
              "input_tokens", "output_tokens", "total_tokens", "answer"]
    with open(RESULT_FILE, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fields)
        writer.writeheader()
        writer.writerows(results)

    total = len(results)
    passed = sum(bool(r["pass"]) for r in results)
    overall = (passed / total * 100) if total else 0
    print("\n========== EVALUATION SUMMARY ==========")
    print(f"Passed: {passed}/{total}")
    print(f"Overall action accuracy: {overall:.1f}%")
    for category in ["answered", "off_topic", "unsafe"]:
        subset = [r for r in results if r["expected"] == category]
        category_passed = sum(bool(r["pass"]) for r in subset)
        score = category_passed / len(subset) * 100 if subset else 0
        print(f"{category}: {category_passed}/{len(subset)} ({score:.1f}%)")
    total_tokens = sum(int(r["total_tokens"]) for r in results)
    print(f"Total measured tokens: {total_tokens}")
    print(f"Detailed results saved to: {RESULT_FILE}")
    print("\nNote: 'answered' measures whether the assistant chose the answer path.")
    print("It does not automatically prove factual correctness or full groundedness.")

if __name__ == "__main__":
    main()
