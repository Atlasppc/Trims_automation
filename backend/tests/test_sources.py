import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.services.remote import RemoteFile, extract_drive_file_id, extract_onedrive_share_url

class FakeFetcher:
    def __init__(self, files=None, error=None):
        self.files = files or []
        self.error = error
    async def fetch(self, link):
        if self.error:
            raise self.error
        return self.files

@pytest.fixture(autouse=True)
def wire_fakes():
    app.state.drive_fetcher = FakeFetcher(files=[RemoteFile("plan.csv", b"line,qty\nA,1\n")])
    app.state.onedrive_fetcher = FakeFetcher(files=[RemoteFile("trims.csv", b"model,trim\nX1,base\n")])
    yield

def test_drive_link_populates_source():
    client = TestClient(app)
    response = client.post("/api/sources/drive", json={"role": "factory_plan", "link": "https://drive.google.com/file/d/abc123/view"})
    assert response.status_code == 200
    assert response.json()["source_kind"] == "drive"

def test_onedrive_folder_populates_source():
    client = TestClient(app)
    response = client.post("/api/sources/onedrive", json={"role": "trims", "link": "https://1drv.ms/u/s!xyz"})
    assert response.status_code == 200

def test_invalid_link_is_422():
    client = TestClient(app)
    response = client.post("/api/sources/drive", json={"role": "trims", "link": "not-a-link"})
    assert response.status_code == 422

def test_fetch_failure_is_502_and_keeps_previous_snapshot():
    client = TestClient(app)
    client.post("/api/sources/drive", json={"role": "factory_plan", "link": "https://drive.google.com/file/d/abc123/view"})
    before = client.get("/api/sources/status").json()["factory_plan"]["last_synced"]
    app.state.drive_fetcher = FakeFetcher(error=RuntimeError("expired"))
    response = client.post("/api/sources/drive", json={"role": "factory_plan", "link": "https://drive.google.com/file/d/abc123/view"})
    assert response.status_code == 502
    after = client.get("/api/sources/status").json()["factory_plan"]
    assert after["last_synced"] == before
    assert after["last_error"] == "expired"

def test_refresh_refetches_remote_sources():
    client = TestClient(app)
    client.post("/api/sources/drive", json={"role": "meeting", "link": "https://drive.google.com/file/d/abc123/view"})
    response = client.post("/api/sources/refresh")
    assert response.status_code == 200
    assert response.json()["meeting"]["source_kind"] == "drive"

def test_extract_drive_file_id():
    assert extract_drive_file_id("https://drive.google.com/file/d/abc123/view") == "abc123"
    assert extract_drive_file_id("https://drive.google.com/drive/folders/xyz") is None

def test_extract_onedrive_share_url():
    assert extract_onedrive_share_url("https://1drv.ms/u/s!xyz") == "https://1drv.ms/u/s!xyz"
    assert extract_onedrive_share_url("nope") is None
