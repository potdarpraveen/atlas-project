import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import AskPanel from "./AskPanel";

afterEach(() => cleanup());

describe("AskPanel", () => {
  it("shows validation for a short message", async () => {
    const user = userEvent.setup();
    render(<AskPanel />);

    await user.type(screen.getByRole("textbox", { name: "Message" }), "Hi");
    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(screen.getByRole("alert")).toHaveTextContent("at least 3 characters");
  });

  it("shows optimistic pending and succeeds", async () => {
    const user = userEvent.setup();
    render(<AskPanel />);

    await user.type(screen.getByRole("textbox", { name: "Message" }), "Hello Atlas");
    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(screen.getByText("Hello Atlas")).toBeInTheDocument();
    expect(screen.getByLabelText("Pending")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sending..." })).toBeDisabled();

    await waitFor(() => {
      expect(screen.queryByLabelText("Pending")).not.toBeInTheDocument();
    });
  });

  it("rolls back and restores the draft on a failure", async () => {
    const user = userEvent.setup();
    render(<AskPanel />);

    const textbox = screen.getByRole("textbox", { name: "Message" });
    await user.type(textbox, "Please fail this message");
    await user.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Could not send");
    });
    expect(textbox).toHaveValue("Please fail this message");
    expect(screen.queryByText("Please fail this message", { selector: "div" })).not.toBeInTheDocument();
  });
});
