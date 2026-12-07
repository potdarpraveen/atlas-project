import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App, { listDocuments } from "./App";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Atlas documents", () => {
  it("calls the direct backend URL", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify([]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await listDocuments();

    expect(fetchSpy).toHaveBeenCalledWith("/api/documents");
  });

  it("renders documents returned by the API", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify([
        { id: "doc-1", title: "VPN setup", text: "text", source: "markdown", created_at: "2026-12-07T00:00:00Z" },
        { id: "doc-2", title: "Expense claims", text: "text", source: "markdown", created_at: "2026-12-07T00:00:00Z" },
      ]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText("VPN setup")).toBeInTheDocument();
      expect(screen.getByText("Expense claims")).toBeInTheDocument();
    });
  });
});
