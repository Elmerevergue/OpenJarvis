"""Atajo y metadatos de recorrido (`jarvis`) en /v1/chat/completions."""

from __future__ import annotations

from unittest.mock import MagicMock

import pytest

fastapi = pytest.importorskip("fastapi")
from fastapi.testclient import TestClient  # noqa: E402

from openjarvis import fastpath  # noqa: E402
from openjarvis.agents._stubs import AgentResult  # noqa: E402
from openjarvis.core.types import ToolResult  # noqa: E402
from openjarvis.server.app import create_app  # noqa: E402


def _config():
    from openjarvis.core.config import JarvisConfig

    cfg = JarvisConfig()
    cfg.analytics.enabled = False
    cfg.traces.enabled = False
    cfg.security.enabled = False
    return cfg


@pytest.fixture
def agent():
    agent = MagicMock()
    agent.agent_id = "mock"
    agent._model = "test-model"
    tool = MagicMock()
    tool.spec.name = "system_volume"
    status = MagicMock()
    status.spec.name = "system_status"
    agent._tools = [tool, status]
    agent.run.return_value = AgentResult(
        content="Usas 62 % de RAM.",
        tool_results=[ToolResult(tool_name="system_status", content="RAM 62%")],
        turns=2,
    )
    return agent


@pytest.fixture
def client(agent):
    engine = MagicMock()
    engine.engine_id = "mock"
    engine.health.return_value = True
    engine.list_models.return_value = ["test-model"]
    engine.generate.return_value = {
        "content": "respuesta directa",
        "usage": {"prompt_tokens": 1, "completion_tokens": 1, "total_tokens": 2},
        "model": "test-model",
        "finish_reason": "stop",
    }
    app = create_app(engine, "test-model", agent=agent, config=_config())
    return TestClient(app)


def _ask(client, text, **extra):
    body = {"model": "test-model", "messages": [{"role": "user", "content": text}]}
    body.update(extra)
    return client.post("/v1/chat/completions", json=body)


def test_fastpath_answers_without_agent(client, agent, monkeypatch):
    monkeypatch.setattr(
        fastpath,
        "run_with_tool",
        lambda text: fastpath.FastResult("system_volume", "Volume: 50%"),
    )
    body = _ask(client, "sube el volumen a 50").json()
    assert body["choices"][0]["message"]["content"] == "Volume: 50%"
    assert body["jarvis"]["route"] == "fastpath"
    assert body["jarvis"]["tool"] == "system_volume"
    assert isinstance(body["jarvis"]["duration_ms"], int)
    agent.run.assert_not_called()


def test_fastpath_stream_ends_with_jarvis_meta(client, monkeypatch):
    monkeypatch.setattr(
        fastpath,
        "run_with_tool",
        lambda text: fastpath.FastResult("system_volume", "Volume: 50%"),
    )
    text = _ask(client, "sube el volumen a 50", stream=True).text
    assert "Volume: 50%" in text
    assert '"route": "fastpath"' in text
    assert text.rstrip().endswith("data: [DONE]")


def test_agent_answer_carries_route_meta(client, monkeypatch):
    monkeypatch.setattr(fastpath, "run_with_tool", lambda text: None)
    body = _ask(client, "cuanta RAM uso").json()
    meta = body["jarvis"]
    assert meta["route"] == "model"
    assert meta["model"] == "test-model"
    assert meta["tools"] == [{"name": "system_status", "ok": True}]
    assert isinstance(meta["duration_ms"], int)


def test_client_tools_skip_fastpath(client, monkeypatch):
    def boom(text):
        raise AssertionError("el atajo no debe correr con tools del cliente")

    monkeypatch.setattr(fastpath, "run_with_tool", boom)
    tools = [{"type": "function", "function": {"name": "x", "parameters": {}}}]
    resp = _ask(client, "sube el volumen a 50", tools=tools)
    assert resp.status_code == 200
    assert resp.json().get("jarvis") is None


def test_fastpath_skipped_when_agent_lacks_the_tool(client, agent, monkeypatch):
    """El atajo no salta la lista de herramientas que el agente tiene habilitadas."""

    def boom(text):
        raise AssertionError("el atajo no debe correr una herramienta no habilitada")

    status = MagicMock()
    status.spec.name = "system_status"
    agent._tools = [status]
    monkeypatch.setattr(fastpath, "run_with_tool", boom)
    body = _ask(client, "sube el volumen a 50").json()
    assert body["jarvis"]["route"] == "model"
    agent.run.assert_called_once()
