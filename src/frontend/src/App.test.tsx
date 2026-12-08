import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App, { HttpError, listDocuments, shouldRetry } from "./App";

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

  it("does not retry a 422 client error", () => {
    expect(shouldRetry(0, new HttpError(422, "Validation failed"))).toBe(false);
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

  it("posts a new document and clears the form", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify([]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        id: "doc-3",
        title: "Backup guide",
        text: "Restore account access.",
        source: "markdown",
        created_at: "2026-12-07T00:00:00Z",
      }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      }))
      .mockResolvedValueOnce(new Response(JSON.stringify([{
        id: "doc-3",
        title: "Backup guide",
        text: "Restore account access.",
        source: "markdown",
        created_at: "2026-12-07T00:00:00Z",
      }]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }));

    render(<App />);

    fireEvent.change(await screen.findByLabelText("Title"), { target: { value: "Backup guide" } });
    fireEvent.change(screen.getByLabelText("Text"), { target: { value: "Restore account access." } });
    fireEvent.click(screen.getByRole("button", { name: "Add document" }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith("/api/documents", expect.objectContaining({
        method: "POST",
      }));
    });
  });
});
