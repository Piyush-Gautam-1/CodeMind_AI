from fastapi.testclient import TestClient
from app.main import app
from app.core.config import settings

client = TestClient(app)


def test_health_check():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["service"] == "codemind-ai-service"
    assert "database" in data


def test_internal_verify_rejects_missing_key():
    response = client.get("/internal/verify")
    assert response.status_code == 401


def test_internal_verify_accepts_valid_key():
    response = client.get(
        "/internal/verify",
        headers={"X-AI-Service-Key": settings.ai_service_api_key},
    )
    assert response.status_code == 200
    assert response.json() == {"authenticated": True}
