import itertools

import pytest
from fastapi.testclient import TestClient

from atlas_project import docs_api


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setattr(docs_api, "store", {})
    monkeypatch.setattr(docs_api, "ids", itertools.count(1))
    with TestClient(docs_api.app) as test_client:
        yield test_client


def test_list_documents_returns_200(client: TestClient) -> None:
    response = client.get("/documents")

    assert response.status_code == 200
    assert response.json() == []


def test_create_document_returns_201(client: TestClient) -> None:
    response = client.post(
        "/documents",
        json={
            "title": "VPN setup",
            "text": "Steps for connecting to the VPN.",
            "source": "markdown",
        },
    )

    assert response.status_code == 201
    assert response.json()["id"] == "doc-1"


def test_get_missing_document_returns_404(client: TestClient) -> None:
    response = client.get("/documents/not-found")

    assert response.status_code == 404


def test_list_with_invalid_limit_returns_422(client: TestClient) -> None:
    response = client.get("/documents", params={"limit": 0})

    assert response.status_code == 422
