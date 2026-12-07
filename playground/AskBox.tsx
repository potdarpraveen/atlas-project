import { useState } from "react";

type Status = "idle" | "sending" | "error" | "done";

async function send(): Promise<void> {
  await new Promise<void>((resolve) => setTimeout(resolve, 800));

  if (Math.random() < 1 / 3) {
    throw new Error("The request failed. Please try again.");
  }
}

export default function AskBox() {
  const [status, setStatus] = useState<Status>("idle");

  async function handleSend() {
    setStatus("sending");

    try {
      await send();
      setStatus("done");
    } catch {
      setStatus("error");
    }
  }

  return (
    <section aria-label="Ask box">
      {status === "idle" && <p>Ready to send.</p>}
      {status === "sending" && <p role="status">Sending...</p>}
      {status === "error" && <p role="alert">The request failed. Please try again.</p>}
      {status === "done" && <p role="status">Request sent.</p>}
      <button type="button" onClick={handleSend} disabled={status === "sending"}>
        {status === "sending" ? "Sending..." : "Send"}
      </button>
    </section>
  );
}
