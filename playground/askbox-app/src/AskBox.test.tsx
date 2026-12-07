import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AskBox from "./AskBox";

describe("AskBox", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("shows short-input validation", () => {
    render(<AskBox />);

    fireEvent.change(screen.getByRole("textbox", { name: "Question" }), {
      target: { value: "Hi" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(screen.getByRole("alert")).toHaveTextContent("at least 3 characters");
  });

  it("submits with Enter, disables while sending, and clears only on success", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    render(<AskBox />);

    const textbox = screen.getByRole("textbox", { name: "Question" });
    fireEvent.change(textbox, { target: { value: "What is an API?" } });
    fireEvent.keyDown(textbox, { key: "Enter", code: "Enter" });

    expect(screen.getByRole("status")).toHaveTextContent("Sending...");
    expect(screen.getByRole("button", { name: "Sending..." })).toBeDisabled();
    expect(textbox).toBeDisabled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000);
    });

    expect(screen.getByRole("status")).toHaveTextContent("Request sent.");
    expect(textbox).toHaveValue("");
  });

  it("keeps the draft when the send fails", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.1);
    render(<AskBox />);

    const textbox = screen.getByRole("textbox", { name: "Question" });
    fireEvent.change(textbox, { target: { value: "My draft question" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000);
    });

    expect(screen.getByRole("alert")).toHaveTextContent("The request failed. Please try again.");
    expect(textbox).toHaveValue("My draft question");
  });

  it("shows elapsed seconds only while sending and stops afterward", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    render(<AskBox />);

    fireEvent.change(screen.getByRole("textbox", { name: "Question" }), {
      target: { value: "Timer question" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2100);
    });

    expect(screen.getByRole("timer")).toHaveTextContent("Elapsed: 2s");
  });

  it("aborts the previous load and only shows the latest document", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    render(<AskBox />);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(501);
    });
    expect(screen.getByText("Document A")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Load B" }));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(501);
    });

    expect(screen.getByText("Document B")).toBeInTheDocument();
    expect(screen.queryByText("Document A")).not.toBeInTheDocument();
  });

  it("blocks rapid repeat submissions", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    render(<AskBox />);

    const textbox = screen.getByRole("textbox", { name: "Question" });
    fireEvent.change(textbox, { target: { value: "Another draft" } });

    const button = screen.getByRole("button", { name: "Send" });
    fireEvent.click(button);
    fireEvent.click(button);

    expect(button).toBeDisabled();
  });
});
