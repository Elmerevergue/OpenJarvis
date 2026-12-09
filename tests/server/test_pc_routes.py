"""Endpoints directos de la PC para el panel web."""

from __future__ import annotations

from unittest.mock import MagicMock

import pytest

fastapi = pytest.importorskip("fastapi")
from fastapi.testclient import TestClient  # noqa: E402

from openjarvis.core.types import ToolResult  # noqa: E402
from openjarvis.server import pc_routes  # noqa: E402

GB = 1024**3


class FakeTools:
    """Sustituye a las herramientas reales: guarda llamadas y estado."""

    def __init__(self) -> None:
        self.calls: list[tuple[str, dict]] = []
        self.volume = {"level": 64, "muted": True}
        self.brightness = 100

    def __call__(self, name: str, **params) -> ToolResult:
        self.calls.append((name, params))
        if name == "system_status":
            return ToolResult(
                tool_name=name,
                content="ok",
                metadata={
                    "cpu_percent": 18.2,
                    "ram_percent": 62.4,
                    "ram_used_bytes": 9.8 * GB,
                    "ram_total_bytes": 15.7 * GB,
                    "disk_percent": 71.0,
                },
            )
        if name == "system_volume":
            action = params["action"]
            if action == "set":
                self.volume["level"] = params["level"]
            elif action == "mute":
                self.volume["muted"] = True
            elif action == "unmute":
                self.volume["muted"] = False
            return ToolResult(tool_name=name, content="ok", metadata=dict(self.volume))
        if name == "screen_brightness":
            if params["action"] == "set":
                self.brightness = params["level"]
            return ToolResult(
                tool_name=name, content="ok", metadata={"levels": [self.brightness]}
            )
        raise AssertionError(f"herramienta inesperada {name}")


@pytest.fixture
def fake(monkeypatch):
    tools = FakeTools()
    monkeypatch.setattr(pc_routes, "_run_tool", tools)
    return tools


@pytest.fixture
def client(fake):
    app = fastapi.FastAPI()
    app.include_router(pc_routes.router)
    return TestClient(app)


def test_status_shape(client):
    resp = client.get("/v1/pc/status")
    assert resp.status_code == 200
    assert resp.json() == {
        "ram": {"percent": 62, "used_gb": 9.8, "total_gb": 15.7},
        "cpu": {"percent": 18},
        "disk": {"percent": 71},
        "battery": None,
        "volume": {"level": 64, "muted": True},
        "brightness": {"level": 100},
    }


def test_status_brightness_null_when_unsupported(client, fake, monkeypatch):
    def tools(name, **params):
        if name == "screen_brightness":
            return ToolResult(tool_name=name, content="no display", success=False)
        return fake(name, **params)

    monkeypatch.setattr(pc_routes, "_run_tool", tools)
    assert client.get("/v1/pc/status").json()["brightness"] is None


def test_status_includes_battery(client, fake, monkeypatch):
    def tools(name, **params):
        result = fake(name, **params)
        if name == "system_status":
            result.metadata.update(battery_percent=81.0, battery_plugged=True)
        return result

    monkeypatch.setattr(pc_routes, "_run_tool", tools)
    assert client.get("/v1/pc/status").json()["battery"] == {
        "percent": 81,
        "plugged": True,
    }


def test_set_volume(client, fake):
    resp = client.post("/v1/pc/volume", json={"level": 30})
    assert resp.json() == {"level": 30, "muted": True}
    assert ("system_volume", {"action": "set", "level": 30}) in fake.calls


def test_volume_out_of_range_is_422(client):
    assert client.post("/v1/pc/volume", json={"level": 130}).status_code == 422


def test_unmute(client):
    assert client.post("/v1/pc/mute", json={"muted": False}).json() == {
        "level": 64,
        "muted": False,
    }


def test_set_brightness(client):
    assert client.post("/v1/pc/brightness", json={"level": 40}).json() == {"level": 40}


def test_tool_failure_is_503(client, monkeypatch):
    monkeypatch.setattr(
        pc_routes,
        "_run_tool",
        lambda name, **p: ToolResult(
            tool_name=name, content="sin audio", success=False
        ),
    )
    resp = client.post("/v1/pc/volume", json={"level": 10})
    assert resp.status_code == 503
    assert "sin audio" in resp.json()["detail"]


def test_router_registered_in_app():
    from openjarvis.core.config import JarvisConfig
    from openjarvis.server.app import create_app

    engine = MagicMock()
    engine.engine_id = "mock"
    engine.list_models.return_value = ["test-model"]
    cfg = JarvisConfig()
    cfg.analytics.enabled = False
    cfg.traces.enabled = False
    cfg.security.enabled = False
    app = create_app(engine, "test-model", config=cfg)
    paths = set(app.openapi()["paths"])
    expected = {"/v1/pc/status", "/v1/pc/volume", "/v1/pc/mute", "/v1/pc/brightness"}
    assert expected <= paths
