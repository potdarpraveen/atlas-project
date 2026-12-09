import os
from pathlib import Path

from dotenv import load_dotenv
import uvicorn
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

app = FastAPI(title="Day 9 Guarded API")

origins = os.getenv(
    "DAY9_CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174,http://localhost:5175,http://127.0.0.1:5175",
).split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in origins],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DOCUMENTS = {
    "a": {"id": "a", "title": "VPN Setup", "text": "Install the client, sign in, and verify the tunnel."},
    "b": {"id": "b", "title": "Password Reset", "text": "Use self-service reset, then verify MFA enrollment."},
}


def require_bearer(authorization: str | None = Header(default=None)) -> None:
    if authorization != "Bearer demo-token":
        raise HTTPException(status_code=401, detail="A bearer token is required")


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/documents")
async def list_documents(authorization: str | None = Header(default=None)) -> list[dict]:
    require_bearer(authorization)
    return list(DOCUMENTS.values())


@app.get("/documents/{doc_id}")
async def get_document(doc_id: str, authorization: str | None = Header(default=None)) -> dict:
    require_bearer(authorization)
    document = DOCUMENTS.get(doc_id)
    if document is None:
        raise HTTPException(status_code=404, detail="Document not found")
    return document


@app.post("/chat")
async def chat(authorization: str | None = Header(default=None)) -> dict:
    require_bearer(authorization)
    return {"message": "Bearer-protected chat is ready."}


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8002)
