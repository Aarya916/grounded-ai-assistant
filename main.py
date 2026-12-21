from src.document_store import index_documents
from src.assistant import answer_question

def main():
    print("=" * 55)
    print("GROUNDED AI ASSISTANT")
    print("=" * 55)
    count = index_documents()
    print(f"Document chunks indexed: {count}")
    print("Ask questions about the supplied documents. Type 'exit' to stop.")

    while True:
        query = input("\nYou: ").strip()
        if query.lower() in {"exit", "quit"}:
            print("Goodbye!")
            break
        result = answer_question(query)
        print(f"\nAssistant ({result['status']}): {result['answer']}")
        if result["sources"]:
            print("Sources:")
            for source in result["sources"]:
                print(f"- {source}")
        usage = result["usage"]
        print(f"Token usage: input={usage['input_tokens']}, "
              f"output={usage['output_tokens']}, total={usage['total_tokens']}")

if __name__ == "__main__":
    main()
