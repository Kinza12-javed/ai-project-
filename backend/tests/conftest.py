"""Shared test setup: a temporary data folder and a small sample PDF."""
import pymupdf
import pytest
from fastapi.testclient import TestClient

SECTIONS = [
    ("1. Annual Leave", [
        "Full-time employees receive 24 days of paid annual leave each year.",
        "Leave requests must be submitted at least 14 days in advance.",
        "Up to 5 unused days may be carried over to the next year.",
    ]),
    ("2. Remote Work", [
        "Employees may work from home up to three days per week.",
        "Remote workers must be reachable between 10:00 and 16:00.",
        "The company provides a laptop and a monthly internet allowance of 30 dollars.",
    ]),
    ("3. Travel Expenses", [
        "Hotel costs are reimbursed up to 120 dollars per night.",
        "Receipts must be sent to the finance team within 30 days of the trip.",
        "Business class flights need written approval from a director.",
    ]),
]


def make_pdf(sections=SECTIONS) -> bytes:
    """One section per page, with a heading in larger text."""
    document = pymupdf.open()
    for title, sentences in sections:
        page = document.new_page()
        page.insert_text((72, 80), title, fontsize=18, fontname="hebo")
        for index, sentence in enumerate(sentences):
            page.insert_text((72, 120 + index * 22), sentence, fontsize=11)
    return document.tobytes()


@pytest.fixture(scope="session", autouse=True)
def test_settings(tmp_path_factory):
    """Never touch the real data folder or the real .env during tests."""
    import app.config as config

    patch = pytest.MonkeyPatch()
    patch.setitem(config.Settings.model_config, "env_file", None)
    for name in ("LLM_API_KEY", "LLM_MODEL", "LLM_PROVIDER"):
        patch.delenv(name, raising=False)
    patch.setenv("DATA_DIR", str(tmp_path_factory.mktemp("data")))
    patch.setenv("MAX_UPLOAD_MB", "1")
    config.get_settings.cache_clear()
    yield
    patch.undo()
    config.get_settings.cache_clear()


@pytest.fixture(scope="session")
def client(test_settings):
    from app.main import app

    return TestClient(app)


@pytest.fixture
def document(client):
    response = client.post("/api/documents", files={"file": ("policy.pdf", make_pdf(), "application/pdf")})
    assert response.status_code == 201, response.text
    yield response.json()
    client.delete(f"/api/documents/{response.json()['id']}")
