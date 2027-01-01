"""Localization parity, translated responses, and health probe tests."""

from __future__ import annotations

import json
from pathlib import Path

from fastapi.testclient import TestClient

LOCALES_DIR = Path(__file__).resolve().parent.parent / "app" / "locales"


def test_backend_locales_have_full_key_parity() -> None:
    en = json.loads((LOCALES_DIR / "en.json").read_text(encoding="utf-8"))
    hi = json.loads((LOCALES_DIR / "hi.json").read_text(encoding="utf-8"))
    gu = json.loads((LOCALES_DIR / "gu.json").read_text(encoding="utf-8"))

    en_keys = set(en.keys())
    assert set(hi.keys()) == en_keys
    assert set(gu.keys()) == en_keys
    assert all(val.strip() for val in en.values())
    assert all(val.strip() for val in hi.values())
    assert all(val.strip() for val in gu.values())


def test_localized_error_responses_via_accept_language(client: TestClient) -> None:
    en_resp = client.get("/api/v1/auth/me", headers={"Accept-Language": "en"})
    hi_resp = client.get("/api/v1/auth/me", headers={"Accept-Language": "hi-IN,hi;q=0.9"})
    gu_resp = client.get("/api/v1/auth/me", headers={"Accept-Language": "gu-IN,gu;q=0.9"})

    assert en_resp.status_code == 401
    assert hi_resp.status_code == 401
    assert gu_resp.status_code == 401
    assert en_resp.json()["error"]["message"] != hi_resp.json()["error"]["message"]
    assert en_resp.json()["error"]["message"] != gu_resp.json()["error"]["message"]


def test_health_probes_and_locale_endpoint(client: TestClient) -> None:
    live = client.get("/health/live")
    assert live.status_code == 200
    assert live.json()["status"] == "ok"

    ready = client.get("/health/ready")
    assert ready.status_code == 200
    assert ready.json()["database"] == "connected"

    cat = client.get("/api/v1/locales/gu")
    assert cat.status_code == 200
    assert cat.json()["locale"] == "gu"
    assert "auth.invalid_credentials" in cat.json()["messages"]
