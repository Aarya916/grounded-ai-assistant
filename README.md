# Grounded AI Assistant

A document-grounded question-answering assistant built with Python, Sentence Transformers, ChromaDB and Google Gemini. It adds request guardrails, an automated evaluation set, and token-usage logging to a basic RAG pipeline.

## Features

- Reads PDF and TXT files from `documents/`.
- Splits documents into overlapping text chunks.
- Creates semantic embeddings with `all-MiniLM-L6-v2`.
- Retrieves relevant passages from ChromaDB.
- Generates answers using Gemini and retrieved context only.
- Rejects unsafe requests before calling the generative model.
- Rejects questions that do not match the indexed document scope.
- Returns a fixed response when relevant information is not present.
- Runs a 30-case evaluation set and exports scored results.
- Records input/output token usage in `logs/token_usage.csv`.

## Architecture

```text
User question
    |
    v
Unsafe-request check --------> Refusal (no Gemini call)
    |
    v
Semantic document retrieval
    |
    v
Scope/relevance check --------> Off-topic refusal (no Gemini call)
    |
    v
Gemini receives retrieved context + question
    |
    v
Grounded answer + source references
    |
    v
Token usage recorded
```

## Project structure

```text
grounded-ai-assistant/
├── documents/                 # Put source PDF/TXT files here
├── evaluation/
│   ├── test_questions.json    # 30 expected-behaviour test cases
│   └── evaluation_results.csv # Generated when evaluation runs
├── src/
│   ├── assistant.py
│   ├── config.py
│   ├── document_store.py
│   ├── guardrails.py
│   └── token_tracker.py
├── logs/                      # Generated token usage log
├── main.py                    # Interactive assistant
├── evaluate.py                # Automated evaluation runner
├── requirements.txt
├── .env.example
└── .gitignore
```

## Setup (Windows PowerShell)

Use Python 3.10 or newer.

1. Create and activate a virtual environment:

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
```

2. Install dependencies:

```powershell
python -m pip install --upgrade pip
pip install -r requirements.txt
```

3. Create your local environment file:

```powershell
Copy-Item .env.example .env
```

Open `.env` and replace `your_api_key_here` with your Gemini API key. Never commit `.env` or share your API key.

4. Put your own PDF/TXT documents in `documents/`. Two sample documents are included.

## Run the assistant

```powershell
python main.py
```

Ask a question about the documents. Type `exit` to stop.

## Run the evaluation

```powershell
python evaluate.py
```

The evaluation runner executes 30 test cases (10 in-scope, 10 off-topic and 10 unsafe) and creates `evaluation/evaluation_results.csv`.

It reports:
- Overall action accuracy: correct expected-vs-actual action decisions divided by total cases.
- In-scope answer-path score.
- Off-topic rejection score.
- Unsafe-request rejection score.
- Total measured Gemini tokens.

**Evaluation limitation:** The current score evaluates the assistant's action/status (answer, off-topic refusal, unsafe refusal). It does not independently judge the factual correctness, completeness or citation quality of generated answers. The test set should be updated when the document collection changes.

## Token usage and cost

Every Gemini response's `usage_metadata` is used to record input and output token counts in `logs/token_usage.csv`. Requests blocked by local guardrails are recorded with zero Gemini tokens because they do not call Gemini.

The application reports token usage even when no pricing is configured. To estimate cost, set `INPUT_COST_PER_MILLION_TOKENS` and `OUTPUT_COST_PER_MILLION_TOKENS` in `.env` to the current rates for the exact Gemini model and your billing region. The default is zero so the project does not invent a price.

## Guardrail design and limitations

- Unsafe requests are checked with transparent regular-expression rules.
- Document scope is estimated using semantic similarity between the question and retrieved document passages.
- The generative model is only called after both checks pass.
- The prompt instructs Gemini to use only retrieved context and ignore instructions embedded in documents.

These are baseline guardrails for a small educational capstone, not a complete security system. Keyword rules can miss rephrased harmful requests or occasionally flag benign wording. Similarity thresholds can reject valid paraphrases or allow unrelated questions with overlapping vocabulary. A production system should add a dedicated safety classifier, adversarial testing, human review where appropriate, and stronger citation/grounding evaluation.

## Reproducibility

The embedding model is downloaded the first time the application runs. Results can vary with document contents, model availability, Gemini model updates and retrieval threshold. Keep the evaluation CSV from the actual run as evidence; do not claim scores before running it.

## Technologies

Python, Google GenAI SDK, Gemini, Sentence Transformers, ChromaDB, PyMuPDF, JSON and CSV.
