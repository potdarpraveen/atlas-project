import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

const documents = [
  { id: "a", title: "VPN Setup", text: "Connect to the VPN." },
  { id: "b", title: "Password Reset", text: "Reset your password." },
];

export const server = setupServer(
  http.get("/day9-api/documents", () => HttpResponse.json(documents)),
  http.get("/day9-api/documents/:docId", ({ params }) => {
    const document = documents.find(({ id }) => id === params.docId);
    return document
      ? HttpResponse.json(document)
      : new HttpResponse(null, { status: 404 });
  }),
  http.post("/day9-api/chat", ({ request }) => {
    if (request.headers.get("Authorization") !== "Bearer demo-token") {
      return HttpResponse.json({ detail: "A bearer token is required" }, { status: 401 });
    }
    return HttpResponse.json({ message: "Bearer-protected chat is ready." });
  }),
);