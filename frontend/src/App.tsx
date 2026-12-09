import { Component, Suspense, useEffect, useRef, useState, type ErrorInfo, type ReactNode, type FormEvent } from "react";
import {
  QueryClient,
  QueryClientProvider,
  QueryErrorResetBoundary,
  useMutation,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";

export type DocumentOut = {
  id: string;
  title: string;
  text: string;
  source: "markdown" | "csv" | "api";
  created_at: string;
};

export class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

export class DocumentTimeoutError extends Error {
  constructor() {
    super("The document request timed out. Try again.");
    this.name = "DocumentTimeoutError";
  }
}

export async function getDocument(id: string, signal?: AbortSignal): Promise<DocumentOut> {
  const timeout = AbortSignal.timeout(3_000);
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;

  try {
    const response = await fetch(`/api/documents/${encodeURIComponent(id)}`, {
      signal: requestSignal,
    });
    if (!response.ok) {
      throw new HttpError(response.status, `Request failed: ${response.status}`);
    }
    return await response.json() as Promise<DocumentOut>;
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new DocumentTimeoutError();
    }
    throw error;
  }
}

export type StreamEvent = {
  event: string;
  data: string;
};

export function parseSseChunk(buffer: string): { events: StreamEvent[]; remainder: string } {
  const frames = buffer.split("\n\n");
  const remainder = frames.pop() ?? "";
  const events: StreamEvent[] = [];

  for (const frame of frames) {
    let event = "message";
    const data: string[] = [];

    for (const line of frame.split("\n")) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      if (line.startsWith("data:")) data.push(line.slice(5).trimStart());
    }

    if (data.length) events.push({ event, data: data.join("\n") });
  }

  return { events, remainder };
}

export async function listDocuments(): Promise<DocumentOut[]> {
  const response = await fetch("/api/documents");
  if (!response.ok) {
    throw new HttpError(response.status, `Request failed: ${response.status}`);
  }
  const data: unknown = await response.json();
  if (!Array.isArray(data)) throw new Error("Invalid documents response.");
  return data as DocumentOut[];
}

export async function createDocument(input: {
  title: string;
  text: string;
  source: "markdown" | "csv" | "api";
}): Promise<DocumentOut> {
  const response = await fetch("/api/documents", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new HttpError(response.status, `Request failed: ${response.status}`);
  }
  return response.json() as Promise<DocumentOut>;
}

export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof HttpError && error.status >= 400 && error.status < 500) return false;
  return failureCount < 3;
}

export function useDocuments() {
  return useQuery({
    queryKey: ["documents"],
    queryFn: listDocuments,
    staleTime: 30_000,
    retry: shouldRetry,
  });
}

export function useCreateDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createDocument,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["documents"] });
    },
  });
}

type PanelErrorBoundaryProps = {
  children: ReactNode;
  onReset: () => void;
};

type PanelErrorBoundaryState = { error: Error | null };

export class PanelErrorBoundary extends Component<PanelErrorBoundaryProps, PanelErrorBoundaryState> {
  state: PanelErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): PanelErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Document panel failed", error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div className="panel-error" role="alert">
        <strong>Document unavailable</strong>
        <p>{this.state.error.message}</p>
        <button
          type="button"
          onClick={() => {
            this.props.onReset();
            this.setState({ error: null });
          }}
        >
          Retry
        </button>
      </div>
    );
  }
}

export function documentQuery(id: string) {
  return {
    queryKey: ["document", id] as const,
    queryFn: ({ signal }: { signal: AbortSignal }) => getDocument(id, signal),
    retry: (failureCount: number, error: unknown) => {
      if (error instanceof HttpError && error.status >= 400 && error.status < 500) return false;
      return failureCount < 2;
    },
  };
}

function ReactSuspensePanel({ id }: { id: string }) {
  return (
    <Suspense fallback={<div className="document-skeleton" role="status">Loading document...</div>}>
      <DocumentPanel id={id} />
    </Suspense>
  );
}

function DocumentPanel({ id }: { id: string }) {
  const { data: document } = useSuspenseQuery(documentQuery(id));

  return (
    <article className="document-panel" aria-live="polite">
      <span className="document-source">{document.source}</span>
      <h2>{document.title}</h2>
      <p>{document.text}</p>
      <dl>
        <div>
          <dt>ID</dt>
          <dd>{document.id}</dd>
        </div>
        <div>
          <dt>Created</dt>
          <dd>{new Date(document.created_at).toLocaleString()}</dd>
        </div>
      </dl>
    </article>
  );
}

type ChatMessage = {
  id: number;
  kind: "user" | "assistant" | "error" | "status";
  text: string;
};

function StreamChat() {
  const [prompt, setPrompt] = useState("Stream a fake answer");
  const [fail, setFail] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streamingText, setStreamingText] = useState("");
  const [status, setStatus] = useState("Ready");
  const controllerRef = useRef<AbortController | null>(null);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = prompt.trim();
    if (!question || isStreaming) return;

    const controller = new AbortController();
    controllerRef.current = controller;
    setMessages((current) => [
      ...current,
      { id: Date.now(), kind: "user", text: question },
    ]);
    setStreamingText("");
    setStatus("Connecting...");
    setIsStreaming(true);

    try {
      const response = await fetch(`/stream-demo/stream?fail=${fail}`, {
        method: "POST",
        headers: { Accept: "text/event-stream" },
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        throw new Error(`Stream request failed: ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let received = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const parsed = parseSseChunk(buffer);
        buffer = parsed.remainder;

        for (const frame of parsed.events) {
          const payload = JSON.parse(frame.data) as { text?: string; stage?: string; message?: string };

          if (frame.event === "status") {
            setStatus(payload.stage === "writing" ? "Writing answer..." : "Ready");
          } else if (frame.event === "token" && payload.text) {
            received += `${payload.text} `;
            setStreamingText(received);
          } else if (frame.event === "error") {
            const errorText = payload.message ?? "The stream reported an error.";
            setMessages((current) => [
              ...current,
              ...(received.trim()
                ? [{ id: Date.now() - 1, kind: "assistant" as const, text: received.trim() }]
                : []),
              { id: Date.now(), kind: "error", text: errorText },
            ]);
            setStreamingText("");
            setStatus("Stream failed");
          } else if (frame.event === "done") {
            if (received.trim()) {
              setMessages((current) => [
                ...current,
                { id: Date.now(), kind: "assistant", text: received.trim() },
              ]);
              setStreamingText("");
            }
            setStatus("Complete");
          }
        }
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setStatus("Stopped");
      } else {
        const message = error instanceof Error ? error.message : "Could not open the stream.";
        setMessages((current) => [
          ...current,
          { id: Date.now(), kind: "error", text: message },
        ]);
        setStatus("Connection error");
      }
    } finally {
      controllerRef.current = null;
      setIsStreaming(false);
    }
  }

  function stopStream() {
    controllerRef.current?.abort();
  }

  return (
    <section className="chat-console" aria-label="SSE chat">
      <div className="chat-heading">
        <div>
          <p className="eyebrow">LIVE STREAM</p>
          <h2>Fake answer chat</h2>
        </div>
        <div className="chat-controls">
          <label className="fail-toggle">
            <input type="checkbox" checked={fail} onChange={(event) => setFail(event.target.checked)} />
            Fail at word 20
          </label>
        </div>
      </div>

      <div className="chat-stream" role="log" aria-live="polite">
        {messages.map((message) => (
          <div className={`chat-message ${message.kind}`} key={message.id}>
            <div className="chat-bubble">{message.text}</div>
          </div>
        ))}
        {streamingText && (
          <div className="chat-message assistant">
            <div className="chat-bubble">{streamingText}<span aria-hidden="true">▌</span></div>
          </div>
        )}
        {!messages.length && !streamingText && (
          <div className="chat-message status"><div className="chat-bubble">{status}</div></div>
        )}
      </div>

      <form className="chat-form" onSubmit={send}>
        <input
          aria-label="Chat message"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          disabled={isStreaming}
        />
        {isStreaming ? (
          <button className="secondary" type="button" onClick={stopStream}>Stop</button>
        ) : (
          <button type="submit">Send</button>
        )}
        <button className="secondary" type="button" onClick={() => setMessages([])}>Clear</button>
      </form>
    </section>
  );
}

export function DocumentApp() {
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [selectedId, setSelectedId] = useState("doc-1");
  const documents = useDocuments();
  const createDocumentMutation = useCreateDocument();

  useEffect(() => {
    if (!documents.data?.some((document) => document.id === selectedId)) {
      const firstDocument = documents.data?.[0];
      if (firstDocument) setSelectedId(firstDocument.id);
    }
  }, [documents.data, selectedId]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    createDocumentMutation.mutate(
      { title, text, source: "markdown" },
      {
        onSuccess: () => {
          setTitle("");
          setText("");
        },
      },
    );
  }

  return (
    <main className="app-shell">
      <section className="documents-app" aria-label="Atlas documents">
        <header className="app-header">
          <div>
            <p className="eyebrow">ATLAS / KNOWLEDGE</p>
            <h1>Document workspace</h1>
          </div>
          <span className="status-dot"><i /> API ready</span>
        </header>

        <StreamChat />

        {documents.isPending && <p className="loading-row" role="status">Loading documents...</p>}
        {documents.isError && (
          <p className="panel-error" role="alert">{documents.error instanceof Error ? documents.error.message : "Could not load documents."}</p>
        )}

        <div className="workspace-grid">
          <aside className="document-list" aria-label="Document list">
            <p className="section-label">Available documents</p>
            {documents.data?.map((document) => (
              <button
                className={document.id === selectedId ? "document-choice active" : "document-choice"}
                type="button"
                key={document.id}
                onClick={() => setSelectedId(document.id)}
                aria-pressed={document.id === selectedId}
              >
                <span>{document.title}</span>
                <small>{document.id}</small>
              </button>
            ))}
          </aside>

          <div className="detail-column">
            {documents.data && (
              <QueryErrorResetBoundary>
                {({ reset }) => (
                  <PanelErrorBoundary onReset={reset}>
                    <ReactSuspensePanel id={selectedId} />
                  </PanelErrorBoundary>
                )}
              </QueryErrorResetBoundary>
            )}

            <form className="add-document" onSubmit={handleSubmit}>
          {createDocumentMutation.isError && (
            <p role="alert">
              {createDocumentMutation.error instanceof Error
                ? createDocumentMutation.error.message
                : "Could not add document."}
            </p>
          )}
          <label htmlFor="document-title">Title</label>
          <input
            id="document-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
            minLength={3}
            maxLength={120}
          />
          <label htmlFor="document-text">Text</label>
          <textarea
            id="document-text"
            value={text}
            onChange={(event) => setText(event.target.value)}
            required
          />
          <button type="submit" disabled={createDocumentMutation.isPending}>
            {createDocumentMutation.isPending ? "Adding..." : "Add document"}
          </button>
            </form>
          </div>
        </div>
      </section>
    </main>
  );
}

export default function App() {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <DocumentApp />
    </QueryClientProvider>
  );
}
