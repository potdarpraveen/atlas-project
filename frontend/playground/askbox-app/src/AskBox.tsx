import { useEffect, useState, type FormEvent, type KeyboardEvent } from "react";

export type AskState = "idle" | "sending" | "error" | "done";

export function validateQuestion(query: string): string | null {
  const trimmed = query.trim();

  if (!trimmed) return "Question cannot be blank.";
  if (trimmed.length < 3) return "Question must be at least 3 characters.";
  if (trimmed.length > 500) return "Question must be 500 characters or fewer.";
  return null;
}

async function fakeSend(q: string): Promise<void> {
  void q;
  await new Promise<void>((resolve) => setTimeout(resolve, 4000));

  if (Math.random() < 1 / 3) {
    throw new Error("The request failed. Please try again.");
  }
}

export async function fakeLoad(id: string, signal: AbortSignal): Promise<{ id: string; title: string }> {
  const delay = Math.floor(Math.random() * 1001);

  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => resolve(), delay);

    signal.addEventListener("abort", () => {
      clearTimeout(timeout);
      reject(new DOMException("The request was aborted.", "AbortError"));
    }, { once: true });
  });

  if (signal.aborted) throw new DOMException("The request was aborted.", "AbortError");
  return { id, title: `Document ${id.toUpperCase()}` };
}

export default function AskBox() {
  const [state, setState] = useState<{ status: AskState }>({ status: "idle" });
  const [query, setQuery] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [documentId, setDocumentId] = useState("a");
  const [documentTitle, setDocumentTitle] = useState<string | null>(null);
  const [documentLoading, setDocumentLoading] = useState(true);

  useEffect(() => {
    if (state.status !== "sending") return;

    console.log("Elapsed timer setup");
    setElapsedSeconds(0);
    const timer = setInterval(() => {
      setElapsedSeconds((seconds) => seconds + 1);
    }, 1000);

    return () => {
      console.log("Elapsed timer cleanup");
      clearInterval(timer);
    };
  }, [state.status]);

  useEffect(() => {
    const controller = new AbortController();

    console.log(`Document load setup: ${documentId}`);
    setDocumentLoading(true);
    setDocumentTitle(null);

    void fakeLoad(documentId, controller.signal).then(
      (document) => {
        if (!controller.signal.aborted) {
          setDocumentTitle(document.title);
          setDocumentLoading(false);
        }
      },
      (error: unknown) => {
        if (!controller.signal.aborted && error instanceof Error) {
          setDocumentLoading(false);
        }
      },
    );

    return () => {
      console.log(`Document load cleanup: ${documentId}`);
      controller.abort();
    };
  }, [documentId]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state.status === "sending") return;

    const error = validateQuestion(query);
    if (error) {
      setValidationError(error);
      return;
    }

    setValidationError(null);
    setState({ status: "sending" });

    try {
      await fakeSend(query);
      setQuery("");
      setState({ status: "done" });
    } catch {
      setState({ status: "error" });
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  function renderStatus() {
    switch (state.status) {
      case "idle":
        return <p className="min-h-12 text-sm text-slate-600">Ready to send.</p>;
      case "sending":
        return <p role="status" className="min-h-12 text-sm text-blue-700">Sending...</p>;
      case "error":
        return <p role="alert" className="min-h-12 text-sm text-red-700">The request failed. Please try again.</p>;
      case "done":
        return <p role="status" className="min-h-12 text-sm text-emerald-700">Request sent.</p>;
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-6 font-sans">
      <section
        aria-label="Ask box"
        className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-lg"
      >
        <h1 className="mb-5 text-xl font-semibold text-slate-950">Ask box</h1>

        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor="query" className="mb-2 block text-sm font-medium text-slate-700">
            Question
          </label>
          <textarea
            id="query"
            name="query"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              if (validationError) setValidationError(null);
            }}
            onKeyDown={handleKeyDown}
            aria-describedby="query-help query-error"
            aria-invalid={validationError ? true : undefined}
            className="mb-2 min-h-24 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-950 outline-none focus:border-slate-700 disabled:cursor-not-allowed disabled:bg-slate-100"
            disabled={state.status === "sending"}
          />
          <div id="query-help" className="mb-3 flex justify-between text-xs text-slate-500">
            <span>3 to 500 characters</span>
            <span>{query.length}/500</span>
          </div>
          {validationError && (
            <p id="query-error" role="alert" className="mb-3 text-sm text-red-700">
              {validationError}
            </p>
          )}

          {renderStatus()}

          {state.status === "sending" && (
            <p
              role="timer"
              aria-live="polite"
              className="mb-3 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-center text-sm font-semibold text-blue-800"
            >
              Elapsed: {elapsedSeconds}s
            </p>
          )}

          <button
          type="submit"
          disabled={state.status === "sending"}
          className="w-full rounded-md bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {state.status === "sending" ? "Sending..." : "Send"}
          </button>
        </form>

        <section aria-label="Document loader" className="mt-6 border-t border-slate-200 pt-5">
          <div className="mb-3 flex gap-2">
            {(["a", "b"] as const).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setDocumentId(id)}
                disabled={documentId === id && documentLoading}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 disabled:opacity-50"
              >
                Load {id.toUpperCase()}
              </button>
            ))}
          </div>

          {documentLoading ? (
            <p className="text-sm text-slate-600">Loading document...</p>
          ) : (
            <p className="text-sm font-medium text-slate-950">{documentTitle}</p>
          )}
        </section>
      </section>
    </main>
  );
}
