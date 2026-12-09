import itertools
import os
from datetime import UTC, datetime
from typing import Annotated, Literal

import uvicorn
from fastapi import FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field


class DocumentIn(BaseModel):
    title: str = Field(min_length=3, max_length=120)
    text: str
    source: Literal["markdown", "csv", "api"]


class DocumentOut(DocumentIn):
    id: str
    created_at: datetime


app = FastAPI(title="Docs API", version="0.1.0")

cors_origins = [
    origin.strip()
    for origin in os.getenv(
        "ATLAS_CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5175,http://127.0.0.1:5175",
    ).split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

store: dict[str, DocumentOut] = {}
ids = itertools.count(1)


def seed_documents() -> None:
    seed_data = (
        ("VPN setup", "Steps for connecting to the VPN.", "markdown"),
        ("Expense claims", "How to submit an expense claim.", "markdown"),
    )
    for title, text, source in seed_data:
        document = DocumentOut(
            id=f"doc-{next(ids)}",
            created_at=datetime.now(UTC),
            title=title,
            text=text,
            source=source,
        )
        store[document.id] = document


seed_documents()


@app.get("/documents", response_model=list[DocumentOut])
async def list_documents(
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
) -> list[DocumentOut]:
    return list(store.values())[:limit]


@app.get("/documents/{doc_id}", response_model=DocumentOut)
async def get_document(doc_id: str) -> DocumentOut:
    document = store.get(doc_id)
    if document is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"document {doc_id!r} not found",
        )
    return document


@app.post(
    "/documents",
    response_model=DocumentOut,
    status_code=status.HTTP_201_CREATED,
)
async def create_document(body: DocumentIn) -> DocumentOut:
    document = DocumentOut(
        id=f"doc-{next(ids)}",
        created_at=datetime.now(UTC),
        **body.model_dump(),
    )
    store[document.id] = document
    return document


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8000)
