import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.services.store import store

@pytest.fixture(autouse=True)
def _clean_store():
    store.clear()
    yield

def test_summary_with_no_documents_lists_all_missing():
    client = TestClient(app)
    body = client.get("/api/agent/summary").json()
    assert body["documents_present"] == []
    assert set(body["missing"]) == {"factory_plan", "meeting", "trims"}
    assert body["highlights"] == []

def test_summary_with_one_document():
    client = TestClient(app)
    client.post("/api/upload", data={"role": "factory_plan"},
                files={"file": ("plan.csv", b"line,qty\nA,1\nB,2\n", "text/csv")})
    body = client.get("/api/agent/summary").json()
    assert body["documents_present"] == ["factory_plan"]
    assert "meeting" in body["missing"]
    assert any("factory_plan" in h for h in body["highlights"])
    assert body["totals"]["rows"] == 2

def test_summary_aggregates_all_documents():
    client = TestClient(app)
    client.post("/api/upload", data={"role": "factory_plan"},
                files={"file": ("plan.csv", b"line,qty\nA,1\n", "text/csv")})
    client.post("/api/upload", data={"role": "meeting"},
                files={"file": ("m.csv", b"topic\nkickoff\n", "text/csv")})
    client.post("/api/upload", data={"role": "trims"},
                files={"file": ("t.csv", b"model,trim\nX1,base\nX1,sport\n", "text/csv")})
    body = client.get("/api/agent/summary").json()
    assert len(body["documents_present"]) == 3
    assert body["missing"] == []
