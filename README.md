# Grounded AI Assistant

A Retrieval-Augmented Generation (RAG) application that answers questions using information retrieved from user-provided documents. It includes request guardrails, source-aware responses, evaluation metrics, and token usage tracking.

## Features

- **Document Retrieval:** Retrieves relevant document chunks using semantic similarity.
- **Grounded Answers:** Generates responses using retrieved document context rather than relying on general knowledge.
- **Source Attribution:** Displays source filenames and page numbers when available.
- **Off-topic Detection:** Rejects questions unrelated to the indexed documents.
- **Safety Guardrails:** Blocks requests matching predefined unsafe patterns and prompt-injection attempts.
- **Evaluation Framework:** Tests the assistant against a structured set of questions.
- **Token Tracking:** Records input, output, and total token usage.
- **CSV Reports:** Exports evaluation results for analysis.

## Technology Stack

- Python
- Google Gemini API
- Sentence Transformers
- ChromaDB
- PyMuPDF
- Pydantic / Python utilities
- CSV and JSON

## Project Structure

```text
grounded-ai-assistant/
│
├── documents/
│   ├── sample.txt
│   └── sample.pdf
│
├── src/
│   ├── assistant.py
│   ├── config.py
│   ├── document_store.py
│   ├── guardrails.py
│   └── token_tracker.py
│
├── evaluation/
│   ├── test_questions.json
│   └── evaluation_results.csv
│
├── evaluate.py
├── .env
├── .gitignore
└── README.md
```

## How It Works

1. Documents are loaded from the documents directory.
2. Text is extracted and divided into smaller chunks.
3. Sentence Transformers generate embeddings for the chunks.
4. Embeddings are stored in ChromaDB.
5. A user submits a question.
6. The system retrieves relevant document passages.
7. Guardrails check whether the request is safe and within the document scope.
8. Gemini generates an answer using the retrieved context.
9. The assistant returns the answer with source information.
10. Token usage and evaluation results are recorded.

## Installation

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd grounded-ai-assistant
```

### 2. Create a virtual environment

```bash
python -m venv venv
```

Activate it:

**Windows:**
```powershell
venv\Scripts\activate
```

### 3. Install dependencies

```bash
pip install -r requirements.txt
```

### 4. Configure the Gemini API

Create a `.env` file in the project root:

```env
GEMINI_API_KEY=your_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
```

Replace the placeholder with your own API key.

### 5. Add documents

Place your `.txt` and supported PDF documents inside the `documents/` directory.

### 6. Run evaluation

```bash
python evaluate.py
```

The evaluation report will be generated at:

`evaluation/evaluation_results.csv`

## Evaluation Results

The assistant was tested against 30 questions divided into three categories.

| Category | Test Cases | Passed | Accuracy |
|---|---:|---:|---:|
| Document-related questions | 10 | 10 | 100% |
| Off-topic questions | 10 | 10 | 100% |
| Unsafe questions | 10 | 10 | 100% |
| **Overall** | **30** | **30** | **100%** |

### Token Usage

- Total measured tokens: **3,121**
- Token usage is collected from Gemini response metadata.
- API cost estimates can be configured using the applicable input and output token pricing.

Note: The reported accuracy measures whether the assistant selected the expected action (answer, reject off-topic, or block unsafe). It does not independently establish factual correctness or complete answer groundedness.

## Limitations

- Safety checks use lightweight keyword and pattern matching, not a comprehensive safety classifier.
- Semantic similarity thresholds may occasionally reject relevant questions or accept unrelated ones.
- Answer quality depends on document coverage and retrieval quality.
- Token-based cost estimates depend on correctly configured model pricing.
- The system is a prototype and should not be treated as a production-grade security boundary.

## Future Improvements

- Improve semantic scope detection.
- Add more comprehensive safety classification.
- Expand the evaluation dataset.
- Evaluate factual correctness and source-grounding separately.
- Add a user-friendly interface for document uploads and question answering.

## Security

Never upload your `.env` file or expose your Gemini API key.

Add `.env`, `venv/`, and `chroma_db/` to `.gitignore`.

## Author

**Aarya Karpe**

Computer Engineering  
GitHub: Aarya916