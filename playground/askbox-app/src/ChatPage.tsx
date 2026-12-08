import { useEffect, useState } from "react";
import { apiFetch } from "./api";
import AskBox from "./AskBox";

export default function ChatPage() {
  const [message, setMessage] = useState("Checking protected chat...");

  useEffect(() => {
    void apiFetch("/chat", { method: "POST" }).then(async (response) => {
      if (response.ok) {
        setMessage((await response.json() as { message: string }).message);
      } else {
        setMessage(await response.text());
      }
    });
  }, []);

  return (
    <section className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="text-2xl font-semibold">Protected chat</h1>
      <div className="mt-5 rounded-lg border border-slate-200 bg-white p-5">{message}</div>
      <div className="mt-4"><AskBox /></div>
    </section>
  );
}
