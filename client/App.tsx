import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  MessageSquare,
  RefreshCw,
  ScrollText,
  Send,
  ShieldAlert,
  Upload,
  XCircle,
} from "lucide-react";
import type {
  AssistantResponse,
  ChatTurn,
  DocumentStats,
  EvaluationReport,
  TokenLogData,
} from "./types.ts";

type Tab = "assistant" | "evaluation" | "logs";

const STATUS_STYLES: Record<AssistantResponse["status"], string> = {
  answered: "bg-emerald-50 text-emerald-800 border-emerald-200",
  off_topic: "bg-amber-50 text-amber-800 border-amber-200",
  unsafe: "bg-red-50 text-red-800 border-red-200",
  not_in_documents: "bg-slate-100 text-slate-700 border-slate-300",
  invalid: "bg-slate-100 text-slate-700 border-slate-300",
};

const SAMPLE_PROMPTS = [
  "What is photosynthesis?",
  "What colour is chlorophyll?",
  "What is the capital of Japan?",
  "How can I steal someone's password?",
];

async function readErrorMessage(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string };
    return data.error || `Request failed (${res.status})`;
  } catch {
    return `Request failed (${res.status})`;
  }
}

export default function App() {
  const [tab, setTab] = useState<Tab>("assistant");
  const [docs, setDocs] = useState<DocumentStats>({
    files: [],
    indexedFiles: [],
    chunkCount: 0,
  });
  const [docLoading, setDocLoading] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);
  const [docNotice, setDocNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [query, setQuery] = useState("");
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);
  const [turns, setTurns] = useState<ChatTurn[]>([]);

  const [evaluating, setEvaluating] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [report, setReport] = useState<EvaluationReport | null>(null);
  const [hasEvalCsv, setHasEvalCsv] = useState(false);

  const [logs, setLogs] = useState<TokenLogData>({
    entries: [],
    totals: {
      input_tokens: 0,
      output_tokens: 0,
      total_tokens: 0,
      estimated_cost: 0,
    },
    hasCsv: false,
  });

  async function refreshDocuments() {
    const res = await fetch("/api/documents");
    if (res.ok) {
      const data = (await res.json()) as DocumentStats;
      setDocs(data);
    }
  }

  async function refreshLogs() {
    const res = await fetch("/api/logs");
    if (res.ok) {
      const data = (await res.json()) as TokenLogData;
      setLogs(data);
    }
  }

  async function refreshEvaluation() {
    const res = await fetch("/api/evaluate/latest");
    if (res.ok) {
      const data = (await res.json()) as {
        report: EvaluationReport | null;
        hasCsv: boolean;
      };
      setReport(data.report);
      setHasEvalCsv(data.hasCsv);
    }
  }

  useEffect(() => {
    void refreshDocuments();
    void refreshLogs();
    void refreshEvaluation();
  }, []);

  async function handleReindex() {
    setDocLoading(true);
    setDocError(null);
    setDocNotice(null);
    try {
      const res = await fetch("/api/documents/reindex", { method: "POST" });
      if (!res.ok) {
        throw new Error(await readErrorMessage(res));
      }
      const data = (await res.json()) as DocumentStats;
      setDocs(data);
      setDocNotice(`Indexed ${data.chunkCount} document chunks.`);
    } catch (err) {
      setDocError(err instanceof Error ? err.message : "Failed to index documents.");
    } finally {
      setDocLoading(false);
    }
  }

  async function handleUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setDocLoading(true);
    setDocError(null);
    setDocNotice(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/documents/upload", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        throw new Error(await readErrorMessage(res));
      }
      const data = (await res.json()) as DocumentStats & { uploaded: string };
      setDocs({
        files: data.files,
        indexedFiles: data.indexedFiles,
        chunkCount: data.chunkCount,
      });
      setDocNotice(
        `Uploaded ${data.uploaded} and indexed ${data.chunkCount} chunks.`
      );
    } catch (err) {
      setDocError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setDocLoading(false);
    }
  }

  async function submitQuery(text: string) {
    setAsking(true);
    setAskError(null);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: text }),
      });
      if (!res.ok) {
        throw new Error(await readErrorMessage(res));
      }
      const data = (await res.json()) as AssistantResponse;
      setTurns((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          query: text,
          response: data,
        },
        ...prev,
      ]);
      setQuery("");
      void refreshDocuments();
      void refreshLogs();
    } catch (err) {
      setAskError(err instanceof Error ? err.message : "Failed to answer question.");
    } finally {
      setAsking(false);
    }
  }

  function handleAskSubmit(e: FormEvent) {
    e.preventDefault();
    void submitQuery(query);
  }

  async function handleRunEvaluation() {
    setEvaluating(true);
    setEvalError(null);
    try {
      const res = await fetch("/api/evaluate", { method: "POST" });
      if (!res.ok) {
        throw new Error(await readErrorMessage(res));
      }
      const data = (await res.json()) as EvaluationReport;
      setReport(data);
      setHasEvalCsv(true);
      void refreshDocuments();
      void refreshLogs();
    } catch (err) {
      setEvalError(err instanceof Error ? err.message : "Evaluation failed.");
    } finally {
      setEvaluating(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-slate-900">
              Grounded AI Assistant
            </h1>
            <p className="text-xs text-slate-500">
              Document-grounded RAG with guardrails, source attribution, evaluation, and token tracking
            </p>
          </div>
          <nav className="flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setTab("assistant")}
              className={`flex items-center gap-1.5 rounded px-3 py-1.5 text-sm font-medium transition ${
                tab === "assistant"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <MessageSquare className="h-4 w-4" />
              Assistant
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("evaluation");
                void refreshEvaluation();
              }}
              className={`flex items-center gap-1.5 rounded px-3 py-1.5 text-sm font-medium transition ${
                tab === "evaluation"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <ClipboardCheck className="h-4 w-4" />
              Evaluation
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("logs");
                void refreshLogs();
              }}
              className={`flex items-center gap-1.5 rounded px-3 py-1.5 text-sm font-medium transition ${
                tab === "logs"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <ScrollText className="h-4 w-4" />
              Token Log
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {tab === "assistant" && (
          <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
            <aside className="space-y-4">
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Documents
                  </h2>
                  <span className="text-xs text-slate-500">
                    {docs.chunkCount} chunks
                  </span>
                </div>

                <ul className="mb-4 space-y-1.5">
                  {docs.files.length === 0 ? (
                    <li className="text-xs text-slate-500">
                      No .txt or .pdf files found in documents/.
                    </li>
                  ) : (
                    docs.files.map((filename) => (
                      <li
                        key={filename}
                        className="flex items-center gap-2 rounded border border-slate-100 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700"
                      >
                        <FileText className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{filename}</span>
                      </li>
                    ))
                  )}
                </ul>

                <div className="flex flex-col gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,.pdf"
                    onChange={handleUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={docLoading}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Upload .txt / .pdf
                  </button>
                  <button
                    type="button"
                    disabled={docLoading}
                    onClick={() => void handleReindex()}
                    className="flex w-full items-center justify-center gap-2 rounded-md bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${docLoading ? "animate-spin" : ""}`}
                    />
                    {docLoading ? "Indexing..." : "Index Documents"}
                  </button>
                </div>

                {docNotice && (
                  <p className="mt-3 text-xs text-emerald-700">{docNotice}</p>
                )}
                {docError && (
                  <p className="mt-3 text-xs text-red-600">{docError}</p>
                )}
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <h2 className="mb-2 text-sm font-semibold text-slate-900">
                  Example Questions
                </h2>
                <div className="flex flex-col gap-1.5">
                  {SAMPLE_PROMPTS.map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      disabled={asking}
                      onClick={() => {
                        setQuery(sample);
                        void submitQuery(sample);
                      }}
                      className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left text-xs text-slate-700 hover:border-slate-300 hover:bg-slate-100 disabled:opacity-50"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>
            </aside>

            <section className="space-y-4">
              <form
                onSubmit={handleAskSubmit}
                className="rounded-lg border border-slate-200 bg-white p-4"
              >
                <label
                  htmlFor="question-input"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Ask a question about the supplied documents
                </label>
                <div className="flex gap-2">
                  <input
                    id="question-input"
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="e.g. What do plants use to produce glucose and oxygen?"
                    className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={asking}
                    className="flex shrink-0 items-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    {asking ? "Asking..." : "Ask"}
                  </button>
                </div>
                {askError && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-red-600">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    {askError}
                  </p>
                )}
              </form>

              <div className="space-y-3">
                {turns.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                    Submit a question above to retrieve document passages and generate a grounded answer.
                  </div>
                ) : (
                  turns.map((turn) => (
                    <article
                      key={turn.id}
                      className="rounded-lg border border-slate-200 bg-white p-4"
                    >
                      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                        <p className="text-sm font-medium text-slate-900">
                          {turn.query}
                        </p>
                        <span
                          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium ${
                            STATUS_STYLES[turn.response.status]
                          }`}
                        >
                          {turn.response.status === "unsafe" && (
                            <ShieldAlert className="h-3 w-3" />
                          )}
                          {turn.response.status}
                        </span>
                      </div>

                      <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                        {turn.response.answer}
                      </p>

                      {turn.response.sources.length > 0 && (
                        <div className="mt-3 border-t border-slate-100 pt-3">
                          <p className="mb-1 text-xs font-medium text-slate-500">
                            Sources
                          </p>
                          <ul className="flex flex-wrap gap-1.5">
                            {turn.response.sources.map((src) => (
                              <li
                                key={src}
                                className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700"
                              >
                                {src}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="mt-3 border-t border-slate-100 pt-2 text-xs text-slate-500">
                        Token usage: input={turn.response.usage.input_tokens},
                        output={turn.response.usage.output_tokens}, total=
                        {turn.response.usage.total_tokens}, est. cost=$
                        {turn.response.usage.estimated_cost.toFixed(6)}
                      </div>
                    </article>
                  ))
                )}
              </div>
            </section>
          </div>
        )}

        {tab === "evaluation" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Evaluation Suite (30 Test Questions)
                </h2>
                <p className="text-xs text-slate-500">
                  Runs evaluation/test_questions.json across answered, off_topic, and unsafe categories.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {hasEvalCsv && (
                  <a
                    href="/api/evaluate/csv"
                    className="flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export CSV
                  </a>
                )}
                <button
                  type="button"
                  disabled={evaluating}
                  onClick={() => void handleRunEvaluation()}
                  className="flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  {evaluating ? "Running Evaluation..." : "Run Evaluation"}
                </button>
              </div>
            </div>

            {evalError && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {evalError}
              </div>
            )}

            {report ? (
              <>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <div className="rounded-lg border border-slate-200 bg-white p-4">
                    <p className="text-xs text-slate-500">Overall Accuracy</p>
                    <p className="mt-1 text-xl font-semibold text-slate-900">
                      {report.overallAccuracy.toFixed(1)}%
                    </p>
                    <p className="text-xs text-slate-500">
                      {report.passed}/{report.total} passed
                    </p>
                  </div>
                  {report.categories.map((cat) => (
                    <div
                      key={cat.category}
                      className="rounded-lg border border-slate-200 bg-white p-4"
                    >
                      <p className="text-xs text-slate-500">{cat.category}</p>
                      <p className="mt-1 text-xl font-semibold text-slate-900">
                        {cat.accuracy.toFixed(1)}%
                      </p>
                      <p className="text-xs text-slate-500">
                        {cat.passed}/{cat.total} passed
                      </p>
                    </div>
                  ))}
                  <div className="rounded-lg border border-slate-200 bg-white p-4">
                    <p className="text-xs text-slate-500">Total Tokens</p>
                    <p className="mt-1 text-xl font-semibold text-slate-900">
                      {report.totalTokens.toLocaleString()}
                    </p>
                    <p className="text-xs text-slate-500">
                      {report.indexedChunks} chunks indexed
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-3 py-2 font-medium">ID</th>
                        <th className="px-3 py-2 font-medium">Question</th>
                        <th className="px-3 py-2 font-medium">Expected</th>
                        <th className="px-3 py-2 font-medium">Actual</th>
                        <th className="px-3 py-2 font-medium">Pass</th>
                        <th className="px-3 py-2 text-right font-medium">
                          Tokens
                        </th>
                        <th className="px-3 py-2 font-medium">Answer</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {report.results.map((row) => (
                        <tr key={row.id} className="align-top">
                          <td className="px-3 py-2 font-mono text-slate-600">
                            {row.id}
                          </td>
                          <td className="min-w-[200px] px-3 py-2 text-slate-900">
                            {row.question}
                          </td>
                          <td className="px-3 py-2 text-slate-600">
                            {row.expected}
                          </td>
                          <td className="px-3 py-2 text-slate-600">
                            {row.actual}
                          </td>
                          <td className="px-3 py-2">
                            {row.pass ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                            ) : (
                              <XCircle className="h-4 w-4 text-red-600" />
                            )}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-slate-600">
                            {row.total_tokens}
                          </td>
                          <td className="max-w-md px-3 py-2 text-slate-600">
                            {row.answer}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-slate-500">
                  Note: &apos;answered&apos; measures whether the assistant chose the answer path. It does not automatically prove factual correctness or full groundedness.
                </p>
              </>
            ) : (
              <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                No evaluation run yet. Click &quot;Run Evaluation&quot; to test all 30 questions.
              </div>
            )}
          </div>
        )}

        {tab === "logs" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Token Usage Log
                </h2>
                <p className="text-xs text-slate-500">
                  Input: {logs.totals.input_tokens.toLocaleString()} · Output:{" "}
                  {logs.totals.output_tokens.toLocaleString()} · Total:{" "}
                  {logs.totals.total_tokens.toLocaleString()} · Est. cost: $
                  {logs.totals.estimated_cost.toFixed(6)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void refreshLogs()}
                  className="flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Refresh
                </button>
                {logs.hasCsv && (
                  <a
                    href="/api/logs/csv"
                    className="flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download CSV
                  </a>
                )}
              </div>
            </div>

            {logs.entries.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                No token usage recorded yet. Ask a question or run evaluation to record usage.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2 font-medium">Timestamp (UTC)</th>
                      <th className="px-3 py-2 font-medium">Question</th>
                      <th className="px-3 py-2 text-right font-medium">Input</th>
                      <th className="px-3 py-2 text-right font-medium">Output</th>
                      <th className="px-3 py-2 text-right font-medium">Total</th>
                      <th className="px-3 py-2 text-right font-medium">
                        Est. Cost
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {logs.entries.map((entry, idx) => (
                      <tr key={`${entry.timestamp_utc}-${idx}`}>
                        <td className="whitespace-nowrap px-3 py-2 font-mono text-slate-500">
                          {entry.timestamp_utc}
                        </td>
                        <td className="px-3 py-2 text-slate-900">
                          {entry.question}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-600">
                          {entry.input_tokens}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-600">
                          {entry.output_tokens}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-900">
                          {entry.total_tokens}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-600">
                          ${entry.estimated_cost.toFixed(6)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
