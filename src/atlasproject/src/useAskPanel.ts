import { useReducer } from "react";

export type MessageStatus = "pending" | "sent" | "failed";

export type Message = {
  id: string;
  text: string;
  status: MessageStatus;
};

export type AskState = {
  draft: string;
  messages: Message[];
  error: string | null;
  validationError: string | null;
  sending: boolean;
};

export type AskAction =
  | { type: "draft/change"; draft: string }
  | { type: "send/optimistic"; message: Message }
  | { type: "send/success"; id: string }
  | { type: "send/failure"; id: string; draft: string; error: string }
  | { type: "clear/error" }
  | { type: "validation/error"; error: string | null };

export const initialAskState: AskState = {
  draft: "",
  messages: [],
  error: null,
  validationError: null,
  sending: false,
};

export function askReducer(state: AskState, action: AskAction): AskState {
  switch (action.type) {
    case "draft/change":
      return { ...state, draft: action.draft, error: null, validationError: null };
    case "send/optimistic":
      return {
        ...state,
        messages: [...state.messages, action.message],
        draft: "",
        sending: true,
        error: null,
        validationError: null,
      };
    case "send/success":
      return {
        ...state,
        messages: state.messages.map((message) =>
          message.id === action.id ? { ...message, status: "sent" } : message,
        ),
        sending: false,
      };
    case "send/failure":
      return {
        ...state,
        messages: state.messages.filter((message) => message.id !== action.id),
        draft: action.draft,
        sending: false,
        error: action.error,
      };
    case "clear/error":
      return { ...state, error: null };
    case "validation/error":
      return { ...state, validationError: action.error };
  }
}

export function validateDraft(draft: string): string | null {
  const trimmed = draft.trim();
  if (!trimmed) return "Message cannot be blank.";
  if (trimmed.length < 3) return "Message must be at least 3 characters.";
  if (trimmed.length > 500) return "Message must be 500 characters or fewer.";
  return null;
}

export type Transport = (text: string) => Promise<void>;

export async function fakeTransport(text: string): Promise<void> {
  await new Promise<void>((resolve) => setTimeout(resolve, 900));
  if (/\bfail\b/i.test(text) || text.toLowerCase().includes("error")) {
    throw new Error("Could not send your message. Please try again.");
  }
}

export function useAskPanel(transport: Transport = fakeTransport) {
  const [state, dispatch] = useReducer(askReducer, initialAskState);

  async function sendDraft() {
    if (state.sending) return null;

    const validationError = validateDraft(state.draft);
    if (validationError) {
      dispatch({ type: "validation/error", error: validationError });
      return validationError;
    }

    const text = state.draft.trim();
    const id = `message-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    dispatch({ type: "send/optimistic", message: { id, text, status: "pending" } });

    try {
      await transport(text);
      dispatch({ type: "send/success", id });
      return null;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not send your message. Please try again.";
      dispatch({ type: "send/failure", id, draft: text, error: message });
      return message;
    }
  }

  function setDraft(draft: string) {
    dispatch({ type: "draft/change", draft });
  }

  return { ...state, setDraft, sendDraft, dispatch };
}

export default useAskPanel;
