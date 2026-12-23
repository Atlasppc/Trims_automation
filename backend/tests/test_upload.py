from fastapi.testclient import TestClient
from app.main import app

def test_upload_csv_sets_source():
    client = TestClient(app)
    response = client.post("/api/upload", data={"role": "factory_plan"},
                           files={"file": ("plan.csv", b"line,qty\nA,1\n", "text/csv")})
    assert response.status_code == 200
    body = response.json()
    assert body["source_kind"] == "upload"
    assert body["has_document"] is True

def test_upload_invalid_role_is_422():
    client = TestClient(app)
    response = client.post("/api/upload", data={"role": "nope"},
                           files={"file": ("plan.csv", b"a,b\n", "text/csv")})
    assert response.status_code == 422

def test_upload_unsupported_file_is_422():
    client = TestClient(app)
    response = client.post("/api/upload", data={"role": "trims"},
                           files={"file": ("trims.txt", b"hello", "text/plain")})
    assert response.status_code == 422

def test_upload_oversized_is_413():
    client = TestClient(app)
    big = b"a" * (25 * 1024 * 1024 + 1)
    response = client.post("/api/upload", data={"role": "trims"},
                           files={"file": ("big.csv", big, "text/csv")})
    assert response.status_code == 413

def test_status_lists_all_three_roles():
    client = TestClient(app)
    body = client.get("/api/sources/status").json()
    assert set(body.keys()) == {"factory_plan", "meeting", "trims"}

def test_store_clear_empties_state():
    from app.services.store import store
    assert store.clear() is None
    assert store.get("trims") is None
