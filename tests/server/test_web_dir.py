"""JARVIS_WEB_DIR elige qué interfaz sirve jarvis serve."""

from __future__ import annotations

from unittest.mock import MagicMock

import pytest

fastapi = pytest.importorskip("fastapi")
from fastapi.testclient import TestClient  # noqa: E402

from openjarvis.server.app import _resolve_static_dir, create_app  # noqa: E402


def _config():
    from openjarvis.core.config import JarvisConfig

    cfg = JarvisConfig()
    cfg.analytics.enabled = False
    cfg.traces.enabled = False
    cfg.security.enabled = False
    return cfg


@pytest.fixture
def web_dir(tmp_path):
    (tmp_path / "index.html").write_text("<html>PANEL JARVIS</html>")
    (tmp_path / "assets").mkdir()
    (tmp_path / "assets" / "app.js").write_text("console.log(1)")
    return tmp_path


def test_env_dir_wins_when_it_has_index(web_dir, monkeypatch):
    monkeypatch.setenv("JARVIS_WEB_DIR", str(web_dir))
    assert _resolve_static_dir() == web_dir


def test_env_dir_without_index_falls_back(tmp_path, monkeypatch):
    monkeypatch.setenv("JARVIS_WEB_DIR", str(tmp_path))
    assert _resolve_static_dir().name == "static"


def test_serves_panel_and_keeps_api(web_dir, monkeypatch):
    monkeypatch.setenv("JARVIS_WEB_DIR", str(web_dir))
    engine = MagicMock()
    engine.engine_id = "mock"
    engine.list_models.return_value = ["test-model"]
    client = TestClient(create_app(engine, "test-model", config=_config()))
    assert "PANEL JARVIS" in client.get("/").text
    assert "PANEL JARVIS" in client.get("/ajustes").text  # ruta del cliente
    assert client.get("/assets/app.js").status_code == 200
    assert client.get("/v1/info").json()["model"] == "test-model"
