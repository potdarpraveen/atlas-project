import { type FormEvent, type KeyboardEvent } from "react";
import { useAskPanel, validateDraft } from "./useAskPanel";

export default function AskPanel() {
  const { draft, messages, sending, error, validationError, setDraft, sendDraft } = useAskPanel();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;

    const validationError = validateDraft(draft);
    if (validationError) {
      setDraft(draft);
      return;
    }

    await sendDraft();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  const liveValidationError = draft.length > 0 ? validateDraft(draft) : validationError;
  const showValidation = liveValidationError;

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <section aria-label="Chat panel" style={{ width: "min(680px, 100%)", height: "min(720px, calc(100vh - 48px))", display: "grid", gridTemplateRows: "auto minmax(0, 1fr) auto", background: "#fff", border: "1px solid #d9dee7", borderRadius: 8, boxShadow: "0 18px 48px rgba(23, 32, 51, 0.12)" }}>
        <header style={{ padding: "18px 20px", borderBottom: "1px solid #e7eaf0" }}>
          <strong>Atlas Chat</strong>
        </header>

        <div aria-live="polite" style={{ overflowY: "auto", padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
          {messages.length === 0 && <p style={{ color: "#6c7483" }}>Start a conversation.</p>}
          {messages.map((message) => (
            <div key={message.id} style={{ alignSelf: "flex-end", maxWidth: "78%", padding: "10px 12px", borderRadius: 8, background: message.status === "pending" ? "#dbe5f1" : "#172033", color: message.status === "pending" ? "#172033" : "#fff", opacity: message.status === "pending" ? 0.68 : 1 }}>
              {message.text}
              {message.status === "pending" && <span aria-label="Pending" style={{ marginLeft: 8, fontSize: 12 }}>Sending...</span>}
            </div>
          ))}
        </div>

        <form onSubmit={handleSubmit} noValidate style={{ padding: 16, borderTop: "1px solid #e7eaf0" }}>
          {error && <p role="alert" style={{ margin: "0 0 10px", color: "#b42318", fontWeight: 700 }}>{error}</p>}
          {showValidation && <p role="alert" style={{ margin: "0 0 10px", color: "#b42318" }}>{liveValidationError}</p>}
          <label htmlFor="chat-message" style={{ display: "block", marginBottom: 8, fontWeight: 700 }}>Message</label>
          <textarea
            id="chat-message"
            name="message"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleKeyDown}
            disabled={sending}
            aria-invalid={showValidation ? true : undefined}
            placeholder="Write a message"
            style={{ width: "100%", minHeight: 88, resize: "vertical", padding: 12, borderRadius: 6, border: "1px solid #bcc3cf", background: sending ? "#f1f3f6" : "#fff" }}
          />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 10 }}>
            <span style={{ color: "#6c7483", fontSize: 13 }}>{draft.trim().length}/500</span>
            <button type="submit" disabled={sending} style={{ border: 0, borderRadius: 6, background: "#172033", color: "#fff", padding: "10px 16px", cursor: sending ? "wait" : "pointer", opacity: sending ? 0.6 : 1 }}>
              {sending ? "Sending..." : "Send"}
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
