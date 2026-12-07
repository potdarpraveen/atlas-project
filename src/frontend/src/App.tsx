import { useEffect, useState } from "react";

export type DocumentOut = {
  id: string;
  title: string;
  text: string;
  source: "markdown" | "csv" | "api";
  created_at: string;
};

export async function listDocuments(): Promise<DocumentOut[]> {
  const response = await fetch("/api/documents");
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }
  return response.json() as Promise<DocumentOut[]>;
}

export default function App() {
  const [documents, setDocuments] = useState<DocumentOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    listDocuments()
      .then((items) => {
        if (active) setDocuments(items);
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(reason instanceof Error ? reason.message : "Could not load documents.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <section aria-label="Atlas documents" style={{ width: "min(680px, 100%)", background: "#fff", border: "1px solid #d9dee7", borderRadius: 8, padding: 24, boxShadow: "0 18px 48px rgba(23,32,51,.12)" }}>
        <h1>Atlas documents</h1>
        {loading && <p role="status">Loading documents...</p>}
        {error && <p role="alert">{error}</p>}
        {!loading && !error && (
          <ul>
            {documents.map((document) => (
              <li key={document.id}>
                <strong>{document.title}</strong>
                <span> - {document.id}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
