"""Tests that the API starts and answers /health."""


def test_health(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "llm_ready": False}
