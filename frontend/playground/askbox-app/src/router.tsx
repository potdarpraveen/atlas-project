import {
  createBrowserRouter,
  createMemoryRouter,
  Link,
  Navigate,
  Outlet,
  RouterProvider,
  useLocation,
  useNavigate,
  useParams,
} from "react-router";
import { lazy, Suspense, createContext, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { apiFetch, setToken } from "./api";

const ChatPage = lazy(() => import("./ChatPage"));

const DOCUMENT_NAMES: Record<string, string> = {
  a: "VPN Setup",
  b: "Password Reset",
};

type AuthContextValue = {
  token: string | null;
  signIn: (email: string) => Promise<void>;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function AuthProvider({ children }: { children: ReactNode }) {
  const [token, updateToken] = useState<string | null>(null);

  useEffect(() => {
    const expired = () => updateToken(null);
    window.addEventListener("auth:expired", expired);
    return () => window.removeEventListener("auth:expired", expired);
  }, []);

  async function signIn(email: string): Promise<void> {
    await Promise.resolve(email);
    setToken("demo-token");
    updateToken("demo-token");
  }

  function signOut(): void {
    setToken(null);
    updateToken(null);
  }

  return (
    <AuthContext.Provider value={{ token, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}

function AppShell() {
  const { token, signOut } = useAuth();

  return (
    <main className="min-h-screen font-sans">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          <nav className="flex items-center gap-5 text-sm font-medium">
            <Link className="text-slate-950" to="/">Atlas</Link>
            <Link className="text-slate-600 hover:text-slate-950" to="/documents">Documents</Link>
            <Link className="text-slate-600 hover:text-slate-950" to="/chat">Chat</Link>
          </nav>
          {token ? (
            <button type="button" onClick={signOut} className="rounded-md border border-slate-300 px-3 py-1.5 text-sm">Sign out</button>
          ) : (
            <Link className="rounded-md bg-slate-950 px-3 py-1.5 text-sm text-white" to="/login">Sign in</Link>
          )}
        </div>
      </header>
      <Outlet />
    </main>
  );
}

function Home() {
  return (
    <section className="mx-auto max-w-4xl px-6 py-10">
      <p className="text-xs font-bold uppercase tracking-widest text-slate-500">Day 9</p>
      <h1 className="mt-2 text-3xl font-semibold text-slate-950">Production routing and auth</h1>
      <p className="mt-3 max-w-xl text-slate-600">Browse documents or sign in to open the guarded chat page.</p>
    </section>
  );
}

function VirtualDocumentList() {
  const parentRef = useRef<HTMLDivElement>(null);
  const rows = useVirtualizer({
    count: 10_000,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 44,
  });

  return (
    <div
      ref={parentRef}
      className="mt-5 h-72 overflow-auto rounded-lg border border-slate-200 bg-white"
      aria-label="Virtualized document list"
    >
      <div style={{ height: rows.getTotalSize(), position: "relative" }}>
        {rows.getVirtualItems().map((virtualRow) => (
          <div
            key={virtualRow.key}
            className="absolute left-0 w-full border-b border-slate-100 px-4 py-3 text-sm"
            style={{ height: virtualRow.size, transform: `translateY(${virtualRow.start}px)` }}
          >
            Document {String(virtualRow.index + 1).padStart(5, "0")}
          </div>
        ))}
      </div>
    </div>
  );
}

function DocumentsPage() {
  const [documents, setDocuments] = useState<{ id: string; title: string }[]>([
    { id: "a", title: "VPN Setup" },
    { id: "b", title: "Password Reset" },
  ]);

  useEffect(() => {
    void apiFetch("/documents").then(async (response) => {
      if (response.ok) setDocuments(await response.json() as { id: string; title: string }[]);
    });
  }, []);

  return (
    <section className="mx-auto max-w-4xl px-6 py-10">
      <h1 className="text-2xl font-semibold">Documents</h1>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {documents.map((document) => (
          <Link key={document.id} to={`/documents/${document.id}`} className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
            <span className="text-xs text-slate-500">{document.id}</span>
            <h2 className="mt-1 font-semibold">{document.title}</h2>
          </Link>
        ))}
      </div>
      <h2 className="mt-8 text-sm font-semibold uppercase tracking-wide text-slate-500">10,000-row virtualized list</h2>
      <VirtualDocumentList />
    </section>
  );
}

function DocumentPage() {
  const { docId = "" } = useParams();
  const [document, setDocument] = useState<{ title: string; text: string } | null>(null);

  useEffect(() => {
    void apiFetch(`/documents/${docId}`).then(async (response) => {
      if (response.ok) setDocument(await response.json() as { title: string; text: string });
    });
  }, [docId]);

  return (
    <section className="mx-auto max-w-3xl px-6 py-10">
      <Link className="text-sm text-slate-600" to="/documents">Back to documents</Link>
      <p className="mt-5 text-xs uppercase tracking-widest text-slate-500">Document {docId}</p>
      <h1 className="mt-2 text-3xl font-semibold">{document?.title ?? DOCUMENT_NAMES[docId] ?? "Document"}</h1>
      <p className="mt-4 text-slate-700">{document?.text ?? "Loading document..."}</p>
    </section>
  );
}

function RequireAuth() {
  const { token } = useAuth();
  const location = useLocation();
  if (!token) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}

function LoginPage() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: Location } | null)?.from?.pathname ?? "/chat";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await signIn(String(form.get("email") ?? "demo@atlas.test"));
    navigate(from, { replace: true });
  }

  return (
    <section className="mx-auto max-w-sm px-6 py-12">
      <h1 className="text-2xl font-semibold">Sign in</h1>
      <p className="mt-2 text-sm text-slate-600">A fake sign-in creates an in-memory bearer token.</p>
      <form className="mt-5 grid gap-3" onSubmit={submit}>
        <label className="text-sm font-medium" htmlFor="email">Email</label>
        <input id="email" name="email" defaultValue="demo@atlas.test" className="rounded-md border border-slate-300 px-3 py-2" />
        <button type="submit" className="rounded-md bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white">Sign in</button>
      </form>
    </section>
  );
}

function PageSkeleton() {
  return (
    <section className="mx-auto max-w-3xl px-6 py-10" role="status">
      <div className="h-8 w-48 animate-pulse rounded bg-slate-200" />
      <div className="mt-5 h-24 animate-pulse rounded-lg bg-slate-100" />
    </section>
  );
}

function NotFound() {
  return (
    <section className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <Link className="mt-3 inline-block text-slate-700 underline" to="/">Return home</Link>
    </section>
  );
}

function RouteError() {
  return (
    <section className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="text-2xl font-semibold">Route error</h1>
    </section>
  );
}

const routes = [
  {
    path: "/",
    element: <AppShell />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Home /> },
      { path: "documents", element: <DocumentsPage /> },
      { path: "documents/:docId", element: <DocumentPage /> },
      { path: "login", element: <LoginPage /> },
      { element: <RequireAuth />, children: [{ path: "chat", element: (
        <Suspense fallback={<PageSkeleton />}><ChatPage /></Suspense>
      ) }] },
      { path: "*", element: <NotFound /> },
    ],
  },
];

function createAppRouter(initialEntries?: string[]) {
  return initialEntries
    ? createMemoryRouter(routes, { initialEntries })
    : createBrowserRouter(routes);
}

export default function RouterApp({ initialEntries }: { initialEntries?: string[] }) {
  const [router] = useState(() => createAppRouter(initialEntries));

  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  );
}
