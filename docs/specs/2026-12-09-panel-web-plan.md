# Panel web de Jarvis — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Panel web propio de Jarvis (mundo "metro nocturno") con chat, recorrido de cada respuesta, red de dispositivos, controles de la PC y aprobaciones, servido por `jarvis serve` y usable en PC y celular.

**Architecture:** Parte A agrega al servidor Python endpoints directos `/v1/pc/*`, el atajo dentro de `/v1/chat/completions`, metadatos de recorrido (`jarvis`) en las respuestas y la opción de servir otra interfaz con `JARVIS_WEB_DIR`. Parte B crea `web/` (React + Vite + TS + Tailwind v4 + GSAP), que habla con esos endpoints por el mismo origen. Parte C compila, conecta el arranque automático y cierra con la revisión de impeccable.

**Tech Stack:** Python 3 + FastAPI + pytest · React 19, Vite, TypeScript, Tailwind CSS v4, GSAP + @gsap/react, react-markdown, Vitest + Testing Library · Fuente Overpass (@fontsource).

**Spec:** `docs/specs/2026-12-09-panel-web-design.md` · **Producto:** `PRODUCT.md`

**Reglas del repo:** español en UI y docs; commits pequeños con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; nada personal en código, ejemplos ni capturas; servidor solo en `127.0.0.1`.

**Decisión de alcance (cambia el spec):** el chat del panel usa peticiones **no streaming**. El camino del agente en el servidor no emite eventos por herramienta mientras trabaja (`_handle_agent_stream` manda la respuesta completa al final), así que el recorrido se anima **cuando llega la respuesta**; mientras espera, un "tren en camino" animado. La Tarea A0 ajusta el spec.

---

## Estructura de archivos

**Servidor (modificar / crear):**
- `src/openjarvis/tools/os_control.py` — `SystemStatusTool` agrega bytes de RAM y si la batería está enchufada.
- `src/openjarvis/server/pc_routes.py` (nuevo) — router `/v1/pc/*`.
- `src/openjarvis/fastpath.py` — `FastResult` + `run_with_tool()`.
- `src/openjarvis/server/models.py` — campo `jarvis` en `ChatCompletionResponse`.
- `src/openjarvis/server/routes.py` — atajo en el chat y metadatos del agente.
- `src/openjarvis/server/app.py` — registra `pc_routes`; `_resolve_static_dir()` con `JARVIS_WEB_DIR`.
- `scripts/windows/jarvis-serve.ps1` — define `JARVIS_WEB_DIR`.
- Pruebas: `tests/tools/test_os_control_status_meta.py`, `tests/server/test_pc_routes.py`, `tests/test_fastpath.py`, `tests/server/test_chat_jarvis_meta.py`, `tests/server/test_web_dir.py`.

**Panel (`web/`, todo nuevo):**
- `web/vite.config.ts`, `web/index.html`, `web/src/main.tsx`, `web/src/styles.css`
- `web/src/lib/types.ts` — tipos de la API.
- `web/src/lib/api.ts` — cliente (llave, errores).
- `web/src/lib/route.ts` — recorrido y formatos.
- `web/src/lib/nodes.ts` — nodos de la red y trazo de líneas.
- `web/src/hooks/usePoll.ts`, `web/src/hooks/useChat.ts`
- `web/src/components/`: `TopBar.tsx`, `ServicePill.tsx`, `Clock.tsx`, `BottomNav.tsx`, `RouteLine.tsx`, `Message.tsx`, `Composer.tsx`, `EmptyState.tsx`, `ChatPanel.tsx`, `NetworkMap.tsx`, `NodeCard.tsx`, `PcControls.tsx`, `Alerts.tsx`, `MobileSheet.tsx`
- `web/src/pages/PanelPage.tsx`, `web/src/pages/SettingsPage.tsx`, `web/src/App.tsx`
- Pruebas: `web/src/lib/api.test.ts`, `web/src/lib/route.test.ts`, `web/src/lib/nodes.test.ts`, `web/src/hooks/useChat.test.tsx`

---

# Parte A — Servidor

### Tarea A0: Ajustar el spec

**Files:** Modify `docs/specs/2026-12-09-panel-web-design.md`

- [ ] **Step 1: Editar dos frases del spec**

En "Cambios en el servidor", punto 4, reemplazar la frase que empieza con "En streaming ya existen los eventos `tool_results`…" por:

```markdown
El panel usa peticiones no streaming: el camino del agente no emite eventos por herramienta mientras trabaja, así que el recorrido se anima al llegar la respuesta. En streaming, el último fragmento lleva el mismo campo `jarvis`.
```

En "Contrato de dirección", línea "Movimiento característico", reemplazar "se dibuja estación por estación al ritmo de los eventos del servidor" por "se dibuja estación por estación al llegar la respuesta; mientras espera, un tren recorre un tramo punteado". En "Pantallas → Chat", reemplazar "Mientras responde: el recorrido avanza con los eventos; el texto llega en streaming." por "Mientras responde: un tramo punteado con un tren en camino.". En "Red de dispositivos" y en cualquier otra mención, cambiar "ESP32 (fase 4)" por "ESP32 (fase 5)".

- [ ] **Step 2: Commit**

```bash
git add docs/specs/2026-12-09-panel-web-design.md
git commit -m "docs(spec): non-streaming chat in the panel; ESP32 is phase 5"
```

### Tarea A1: Bytes de RAM y enchufe en `system_status`

**Files:**
- Modify: `src/openjarvis/tools/os_control.py:120` y `:138`
- Test: `tests/tools/test_os_control_status_meta.py`

- [ ] **Step 1: Escribir la prueba**

```python
"""system_status expone datos crudos para el panel (/v1/pc/status)."""

import pytest

from openjarvis.tools.os_control import SystemStatusTool


def test_status_metadata_includes_ram_bytes():
    pytest.importorskip("psutil")
    result = SystemStatusTool().execute()
    assert result.success
    meta = result.metadata
    assert meta["ram_total_bytes"] > 0
    assert 0 < meta["ram_used_bytes"] <= meta["ram_total_bytes"]


def test_status_metadata_battery_plugged_is_bool_when_present():
    pytest.importorskip("psutil")
    meta = SystemStatusTool().execute().metadata
    if "battery_percent" in meta:
        assert isinstance(meta["battery_plugged"], bool)
```

- [ ] **Step 2: Verificar que falla**

Run: `uv run --no-sync pytest tests/tools/test_os_control_status_meta.py -q`
Expected: FAIL con `KeyError: 'ram_total_bytes'`

- [ ] **Step 3: Implementar**

En `os_control.py`, cambiar la línea 120:

```python
        data: Dict[str, Any] = {
            "cpu_percent": cpu,
            "ram_percent": mem.percent,
            "ram_used_bytes": mem.used,
            "ram_total_bytes": mem.total,
        }
```

Y debajo de `data["battery_percent"] = battery.percent` (línea 138) agregar:

```python
            data["battery_plugged"] = bool(battery.power_plugged)
```

- [ ] **Step 4: Verificar que pasa (y que no rompe lo existente)**

Run: `uv run --no-sync pytest tests/tools/test_os_control_status_meta.py tests/tools/test_os_control.py -q`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/openjarvis/tools/os_control.py tests/tools/test_os_control_status_meta.py
git commit -m "feat(os_control): expose RAM bytes and battery plug state in system_status"
```

### Tarea A2: Router `/v1/pc/*`

**Files:**
- Create: `src/openjarvis/server/pc_routes.py`
- Modify: `src/openjarvis/server/app.py:484` (después de `app.include_router(analytics_router)`)
- Test: `tests/server/test_pc_routes.py`

- [ ] **Step 1: Escribir las pruebas**

```python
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
        lambda name, **p: ToolResult(tool_name=name, content="sin audio", success=False),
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
    paths = {getattr(r, "path", "") for r in app.routes}
    assert {"/v1/pc/status", "/v1/pc/volume", "/v1/pc/mute", "/v1/pc/brightness"} <= paths
```

- [ ] **Step 2: Verificar que falla**

Run: `uv run --no-sync pytest tests/server/test_pc_routes.py -q`
Expected: FAIL con `ImportError: cannot import name 'pc_routes'`

- [ ] **Step 3: Crear `src/openjarvis/server/pc_routes.py`**

```python
"""Endpoints directos para leer y ajustar la PC sin pasar por el modelo.

Los usa el panel web para sus medidores y controles deslizantes. Quedan bajo
``/v1``, así que el ``AuthMiddleware`` les exige la misma llave que al resto.
"""

from __future__ import annotations

import asyncio
from typing import Any, Dict

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from openjarvis.core.types import ToolResult

router = APIRouter(prefix="/v1/pc", tags=["pc"])

_GB = 1024**3


class LevelBody(BaseModel):
    level: int = Field(ge=0, le=100)


class MuteBody(BaseModel):
    muted: bool


def _run_tool(name: str, **params: Any) -> ToolResult:
    """Ejecuta una herramienta de ``os_control`` (punto único que las pruebas sustituyen)."""
    try:
        from openjarvis.tools import os_control
    except ImportError as exc:  # extra os-control no instalado
        raise HTTPException(
            status_code=501, detail="El extra os-control no está instalado."
        ) from exc

    tools = {
        "system_status": os_control.SystemStatusTool,
        "system_volume": os_control.SystemVolumeTool,
        "screen_brightness": os_control.ScreenBrightnessTool,
    }
    return tools[name]().execute(**params)


def _checked(result: ToolResult) -> ToolResult:
    if not result.success:
        raise HTTPException(status_code=503, detail=result.content)
    return result


def _volume(result: ToolResult) -> Dict[str, Any]:
    return {"level": result.metadata["level"], "muted": result.metadata["muted"]}


def _status_payload(
    status: ToolResult, volume: ToolResult, brightness: ToolResult
) -> Dict[str, Any]:
    meta = status.metadata
    battery = None
    if "battery_percent" in meta:
        battery = {
            "percent": round(meta["battery_percent"]),
            "plugged": bool(meta.get("battery_plugged", False)),
        }
    return {
        "ram": {
            "percent": round(meta["ram_percent"]),
            "used_gb": round(meta["ram_used_bytes"] / _GB, 1),
            "total_gb": round(meta["ram_total_bytes"] / _GB, 1),
        },
        "cpu": {"percent": round(meta["cpu_percent"])},
        "disk": (
            {"percent": round(meta["disk_percent"])} if "disk_percent" in meta else None
        ),
        "battery": battery,
        "volume": _volume(volume) if volume.success else None,
        "brightness": (
            {"level": brightness.metadata["levels"][0]} if brightness.success else None
        ),
    }


@router.get("/status")
async def pc_status() -> Dict[str, Any]:
    status, volume, brightness = await asyncio.gather(
        asyncio.to_thread(_run_tool, "system_status"),
        asyncio.to_thread(_run_tool, "system_volume", action="get"),
        asyncio.to_thread(_run_tool, "screen_brightness", action="get"),
    )
    return _status_payload(_checked(status), volume, brightness)


@router.post("/volume")
async def set_volume(body: LevelBody) -> Dict[str, Any]:
    result = await asyncio.to_thread(
        _run_tool, "system_volume", action="set", level=body.level
    )
    return _volume(_checked(result))


@router.post("/mute")
async def set_mute(body: MuteBody) -> Dict[str, Any]:
    action = "mute" if body.muted else "unmute"
    result = await asyncio.to_thread(_run_tool, "system_volume", action=action)
    return _volume(_checked(result))


@router.post("/brightness")
async def set_brightness(body: LevelBody) -> Dict[str, Any]:
    result = await asyncio.to_thread(
        _run_tool, "screen_brightness", action="set", level=body.level
    )
    return {"level": _checked(result).metadata["levels"][0]}


__all__ = ["router"]
```

- [ ] **Step 4: Registrar el router en `app.py`**

Justo después de `app.include_router(analytics_router)` (línea 484):

```python
    from openjarvis.server.pc_routes import router as pc_router

    app.include_router(pc_router)
```

- [ ] **Step 5: Verificar**

Run: `uv run --no-sync pytest tests/server/test_pc_routes.py -q` → Expected: 9 passed
Run: `uv run --no-sync ruff check src/openjarvis/server/pc_routes.py src/openjarvis/server/app.py tests/server/test_pc_routes.py` → Expected: All checks passed!

- [ ] **Step 6: Commit**

```bash
git add src/openjarvis/server/pc_routes.py src/openjarvis/server/app.py tests/server/test_pc_routes.py
git commit -m "feat(server): /v1/pc endpoints to read and set PC volume, brightness and status"
```

### Tarea A3: `fastpath.run_with_tool()`

**Files:**
- Modify: `src/openjarvis/fastpath.py:107-130`
- Test: `tests/test_fastpath.py` (agregar al final)

- [ ] **Step 1: Agregar la prueba**

Al final de `tests/test_fastpath.py`, y cambiar la importación de la línea 7 a `from openjarvis.fastpath import FastCommand, FastResult, match, normalize, run, run_with_tool`:

```python
def test_run_with_tool_devuelve_herramienta_y_texto():
    fake_tool = MagicMock()
    fake_tool.return_value.execute.return_value = MagicMock(
        success=True, content="Volume: 50%"
    )
    cmd = FastCommand("system_volume", {"action": "set", "level": 50})
    with (
        patch("openjarvis.fastpath.match", return_value=cmd),
        patch("openjarvis.tools.os_control.SystemVolumeTool", fake_tool),
    ):
        assert run_with_tool("sube el volumen a 50") == FastResult(
            "system_volume", "Volume: 50%"
        )


def test_run_with_tool_sin_match_devuelve_none():
    with patch("openjarvis.fastpath.match", return_value=None):
        assert run_with_tool("hola") is None
```

- [ ] **Step 2: Verificar que falla**

Run: `uv run --no-sync pytest tests/test_fastpath.py -q`
Expected: FAIL con `ImportError: cannot import name 'FastResult'`

- [ ] **Step 3: Implementar**

Reemplazar la función `run` (líneas 107-130) por:

```python
@dataclass(frozen=True)
class FastResult:
    """Resultado del atajo: qué herramienta corrió y su texto."""

    tool: str
    content: str


def run_with_tool(text: str) -> Optional[FastResult]:
    """Ejecuta la orden si el atajo la reconoce; si no, devuelve ``None``."""
    cmd = match(normalize(text))
    if cmd is None:
        return None

    try:
        from openjarvis.tools import os_control
    except ImportError:  # extra os-control no instalado
        return None

    tools = {
        "system_status": os_control.SystemStatusTool,
        "system_volume": os_control.SystemVolumeTool,
        "screen_brightness": os_control.ScreenBrightnessTool,
    }
    tool_cls = tools.get(cmd.tool)
    if tool_cls is None:
        return None
    result = tool_cls().execute(**cmd.params)
    if not getattr(result, "success", True):
        # Si la herramienta falla, que el agente lo intente con contexto.
        return None
    return FastResult(cmd.tool, str(result.content))


def run(text: str) -> Optional[str]:
    """Como :func:`run_with_tool`, pero devuelve solo el texto (lo usa ``jarvis ask``)."""
    result = run_with_tool(text)
    return result.content if result else None
```

(`dataclass` ya está importado en `fastpath.py` porque `FastCommand` lo usa.)

- [ ] **Step 4: Verificar**

Run: `uv run --no-sync pytest tests/test_fastpath.py -q` → Expected: 22 passed

- [ ] **Step 5: Commit**

```bash
git add src/openjarvis/fastpath.py tests/test_fastpath.py
git commit -m "feat(fastpath): run_with_tool returns the tool name with the result"
```

### Tarea A4: Atajo y metadatos `jarvis` en `/v1/chat/completions`

**Files:**
- Modify: `src/openjarvis/server/models.py:67-74`
- Modify: `src/openjarvis/server/routes.py` (imports; `chat_completions` después de la línea 168; `_handle_agent` 625-671; `_handle_agent_stream` 760-764)
- Test: `tests/server/test_chat_jarvis_meta.py`

- [ ] **Step 1: Escribir las pruebas**

```python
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
    agent._tools = ["system_status"]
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
```

- [ ] **Step 2: Verificar que falla**

Run: `uv run --no-sync pytest tests/server/test_chat_jarvis_meta.py -q`
Expected: FAIL (`KeyError: 'jarvis'` / el agente sí se llama)

- [ ] **Step 3: Campo `jarvis` en `models.py`**

En `ChatCompletionResponse`, después de `complexity: Optional[ComplexityInfo] = None`:

```python
    # Recorrido de la respuesta para el panel web de Jarvis
    # (route: "fastpath" | "model", herramientas usadas y duración).
    jarvis: Optional[Dict[str, Any]] = None
```

- [ ] **Step 4: Imports y helpers en `routes.py`**

Agregar `import json` e `import time` junto a los otros imports de la librería estándar (después de `import threading`). Agregar estas funciones antes de `def _response_content(response)`:

```python
def _last_user_text(messages) -> str:
    for message in reversed(messages):
        if message.role == "user" and isinstance(message.content, str):
            if message.content.strip():
                return message.content
    return ""


def _try_fastpath(text: str):
    """Corre el atajo de Jarvis; devuelve ``(FastResult, ms)`` o ``None``."""
    started = time.perf_counter()
    try:
        from openjarvis import fastpath
    except ImportError:
        return None
    result = fastpath.run_with_tool(text)
    if result is None:
        return None
    return result, int((time.perf_counter() - started) * 1000)


def _fastpath_response(fast, model: str, *, stream: bool):
    result, duration_ms = fast
    meta = {"route": "fastpath", "tool": result.tool, "duration_ms": duration_ms}
    response = ChatCompletionResponse(
        model=model,
        choices=[
            Choice(
                message=ChoiceMessage(role="assistant", content=result.content),
                finish_reason="stop",
            )
        ],
        jarvis=meta,
    )
    if not stream:
        return response

    async def generate():
        first = ChatCompletionChunk(
            id=response.id,
            model=model,
            choices=[
                StreamChoice(
                    delta=DeltaMessage(role="assistant", content=result.content)
                )
            ],
        )
        yield f"data: {first.model_dump_json()}\n\n"
        finish = json.loads(
            ChatCompletionChunk(
                id=response.id,
                model=model,
                choices=[StreamChoice(delta=DeltaMessage(), finish_reason="stop")],
            ).model_dump_json()
        )
        finish["jarvis"] = meta
        yield f"data: {json.dumps(finish)}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "Connection": "keep-alive"},
    )
```

- [ ] **Step 5: Llamar al atajo en `chat_completions`**

Justo después del bloque `use_server_agent = (...)` (termina en la línea 168), antes de `# Inject memory context`:

```python
    # Atajo de Jarvis: órdenes cortas de la PC sin modelo (no aplica si el
    # cliente trae sus propias tools: ahí quiere la decisión cruda del modelo).
    if not request_body.tools:
        raw_query = _last_user_text(request_body.messages)
        if raw_query:
            fast = await asyncio.to_thread(_try_fastpath, raw_query)
            if fast is not None:
                return _fastpath_response(fast, model, stream=request_body.stream)
```

- [ ] **Step 6: Metadatos en `_handle_agent`**

En `_handle_agent`, inmediatamente antes de `with _get_agent_model_lock(agent):` agregar `started = time.perf_counter()`. Después del bloque `usage = UsageInfo(...)` agregar:

```python
    jarvis_meta = {
        "route": "model",
        "model": model or original_model,
        "tools": [
            {"name": tr.tool_name, "ok": bool(tr.success)}
            for tr in result.tool_results
        ],
        "duration_ms": int((time.perf_counter() - started) * 1000),
    }
```

y en el `return ChatCompletionResponse(...)` de esa función agregar el argumento `jarvis=jarvis_meta,` después de `complexity=complexity_info,`.

- [ ] **Step 7: Metadatos en el último fragmento de `_handle_agent_stream`**

Después de `finish_data["usage"] = response.usage.model_dump()`:

```python
        if response.jarvis is not None:
            finish_data["jarvis"] = response.jarvis
```

- [ ] **Step 8: Verificar (nuevas y existentes)**

Run: `uv run --no-sync pytest tests/server/test_chat_jarvis_meta.py tests/server/test_routes.py tests/server/test_stream_bridge.py tests/test_fastpath.py -q`
Expected: todo PASS (las fallas previas conocidas no están en estos archivos)
Run: `uv run --no-sync ruff check src/openjarvis/server/routes.py src/openjarvis/server/models.py tests/server/test_chat_jarvis_meta.py` → All checks passed!

- [ ] **Step 9: Commit**

```bash
git add src/openjarvis/server/models.py src/openjarvis/server/routes.py tests/server/test_chat_jarvis_meta.py
git commit -m "feat(server): fastpath in chat completions and jarvis route metadata"
```

### Tarea A5: Servir otra interfaz con `JARVIS_WEB_DIR`

**Files:**
- Modify: `src/openjarvis/server/app.py:539-541`
- Modify: `scripts/windows/jarvis-serve.ps1`
- Test: `tests/server/test_web_dir.py`

- [ ] **Step 1: Escribir la prueba**

```python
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
```

- [ ] **Step 2: Verificar que falla**

Run: `uv run --no-sync pytest tests/server/test_web_dir.py -q`
Expected: FAIL con `ImportError: cannot import name '_resolve_static_dir'`

- [ ] **Step 3: Implementar en `app.py`**

Agregar a nivel de módulo, antes de `def create_app(`:

```python
def _resolve_static_dir() -> pathlib.Path:
    """Interfaz que sirve el servidor: ``JARVIS_WEB_DIR`` si tiene un index.html
    (el panel de Jarvis, ``web/dist``); si no, la de OpenJarvis en ``static/``."""
    override = os.environ.get("JARVIS_WEB_DIR", "").strip()
    if override:
        candidate = pathlib.Path(override)
        if (candidate / "index.html").is_file():
            return candidate
    return pathlib.Path(__file__).parent / "static"
```

Y reemplazar la línea `static_dir = pathlib.Path(__file__).parent / "static"` (línea 540) por:

```python
    static_dir = _resolve_static_dir()
```

- [ ] **Step 4: Verificar (nuevas y las de PWA existentes)**

Run: `uv run --no-sync pytest tests/server/test_web_dir.py tests/server/test_pwa_serving.py -q` → Expected: PASS

- [ ] **Step 5: `jarvis-serve.ps1` usa el panel si está compilado**

En `scripts/windows/jarvis-serve.ps1`, después de `$env:PYTHONIOENCODING = 'utf-8'`:

```powershell
# Sirve el panel web de Jarvis si ya está compilado (web/dist).
$webDist = Join-Path $repo 'web\dist'
if (Test-Path (Join-Path $webDist 'index.html')) { $env:JARVIS_WEB_DIR = $webDist }
```

Guardar el archivo en UTF-8 **con BOM** (PowerShell 5.1):

```powershell
$f = 'scripts\windows\jarvis-serve.ps1'; $c = [IO.File]::ReadAllText($f); [IO.File]::WriteAllText($f, $c, [Text.UTF8Encoding]::new($true))
```

- [ ] **Step 6: Commit**

```bash
git add src/openjarvis/server/app.py tests/server/test_web_dir.py scripts/windows/jarvis-serve.ps1
git commit -m "feat(server): serve the Jarvis panel from JARVIS_WEB_DIR"
```

---

# Parte B — Panel `web/`

Antes de empezar la Parte B, cargar las skills `gsap-react` y `gsap-core` (animaciones) y `impeccable` (oficio visual). Las referencias de calidad del mundo están en `.impeccable/reference/` y el boceto elegido en `.impeccable/mocks/decision/challenger-transit.html`.

### Tarea B0: Contrato de dirección como surface brief

- [ ] **Step 1:** Escribir el cuerpo en `.impeccable/brief-panel.md` copiando la sección "Contrato de dirección" del spec (THESIS, OWN-WORLD, STORY, FIRST VIEWPORT, FORM con `seed: bb79ca74118d742a`, movimiento y FINISH) más una línea de alcance "Operate · Panel y Ajustes".
- [ ] **Step 2:** Registrar el brief:

```powershell
& $env:USERPROFILE\.claude\skills\impeccable\scripts\impeccable.cmd surface-brief write web/src/App.tsx .impeccable/brief-panel.md
& $env:USERPROFILE\.claude\skills\impeccable\scripts\impeccable.cmd surface-brief read web/src/App.tsx
```

Expected: la lectura muestra los seis bloques y el seed. (No se hace commit: `.impeccable/` es local.)

### Tarea B1: Esqueleto de la app

**Files:** Create `web/` (Vite), `web/vite.config.ts`, `web/index.html`, `web/src/main.tsx`, `web/src/styles.css`; borrar los archivos de ejemplo de la plantilla.

- [ ] **Step 1: Crear el proyecto e instalar dependencias**

```powershell
Set-Location (git rev-parse --show-toplevel)
npm create vite@latest web -- --template react-ts
cd web
npm install
npm install gsap @gsap/react react-markdown remark-gfm @fontsource/overpass
npm install -D tailwindcss @tailwindcss/vite vitest jsdom @testing-library/react @testing-library/dom
Remove-Item src\App.css, src\index.css, src\App.tsx, src\assets -Recurse -Force
Remove-Item public\vite.svg -ErrorAction SilentlyContinue
```

Expected: `web/node_modules` existe; `web/.gitignore` (de la plantilla) ya ignora `node_modules` y `dist`. Si `npm create vite` pregunta si instalar y arrancar ya, responder **No** (las instalaciones van en las líneas siguientes).

En `web/tsconfig.app.json`, agregar junto a `"include": ["src"]` la línea `"exclude": ["src/**/*.test.ts", "src/**/*.test.tsx"]`: las pruebas las corre Vitest y no deben frenar `npm run build`.

- [ ] **Step 2: `web/vite.config.ts`**

```ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    proxy: {
      "/v1": "http://127.0.0.1:8000",
      "/health": "http://127.0.0.1:8000",
    },
  },
  test: { environment: "jsdom" },
});
```

- [ ] **Step 3: `web/index.html`**

```html
<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <meta name="theme-color" content="#0B1230" />
    <title>Jarvis</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

- [ ] **Step 4: `web/src/styles.css`**

```css
@import "tailwindcss";
@import "@fontsource/overpass/400.css";
@import "@fontsource/overpass/600.css";
@import "@fontsource/overpass/800.css";

@theme {
  --color-enamel: #0b1230;
  --color-enamel-2: #111b42;
  --color-rule: #24325f;
  --color-porcelain: #f4f1ea;
  --color-mist: #aeb7d1;
  --color-line-model: #e21d2d;
  --color-line-fast: #1e5bff;
  --color-line-pc: #22b14c;
  --color-line-pending: #ffc20e;
  --font-sans: "Overpass", system-ui, sans-serif;
}

@layer base {
  html, body, #root { height: 100%; }
  body {
    @apply bg-enamel text-porcelain font-sans antialiased;
    font-variant-numeric: tabular-nums;
  }
  :focus-visible { outline: 2px solid var(--color-line-pending); outline-offset: 2px; }
}

@layer components {
  .label { @apply text-xs font-semibold uppercase tracking-[0.14em] text-mist; }
  .prose-jarvis p + p { @apply mt-3; }
  .prose-jarvis ul { @apply mt-2 list-disc pl-5; }
  .prose-jarvis ol { @apply mt-2 list-decimal pl-5; }
  .prose-jarvis code { @apply rounded bg-enamel-2 px-1.5 py-0.5 text-[0.9em]; }
  .prose-jarvis a { @apply underline decoration-line-fast underline-offset-4; }
}
```

- [ ] **Step 5: `web/src/main.tsx`** (App llega en B8; por ahora un marcador)

```tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import App from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

y `web/src/App.tsx` provisional:

```tsx
export default function App() {
  return <p className="label p-8">JARVIS</p>;
}
```

- [ ] **Step 6: Verificar la compilación**

Run: `cd web; npm run build`
Expected: `dist/index.html` generado sin errores de TypeScript.

- [ ] **Step 7: Commit**

```bash
git add web
git commit -m "feat(web): scaffold Jarvis panel (Vite, React, Tailwind v4, GSAP)"
```

### Tarea B2: Tipos y cliente de la API

**Files:** Create `web/src/lib/types.ts`, `web/src/lib/api.ts` · Test `web/src/lib/api.test.ts`

- [ ] **Step 1: `web/src/lib/types.ts`**

```ts
export interface PcStatus {
  ram: { percent: number; used_gb: number; total_gb: number };
  cpu: { percent: number };
  disk: { percent: number } | null;
  battery: { percent: number; plugged: boolean } | null;
  volume: VolumeState | null;
  brightness: BrightnessState | null;
}
export interface VolumeState { level: number; muted: boolean }
export interface BrightnessState { level: number }

export interface ToolUse { name: string; ok: boolean }
export interface JarvisMeta {
  route: "fastpath" | "model";
  tool?: string;
  model?: string;
  tools?: ToolUse[];
  duration_ms: number;
}

export interface ChatMessage { role: "user" | "assistant"; content: string }
export interface ChatResponse {
  model: string;
  choices: { message: { content: string | null } }[];
  jarvis?: JarvisMeta;
}

export interface ServerInfo { model: string; agent: string; engine: string }
export interface Approval {
  id: string;
  action_type: string;
  description: string;
  status: string;
  created_at: number;
  expires_at: number | null;
}
```

- [ ] **Step 2: Escribir las pruebas `web/src/lib/api.test.ts`**

```ts
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, ApiError, errorText, getKey, ServerDown, setKey } from "./api";

const ok = (body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));

describe("api", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it("manda la llave como Bearer cuando existe", async () => {
    setKey("secreta");
    const fetchMock = vi.fn(() => ok({ model: "m", agent: "a", engine: "e" }));
    vi.stubGlobal("fetch", fetchMock);
    await api.info();
    const headers = fetchMock.mock.calls[0][1].headers as Headers;
    expect(headers.get("Authorization")).toBe("Bearer secreta");
  });

  it("no manda Authorization sin llave", async () => {
    const fetchMock = vi.fn(() => ok({ status: "ok" }));
    vi.stubGlobal("fetch", fetchMock);
    await api.health();
    expect((fetchMock.mock.calls[0][1].headers as Headers).has("Authorization")).toBe(false);
  });

  it("setKey vacío borra la llave", () => {
    setKey("x");
    setKey("");
    expect(getKey()).toBe("");
  });

  it("convierte 401 en ApiError con mensaje de llave", async () => {
    vi.stubGlobal("fetch", vi.fn(() =>
      Promise.resolve(new Response(JSON.stringify({ detail: "Unauthorized" }), { status: 401 }))));
    const err = await api.info().catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(401);
    expect(errorText(err)).toMatch(/llave/);
  });

  it("convierte un fallo de red en ServerDown", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new TypeError("Failed to fetch"))));
    const err = await api.health().catch((e) => e);
    expect(err).toBeInstanceOf(ServerDown);
    expect(errorText(err)).toBe("El servidor no responde.");
  });

  it("setVolume manda el nivel como JSON", async () => {
    const fetchMock = vi.fn(() => ok({ level: 30, muted: false }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await api.setVolume(30)).toEqual({ level: 30, muted: false });
    expect(fetchMock.mock.calls[0][0]).toBe("/v1/pc/volume");
    expect(fetchMock.mock.calls[0][1].body).toBe('{"level":30}');
  });
});
```

- [ ] **Step 3: Verificar que falla**

Run: `cd web; npx vitest run src/lib/api.test.ts` → Expected: FAIL (no existe `./api`)

- [ ] **Step 4: `web/src/lib/api.ts`**

```ts
import type {
  Approval, BrightnessState, ChatMessage, ChatResponse, PcStatus, ServerInfo, VolumeState,
} from "./types";

const KEY = "jarvis.apiKey";

export const getKey = (): string => localStorage.getItem(KEY) ?? "";
export const setKey = (key: string): void => {
  if (key) localStorage.setItem(KEY, key);
  else localStorage.removeItem(KEY);
};

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
export class ServerDown extends Error {
  constructor() {
    super("El servidor no responde.");
  }
}

export function errorText(err: unknown): string {
  if (err instanceof ServerDown) return err.message;
  if (err instanceof ApiError) {
    if (err.status === 401) return "Falta la llave o no es válida. Ponla en Ajustes.";
    return `Error ${err.status}: ${err.message}`;
  }
  return "Algo salió mal.";
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const key = getKey();
  if (key) headers.set("Authorization", `Bearer ${key}`);
  if (init.body) headers.set("Content-Type", "application/json");
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers });
  } catch {
    throw new ServerDown();
  }
  if (!res.ok) {
    let detail = res.statusText;
    try {
      detail = (await res.json()).detail ?? detail;
    } catch {
      /* cuerpo sin JSON */
    }
    throw new ApiError(res.status, String(detail));
  }
  return (await res.json()) as T;
}

const post = <T>(path: string, body?: unknown) =>
  request<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });

export const api = {
  health: () => request<{ status: string }>("/health"),
  info: () => request<ServerInfo>("/v1/info"),
  models: () => request<{ data: { id: string }[] }>("/v1/models"),
  pcStatus: () => request<PcStatus>("/v1/pc/status"),
  setVolume: (level: number) => post<VolumeState>("/v1/pc/volume", { level }),
  setMute: (muted: boolean) => post<VolumeState>("/v1/pc/mute", { muted }),
  setBrightness: (level: number) => post<BrightnessState>("/v1/pc/brightness", { level }),
  chat: (model: string, messages: ChatMessage[]) =>
    post<ChatResponse>("/v1/chat/completions", { model, messages }),
  pendingApprovals: () => request<{ actions: Approval[]; count: number }>("/v1/approvals/pending"),
  approve: (id: string) => post(`/v1/approvals/${encodeURIComponent(id)}/approve`),
  deny: (id: string) => post(`/v1/approvals/${encodeURIComponent(id)}/deny`),
};
```

- [ ] **Step 5: Verificar** — Run: `npx vitest run src/lib/api.test.ts` → Expected: 6 passed

- [ ] **Step 6: Commit**

```bash
git add web/src/lib/types.ts web/src/lib/api.ts web/src/lib/api.test.ts
git commit -m "feat(web): API client with bearer key and Spanish error texts"
```

### Tarea B3: Recorrido y nodos (lógica pura)

**Files:** Create `web/src/lib/route.ts`, `web/src/lib/nodes.ts` · Test `web/src/lib/route.test.ts`, `web/src/lib/nodes.test.ts`

- [ ] **Step 1: Pruebas `web/src/lib/route.test.ts`**

```ts
import { describe, expect, it } from "vitest";
import { buildRoute, formatDuration, modelLabel } from "./route";

describe("buildRoute", () => {
  it("atajo: orden, atajo y la herramienta", () => {
    const r = buildRoute({ route: "fastpath", tool: "system_volume", duration_ms: 300 });
    expect(r.map((s) => [s.label, s.line])).toEqual([
      ["Tu orden", "fast"], ["Atajo", "fast"], ["Volumen", "pc"],
    ]);
  });

  it("modelo con herramientas de PC y una que falló", () => {
    const r = buildRoute({
      route: "model", model: "gemini-3.5-flash-lite", duration_ms: 1800,
      tools: [{ name: "screen_brightness", ok: true }, { name: "web_search", ok: false }],
    });
    expect(r.map((s) => [s.label, s.line, s.ok])).toEqual([
      ["Tu orden", "model", true], ["Gemini", "model", true],
      ["Brillo", "pc", true], ["Búsqueda web", "model", false],
    ]);
  });

  it("sin metadatos: orden y modelo genérico", () => {
    expect(buildRoute(undefined).map((s) => s.label)).toEqual(["Tu orden", "Modelo"]);
  });

  it("ids únicos aunque se repita una herramienta", () => {
    const r = buildRoute({ route: "model", duration_ms: 1,
      tools: [{ name: "think", ok: true }, { name: "think", ok: true }] });
    expect(new Set(r.map((s) => s.id)).size).toBe(r.length);
  });
});

describe("formatos", () => {
  it("duración en ms o segundos con coma", () => {
    expect(formatDuration(320)).toBe("320 ms");
    expect(formatDuration(1840)).toBe("1,8 s");
  });
  it("nombre corto del modelo", () => {
    expect(modelLabel("gemini-3.5-flash")).toBe("Gemini");
    expect(modelLabel("qwen3.5:4b-q4_K_M")).toBe("qwen3.5");
    expect(modelLabel("")).toBe("Modelo");
  });
});
```

- [ ] **Step 2: Pruebas `web/src/lib/nodes.test.ts`**

```ts
import { describe, expect, it } from "vitest";
import { linkPath, NODES } from "./nodes";

describe("nodes", () => {
  it("el servidor es el único intercambio", () => {
    expect(NODES.filter((n) => n.interchange).map((n) => n.id)).toEqual(["server"]);
  });
  it("las fases futuras coinciden con el roadmap", () => {
    const future = Object.fromEntries(NODES.filter((n) => n.phase).map((n) => [n.id, n.phase]));
    expect(future).toEqual({ voice: 2, pi: 3, esp32: 5 });
  });
  it("linkPath dobla solo a 45 grados", () => {
    expect(linkPath({ x: 50, y: 45 }, { x: 84, y: 72 })).toBe("M50 45 H57 L84 72");
    expect(linkPath({ x: 50, y: 45 }, { x: 50, y: 92 })).toBe("M50 45 V92 L50 92");
  });
});
```

- [ ] **Step 3: Verificar que fallan** — Run: `npx vitest run src/lib` → Expected: FAIL (módulos no existen)

- [ ] **Step 4: `web/src/lib/route.ts`**

```ts
import type { JarvisMeta } from "./types";

export type Line = "model" | "fast" | "pc" | "pending";
export interface Station { id: string; label: string; line: Line; ok: boolean }

const TOOL_LABELS: Record<string, string> = {
  system_status: "Estado PC",
  system_volume: "Volumen",
  screen_brightness: "Brillo",
  window_manager: "Ventanas",
  calculator: "Calculadora",
  web_search: "Búsqueda web",
  think: "Pensar",
};
const PC_TOOLS = new Set(["system_status", "system_volume", "screen_brightness", "window_manager"]);

export const toolLabel = (name: string) => TOOL_LABELS[name] ?? name;

export function modelLabel(id?: string): string {
  if (!id) return "Modelo";
  if (id.startsWith("gemini")) return "Gemini";
  if (id.startsWith("claude")) return "Claude";
  return id.split(":")[0];
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(1).replace(".", ",")} s`;
}

export const PENDING_ROUTE: Station[] = [
  { id: "start", label: "Tu orden", line: "pending", ok: true },
  { id: "wait", label: "En camino", line: "pending", ok: true },
];

export function buildRoute(meta: JarvisMeta | undefined): Station[] {
  if (meta?.route === "fastpath") {
    const out: Station[] = [
      { id: "start", label: "Tu orden", line: "fast", ok: true },
      { id: "fast", label: "Atajo", line: "fast", ok: true },
    ];
    if (meta.tool) out.push({ id: `t0-${meta.tool}`, label: toolLabel(meta.tool), line: "pc", ok: true });
    return out;
  }
  const out: Station[] = [
    { id: "start", label: "Tu orden", line: "model", ok: true },
    { id: "model", label: modelLabel(meta?.model), line: "model", ok: true },
  ];
  (meta?.tools ?? []).forEach((t, i) =>
    out.push({
      id: `t${i}-${t.name}`,
      label: toolLabel(t.name),
      line: PC_TOOLS.has(t.name) ? "pc" : "model",
      ok: t.ok,
    }),
  );
  return out;
}
```

- [ ] **Step 5: `web/src/lib/nodes.ts`**

```ts
export type NodeId = "server" | "pc" | "phone" | "voice" | "pi" | "esp32";

export interface MapNode {
  id: NodeId;
  label: string;
  x: number; // 0-100 dentro del mapa cuadrado
  y: number;
  interchange?: boolean;
  phase?: number; // fase futura del roadmap; sin fase = activo hoy
  about: string;
}

export const NODES: MapNode[] = [
  { id: "server", label: "Servidor", x: 50, y: 45, interchange: true,
    about: "El cerebro: atiende el chat, el atajo y las herramientas en 127.0.0.1:8000." },
  { id: "pc", label: "Esta PC", x: 84, y: 72,
    about: "Volumen, brillo, memoria y ventanas de esta computadora." },
  { id: "phone", label: "Celular", x: 16, y: 72,
    about: "Abre esta misma dirección por Tailscale (tailscale serve). El acceso de fuera se completa en la fase 7." },
  { id: "voice", label: "Voz", x: 16, y: 14, phase: 2,
    about: "Palabra de activación, voz a texto y respuesta hablada." },
  { id: "pi", label: "Raspberry Pi", x: 84, y: 14, phase: 3,
    about: "Centro de comunicación de la casa." },
  { id: "esp32", label: "ESP32", x: 50, y: 92, phase: 5,
    about: "Nodos físicos: sensores y relés." },
];

export const SERVER = NODES[0];

/** Trazo de metro: recto y luego a 45 grados, en coordenadas 0-100. */
export function linkPath(a: { x: number; y: number }, b: { x: number; y: number }): string {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const adx = Math.abs(dx);
  const ady = Math.abs(dy);
  if (adx >= ady) {
    const hx = a.x + Math.sign(dx) * (adx - ady);
    return `M${a.x} ${a.y} H${hx} L${b.x} ${b.y}`;
  }
  const vy = a.y + Math.sign(dy) * (ady - adx);
  return `M${a.x} ${a.y} V${vy} L${b.x} ${b.y}`;
}
```

- [ ] **Step 6: Verificar** — Run: `npx vitest run src/lib` → Expected: todo PASS

- [ ] **Step 7: Commit**

```bash
git add web/src/lib/route.ts web/src/lib/nodes.ts web/src/lib/route.test.ts web/src/lib/nodes.test.ts
git commit -m "feat(web): route stations and device network model"
```

### Tarea B4: Hooks `usePoll` y `useChat`

**Files:** Create `web/src/hooks/usePoll.ts`, `web/src/hooks/useChat.ts` · Test `web/src/hooks/useChat.test.tsx`

- [ ] **Step 1: Prueba `web/src/hooks/useChat.test.tsx`**

```tsx
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api, ServerDown } from "../lib/api";
import { useChat } from "./useChat";

afterEach(() => vi.restoreAllMocks());

describe("useChat", () => {
  it("manda el historial y guarda la respuesta con su recorrido", async () => {
    const spy = vi.spyOn(api, "chat").mockResolvedValue({
      model: "m",
      choices: [{ message: { content: "Volumen al 50 %." } }],
      jarvis: { route: "fastpath", tool: "system_volume", duration_ms: 300 },
    });
    const { result } = renderHook(() => useChat("m"));
    await act(() => result.current.send("sube el volumen a 50"));
    expect(spy).toHaveBeenCalledWith("m", [{ role: "user", content: "sube el volumen a 50" }]);
    const reply = result.current.turns[1];
    expect(reply).toMatchObject({ role: "jarvis", status: "done", text: "Volumen al 50 %." });
    expect(reply.meta?.route).toBe("fastpath");
  });

  it("marca error y permite reintentar", async () => {
    const spy = vi.spyOn(api, "chat")
      .mockRejectedValueOnce(new ServerDown())
      .mockResolvedValueOnce({ model: "m", choices: [{ message: { content: "ok" } }] });
    const { result } = renderHook(() => useChat("m"));
    await act(() => result.current.send("hola"));
    expect(result.current.turns[1]).toMatchObject({ status: "error", error: "El servidor no responde." });
    await act(() => result.current.retry(result.current.turns[1].id));
    await waitFor(() => expect(result.current.turns.at(-1)?.status).toBe("done"));
    expect(result.current.turns).toHaveLength(2);
    expect(spy).toHaveBeenCalledTimes(2);
  });
});
```

- [ ] **Step 2: Verificar que falla** — Run: `npx vitest run src/hooks` → Expected: FAIL

- [ ] **Step 3: `web/src/hooks/usePoll.ts`**

```ts
import { useCallback, useEffect, useRef, useState } from "react";

/** Llama a `fn` al montar y cada `ms` mientras la pestaña está visible. */
export function usePoll<T>(fn: () => Promise<T>, ms: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const refresh = useCallback(async () => {
    try {
      setData(await fnRef.current());
      setError(null);
    } catch (err) {
      setError(err);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const id = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, ms);
    const onVisible = () => document.visibilityState === "visible" && void refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [ms, refresh]);

  return { data, error, refresh, setData };
}
```

- [ ] **Step 4: `web/src/hooks/useChat.ts`**

```ts
import { useCallback, useRef, useState } from "react";
import { api, ApiError, errorText } from "../lib/api";
import type { ChatMessage, JarvisMeta } from "../lib/types";

export interface Turn {
  id: string;
  role: "user" | "jarvis";
  text: string;
  status: "pending" | "done" | "error";
  meta?: JarvisMeta;
  error?: string;
  errorStatus?: number;
}

const history = (turns: Turn[]): ChatMessage[] =>
  turns
    .filter((t) => t.status === "done")
    .map((t) => ({ role: t.role === "user" ? "user" : "assistant", content: t.text }));

export function useChat(model: string) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const turnsRef = useRef<Turn[]>([]);
  turnsRef.current = turns;

  const ask = useCallback(
    async (prior: Turn[], text: string) => {
      const user: Turn = { id: crypto.randomUUID(), role: "user", text, status: "done" };
      const reply: Turn = { id: crypto.randomUUID(), role: "jarvis", text: "", status: "pending" };
      setTurns([...prior, user, reply]);
      const patch = (p: Partial<Turn>) =>
        setTurns((all) => all.map((t) => (t.id === reply.id ? { ...t, ...p } : t)));
      try {
        const res = await api.chat(model, [...history(prior), { role: "user", content: text }]);
        patch({ status: "done", text: res.choices[0]?.message.content ?? "", meta: res.jarvis });
      } catch (err) {
        patch({
          status: "error",
          error: errorText(err),
          errorStatus: err instanceof ApiError ? err.status : undefined,
        });
      }
    },
    [model],
  );

  const send = useCallback((text: string) => ask(turnsRef.current, text), [ask]);

  /** Quita el par fallido (orden + error) y vuelve a mandar la misma orden. */
  const retry = useCallback(
    (replyId: string) => {
      const all = turnsRef.current;
      const i = all.findIndex((t) => t.id === replyId);
      if (i < 1) return Promise.resolve();
      return ask(all.slice(0, i - 1), all[i - 1].text);
    },
    [ask],
  );

  return { turns, send, retry, busy: turns.some((t) => t.status === "pending") };
}
```

- [ ] **Step 5: Verificar** — Run: `npx vitest run src/hooks` → Expected: 2 passed

- [ ] **Step 6: Commit**

```bash
git add web/src/hooks
git commit -m "feat(web): polling and chat hooks with retry"
```

### Tarea B5: Recorrido animado (`RouteLine`) — firma del mundo

**Files:** Create `web/src/components/RouteLine.tsx`

Usar la skill `gsap-react` (useGSAP, scope, limpieza) al escribir este componente.

- [ ] **Step 1: Escribir el componente**

```tsx
import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { formatDuration, type Line, type Station } from "../lib/route";

gsap.registerPlugin(useGSAP);

const FILL: Record<Line, string> = {
  model: "bg-line-model", fast: "bg-line-fast", pc: "bg-line-pc", pending: "bg-line-pending",
};
const RING: Record<Line, string> = {
  model: "border-line-model", fast: "border-line-fast", pc: "border-line-pc", pending: "border-line-pending",
};

interface Props { stations: Station[]; durationMs?: number; pending?: boolean }

export default function RouteLine({ stations, durationMs, pending = false }: Props) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        if (pending) {
          gsap.fromTo(".route-train", { x: -8 }, { x: 48, duration: 0.9, ease: "sine.inOut", repeat: -1, yoyo: true });
          return;
        }
        gsap.timeline()
          .from(".route-seg", { scaleX: 0, transformOrigin: "left center", duration: 0.22, ease: "power2.out", stagger: 0.16 })
          .from(".route-stop", { scale: 0, duration: 0.2, ease: "back.out(2.2)", stagger: 0.16 }, 0)
          .from(".route-time", { autoAlpha: 0, x: -6, duration: 0.25 }, ">-0.05");
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [pending, stations.length] },
  );

  const summary = stations.map((s) => s.label + (s.ok ? "" : " (falló)")).join(", ");
  return (
    <div
      ref={root}
      role="img"
      aria-label={`Recorrido: ${summary}${durationMs != null ? `, ${formatDuration(durationMs)}` : ""}`}
      className="mt-3 flex flex-wrap items-start gap-y-3 text-xs text-mist"
    >
      {stations.map((s, i) => (
        <div key={s.id} className="flex items-start">
          {i > 0 && (
            <span
              aria-hidden
              className={
                s.line === "pending"
                  ? `route-seg mt-[7px] w-10 border-t-[6px] border-dotted ${RING[s.line]}`
                  : `route-seg mt-[7px] h-1.5 w-10 ${FILL[s.line]}`
              }
            />
          )}
          <div className="flex w-20 flex-col items-center gap-1.5 text-center">
            <span
              aria-hidden
              className={`route-stop grid size-5 place-items-center rounded-full border-4 bg-porcelain ${RING[s.line]}`}
            >
              {!s.ok && <span className="text-[10px] leading-none font-extrabold text-line-model">✕</span>}
            </span>
            <span className={s.ok ? "" : "line-through decoration-line-model decoration-2"}>{s.label}</span>
          </div>
        </div>
      ))}
      {pending && <span aria-hidden className="route-train mt-1.5 ml-1 size-2.5 rounded-full bg-porcelain" />}
      {!pending && durationMs != null && (
        <span className="route-time label mt-1 ml-3 text-porcelain">{formatDuration(durationMs)}</span>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Verificar tipos** — Run: `npx tsc -b` → Expected: sin errores

- [ ] **Step 3: Commit**

```bash
git add web/src/components/RouteLine.tsx
git commit -m "feat(web): animated route line (GSAP) for each Jarvis reply"
```

### Tarea B6: Chat (`Message`, `Composer`, `EmptyState`, `ChatPanel`, `Alerts`)

**Files:** Create los cinco componentes en `web/src/components/`

- [ ] **Step 1: `Message.tsx`**

```tsx
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Turn } from "../hooks/useChat";
import { buildRoute, PENDING_ROUTE } from "../lib/route";
import RouteLine from "./RouteLine";

interface Props { turn: Turn; onRetry: () => void; onOpenSettings: () => void }

export default function Message({ turn, onRetry, onOpenSettings }: Props) {
  if (turn.role === "user") {
    return (
      <li className="max-w-[85%] self-end rounded-2xl rounded-br-sm bg-porcelain px-4 py-3 text-enamel">
        {turn.text}
      </li>
    );
  }
  return (
    <li className="max-w-[92%] self-start">
      {turn.status === "pending" && <RouteLine stations={PENDING_ROUTE} pending />}
      {turn.status === "done" && (
        <>
          <div className="prose-jarvis text-[17px] leading-relaxed">
            <Markdown remarkPlugins={[remarkGfm]}>{turn.text}</Markdown>
          </div>
          <RouteLine stations={buildRoute(turn.meta)} durationMs={turn.meta?.duration_ms} />
        </>
      )}
      {turn.status === "error" && (
        <div className="border-l-4 border-line-model pl-4">
          <p>{turn.error}</p>
          <div className="mt-2 flex gap-4 text-sm">
            <button type="button" onClick={onRetry} className="underline underline-offset-4">Reintentar</button>
            {turn.errorStatus === 401 && (
              <button type="button" onClick={onOpenSettings} className="underline underline-offset-4">Abrir Ajustes</button>
            )}
          </div>
        </div>
      )}
    </li>
  );
}
```

- [ ] **Step 2: `Composer.tsx`**

```tsx
import { useState } from "react";

interface Props { disabled: boolean; offline: boolean; onSend: (text: string) => void; onRetryServer: () => void }

export default function Composer({ disabled, offline, onSend, onRetryServer }: Props) {
  const [text, setText] = useState("");
  const submit = () => {
    const value = text.trim();
    if (!value || disabled) return;
    onSend(value);
    setText("");
  };
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); submit(); }}
      className="border-t border-rule p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-12 md:py-5"
    >
      {offline && (
        <p className="mx-auto mb-2 flex max-w-3xl items-center gap-3 text-sm text-mist">
          El servidor no responde.
          <button type="button" onClick={onRetryServer} className="text-porcelain underline underline-offset-4">Reintentar</button>
        </p>
      )}
      <div className="mx-auto flex max-w-3xl items-end gap-3 rounded-2xl border border-rule bg-enamel-2 px-4 py-3 focus-within:border-mist">
        <label htmlFor="msg" className="sr-only">Mensaje para Jarvis</label>
        <textarea
          id="msg"
          rows={1}
          value={text}
          disabled={offline}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); }
          }}
          placeholder="Pídele algo a Jarvis…"
          className="max-h-40 flex-1 resize-none bg-transparent text-base outline-none [field-sizing:content] placeholder:text-mist/70"
        />
        <button
          type="submit"
          disabled={disabled || !text.trim()}
          className="shrink-0 rounded-full bg-line-model px-4 py-2 text-sm font-semibold uppercase tracking-wider disabled:opacity-40"
        >
          Enviar →
        </button>
      </div>
    </form>
  );
}
```

- [ ] **Step 3: `EmptyState.tsx`**

```tsx
const EXAMPLES: { text: string; line: string; hint: string }[] = [
  { text: "Sube el volumen a 50", line: "bg-line-fast", hint: "Atajo · sin modelo" },
  { text: "¿Cuánta RAM estoy usando?", line: "bg-line-fast", hint: "Atajo · sin modelo" },
  { text: "¿Qué ventanas tengo abiertas?", line: "bg-line-model", hint: "Gemini + herramientas" },
];

export default function EmptyState({ onPick, disabled }: { onPick: (t: string) => void; disabled: boolean }) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 pt-6">
      <p className="label">Órdenes de ejemplo</p>
      <ul className="flex flex-col divide-y divide-rule rounded-xl border border-rule">
        {EXAMPLES.map((ex) => (
          <li key={ex.text}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onPick(ex.text)}
              className="flex w-full items-center gap-4 px-5 py-4 text-left hover:bg-enamel-2 disabled:opacity-50"
            >
              <span aria-hidden className={`h-1.5 w-7 rounded-full ${ex.line}`} />
              <span className="flex-1 text-lg">{ex.text}</span>
              <span className="label hidden sm:inline">{ex.hint}</span>
              <span aria-hidden>→</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
```

- [ ] **Step 4: `Alerts.tsx`**

```tsx
import { useState } from "react";
import { api, errorText } from "../lib/api";
import type { Approval } from "../lib/types";

export default function Alerts({ actions, onDecided }: { actions: Approval[]; onDecided: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (actions.length === 0) return null;

  const decide = async (id: string, approve: boolean) => {
    setBusy(id);
    setError(null);
    try {
      await (approve ? api.approve(id) : api.deny(id));
      onDecided();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section aria-label="Avisos de servicio" className="border-b border-rule px-4 py-3 md:px-12">
      <p className="label mb-2 text-line-pending">Avisos · {actions.length} pendiente{actions.length > 1 ? "s" : ""}</p>
      <ul className="flex flex-col gap-2">
        {actions.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-line-pending px-4 py-3">
            <span aria-hidden className="text-line-pending">▲</span>
            <span className="flex-1">{a.description || a.action_type}</span>
            <button type="button" disabled={busy === a.id} onClick={() => decide(a.id, false)}
              className="rounded-full border border-porcelain px-4 py-1.5 text-sm font-semibold">Negar</button>
            <button type="button" disabled={busy === a.id} onClick={() => decide(a.id, true)}
              className="rounded-full bg-line-model px-4 py-1.5 text-sm font-semibold">Aprobar</button>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-2 text-sm text-line-model">{error}</p>}
    </section>
  );
}
```

- [ ] **Step 5: `ChatPanel.tsx`**

```tsx
import { useEffect, useRef } from "react";
import type { useChat } from "../hooks/useChat";
import Composer from "./Composer";
import EmptyState from "./EmptyState";
import Message from "./Message";

interface Props {
  chat: ReturnType<typeof useChat>;
  online: boolean;
  onRetryServer: () => void;
  onOpenSettings: () => void;
}

export default function ChatPanel({ chat, online, onRetryServer, onOpenSettings }: Props) {
  const endRef = useRef<HTMLDivElement>(null);
  const last = chat.turns.at(-1);
  useEffect(() => endRef.current?.scrollIntoView({ block: "end" }), [chat.turns.length, last?.status]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-12" aria-live="polite">
        {chat.turns.length === 0 ? (
          <EmptyState onPick={chat.send} disabled={!online} />
        ) : (
          <ol className="mx-auto flex max-w-3xl flex-col gap-7">
            {chat.turns.map((t) => (
              <Message key={t.id} turn={t} onRetry={() => void chat.retry(t.id)} onOpenSettings={onOpenSettings} />
            ))}
          </ol>
        )}
        <div ref={endRef} />
      </div>
      <Composer disabled={!online || chat.busy} offline={!online} onSend={chat.send} onRetryServer={onRetryServer} />
    </div>
  );
}
```

- [ ] **Step 6: Verificar tipos** — Run: `npx tsc -b` → Expected: sin errores

- [ ] **Step 7: Commit**

```bash
git add web/src/components/Message.tsx web/src/components/Composer.tsx web/src/components/EmptyState.tsx web/src/components/Alerts.tsx web/src/components/ChatPanel.tsx
git commit -m "feat(web): chat panel with route lines, examples and approval alerts"
```

### Tarea B7: Red de dispositivos y fichas (`NetworkMap`, `NodeCard`, `PcControls`, `MobileSheet`)

**Files:** Create los cuatro componentes en `web/src/components/`

- [ ] **Step 1: `NetworkMap.tsx`**

```tsx
import { linkPath, NODES, SERVER, type MapNode, type NodeId } from "../lib/nodes";

interface Props { variant: "map" | "strip"; selected: NodeId; online: boolean; onSelect: (id: NodeId) => void }

function Dot({ node, online, selected }: { node: MapNode; online: boolean; selected: boolean }) {
  const ring = selected ? "ring-2 ring-line-pending ring-offset-2 ring-offset-enamel" : "";
  if (node.interchange) {
    return <span aria-hidden className={`block size-9 rounded-full border-[5px] ${online ? "border-porcelain" : "border-line-model border-dashed"} bg-enamel outline-[3px] outline-porcelain/30 outline ${ring}`} />;
  }
  if (node.phase) {
    return <span aria-hidden className={`block size-5 rounded-full border-2 border-dashed border-line-pending bg-enamel ${ring}`} />;
  }
  return <span aria-hidden className={`block size-5 rounded-full border-4 border-enamel bg-porcelain ${ring}`} />;
}

function nodeLabel(n: MapNode) {
  return n.phase ? `${n.label}, próximamente en la fase ${n.phase}` : n.label;
}

export default function NetworkMap({ variant, selected, online, onSelect }: Props) {
  if (variant === "strip") {
    return (
      <ul aria-label="Red de dispositivos" className="flex items-center overflow-x-auto px-4 py-3">
        {NODES.map((n, i) => (
          <li key={n.id} className="flex shrink-0 items-center">
            {i > 0 && <span aria-hidden className={`h-1 w-6 ${n.phase ? "border-t-4 border-dotted border-line-pending" : "bg-porcelain/70"}`} />}
            <button type="button" onClick={() => onSelect(n.id)} aria-pressed={selected === n.id} aria-label={nodeLabel(n)}
              className="flex flex-col items-center gap-1 px-1.5">
              <Dot node={n} online={online} selected={selected === n.id} />
              <span className="label whitespace-nowrap text-[10px]">{n.label}</span>
            </button>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div aria-label="Red de dispositivos" role="group" className="relative mx-auto aspect-square w-full max-w-[460px]">
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" aria-hidden>
        {NODES.filter((n) => !n.interchange).map((n) => (
          <path
            key={n.id}
            d={linkPath(SERVER, n)}
            fill="none"
            strokeLinecap="round"
            strokeWidth={n.phase ? 1.4 : 2.2}
            strokeDasharray={n.phase ? "2.5 2.5" : online ? undefined : "1 2.2"}
            className={n.phase ? "stroke-line-pending" : online ? "stroke-porcelain" : "stroke-line-model"}
          />
        ))}
      </svg>
      {NODES.map((n) => (
        <button
          key={n.id}
          type="button"
          onClick={() => onSelect(n.id)}
          aria-pressed={selected === n.id}
          aria-label={nodeLabel(n)}
          style={{ left: `${n.x}%`, top: `${n.y}%` }}
          className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5 rounded-lg p-1"
        >
          <Dot node={n} online={online} selected={selected === n.id} />
          <span className="label whitespace-nowrap text-porcelain">{n.label}</span>
          {n.phase && <span className="text-[11px] text-line-pending">fase {n.phase}</span>}
        </button>
      ))}
    </div>
  );
}
```

- [ ] **Step 2: `PcControls.tsx`**

```tsx
import { useState } from "react";
import { api, errorText } from "../lib/api";
import type { PcStatus } from "../lib/types";
import type { usePoll } from "../hooks/usePoll";

function Meter({ label, value, detail }: { label: string; value: number | null; detail?: string }) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="label">{label}</span>
        <span className="text-xl font-semibold">{value == null ? "—" : `${value} %`}</span>
      </div>
      <div className="relative h-1.5 rounded-full bg-rule" aria-hidden>
        {value != null && (
          <>
            <div className="absolute inset-y-0 left-0 rounded-full bg-line-pc transition-[width] duration-500" style={{ width: `${value}%` }} />
            <span className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-line-pc bg-porcelain transition-[left] duration-500" style={{ left: `${value}%` }} />
          </>
        )}
      </div>
      {detail && <p className="mt-1.5 text-xs text-mist">{detail}</p>}
    </div>
  );
}

function Slider({ label, value, onCommit }: { label: string; value: number; onCommit: (v: number) => void }) {
  const [draft, setDraft] = useState<number | null>(null);
  const shown = draft ?? value;
  return (
    <label className="block">
      <span className="mb-2 flex items-baseline justify-between">
        <span className="label">{label}</span>
        <span className="text-xl font-semibold">{shown} %</span>
      </span>
      <input
        type="range" min={0} max={100} step={1} value={shown}
        onChange={(e) => setDraft(Number(e.target.value))}
        onPointerUp={() => { if (draft != null) { onCommit(draft); setDraft(null); } }}
        onKeyUp={() => { if (draft != null) { onCommit(draft); setDraft(null); } }}
        className="w-full accent-[var(--color-line-pc)]"
      />
    </label>
  );
}

export default function PcControls({ poll }: { poll: ReturnType<typeof usePoll<PcStatus>> }) {
  const [error, setError] = useState<string | null>(null);
  const s = poll.data;
  if (poll.error && !s) return <p className="text-mist">{errorText(poll.error)}</p>;
  if (!s) return <p className="text-mist">Leyendo la PC…</p>;

  const apply = async (fn: () => Promise<Partial<PcStatus>>) => {
    setError(null);
    try {
      const patch = await fn();
      poll.setData((prev) => (prev ? { ...prev, ...patch } : prev));
    } catch (err) {
      setError(errorText(err));
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <Meter label="RAM" value={s.ram.percent} detail={`${s.ram.used_gb} de ${s.ram.total_gb} GB`} />
      <Meter label="CPU" value={s.cpu.percent} />
      {s.disk && <Meter label="Disco" value={s.disk.percent} />}
      {s.battery && <Meter label="Batería" value={s.battery.percent} detail={s.battery.plugged ? "Enchufada" : "Con batería"} />}
      <hr className="border-rule" />
      {s.volume ? (
        <div className="flex items-end gap-3">
          <div className="flex-1">
            <Slider label="Volumen" value={s.volume.level} onCommit={(v) => apply(async () => ({ volume: await api.setVolume(v) }))} />
          </div>
          <button
            type="button"
            aria-pressed={s.volume.muted}
            onClick={() => apply(async () => ({ volume: await api.setMute(!s.volume!.muted) }))}
            className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${s.volume.muted ? "border-line-pending text-line-pending line-through" : "border-porcelain"}`}
          >
            {s.volume.muted ? "Silenciado" : "Silenciar"}
          </button>
        </div>
      ) : <p className="text-sm text-mist">Volumen no disponible en este equipo.</p>}
      {s.brightness ? (
        <Slider label="Brillo" value={s.brightness.level} onCommit={(v) => apply(async () => ({ brightness: await api.setBrightness(v) }))} />
      ) : <p className="text-sm text-mist">Brillo no disponible en esta pantalla.</p>}
      {error && <p role="alert" className="text-sm text-line-model">{error}</p>}
    </div>
  );
}
```

- [ ] **Step 3: `NodeCard.tsx`**

```tsx
import type { usePoll } from "../hooks/usePoll";
import { NODES, type NodeId } from "../lib/nodes";
import type { PcStatus } from "../lib/types";
import PcControls from "./PcControls";

interface Props { id: NodeId; pc: ReturnType<typeof usePoll<PcStatus>>; model: string; online: boolean }

export default function NodeCard({ id, pc, model, online }: Props) {
  const node = NODES.find((n) => n.id === id)!;
  const bar = node.phase ? "bg-line-pending" : id === "pc" ? "bg-line-pc" : "bg-porcelain";
  return (
    <section aria-labelledby={`node-${id}`} className="overflow-hidden rounded-xl border border-rule bg-enamel-2">
      <header className="flex items-center gap-3 border-b border-rule px-5 py-4">
        <span aria-hidden className={`h-7 w-1.5 rounded ${bar}`} />
        <h2 id={`node-${id}`} className="text-lg font-extrabold uppercase tracking-[0.08em]">{node.label}</h2>
        {node.phase && (
          <span className="ml-auto rounded-full border border-dashed border-line-pending px-2.5 py-0.5 text-xs text-line-pending">
            Fase {node.phase}
          </span>
        )}
      </header>
      <div className="p-5">
        {id === "pc" ? (
          <PcControls poll={pc} />
        ) : (
          <div className="flex flex-col gap-3 text-mist">
            <p className="text-porcelain">{node.about}</p>
            {id === "server" && (
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                <dt className="label">Estado</dt><dd className={online ? "" : "line-through"}>{online ? "En línea" : "Sin respuesta"}</dd>
                <dt className="label">Modelo</dt><dd>{model || "—"}</dd>
              </dl>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
```

- [ ] **Step 4: `MobileSheet.tsx`** (sube desde abajo con GSAP; solo en celular)

```tsx
import { useRef, type ReactNode } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

export default function MobileSheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    if (!open) return;
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.from(".sheet-panel", { yPercent: 100, duration: 0.32, ease: "power3.out" });
      gsap.from(".sheet-backdrop", { autoAlpha: 0, duration: 0.2 });
    });
    return () => mm.revert();
  }, { scope: root, dependencies: [open] });

  if (!open) return null;
  return (
    <div ref={root} className="fixed inset-0 z-30 md:hidden" role="dialog" aria-modal="true">
      <button type="button" aria-label="Cerrar" onClick={onClose} className="sheet-backdrop absolute inset-0 bg-black/50" />
      <div className="sheet-panel absolute inset-x-0 bottom-0 max-h-[75dvh] overflow-y-auto rounded-t-2xl border-t border-rule bg-enamel p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div aria-hidden className="mx-auto mb-3 h-1 w-10 rounded-full bg-rule" />
        {children}
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Verificar tipos** — Run: `npx tsc -b` → Expected: sin errores

- [ ] **Step 6: Commit**

```bash
git add web/src/components/NetworkMap.tsx web/src/components/NodeCard.tsx web/src/components/PcControls.tsx web/src/components/MobileSheet.tsx
git commit -m "feat(web): device network map, node cards and PC controls"
```

### Tarea B8: Marco, páginas y navegación

**Files:** Create `web/src/components/TopBar.tsx`, `ServicePill.tsx`, `Clock.tsx`, `BottomNav.tsx`, `web/src/pages/PanelPage.tsx`, `web/src/pages/SettingsPage.tsx`; replace `web/src/App.tsx`

- [ ] **Step 1: `ServicePill.tsx` y `Clock.tsx`**

```tsx
// ServicePill.tsx
export default function ServicePill({ online }: { online: boolean }) {
  return (
    <span role="status" className="flex items-center gap-2 text-sm">
      {online ? (
        <span aria-hidden className="h-1.5 w-6 rounded-full bg-line-pc" />
      ) : (
        <span aria-hidden className="w-6 border-t-[3px] border-dashed border-line-model" />
      )}
      <span className={online ? "" : "line-through decoration-line-model decoration-2"}>
        {online ? "Servicio normal" : "Servicio suspendido"}
      </span>
    </span>
  );
}
```

```tsx
// Clock.tsx
import { useEffect, useState } from "react";

const fmt = () => new Date().toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });

export default function Clock({ className = "" }: { className?: string }) {
  const [now, setNow] = useState(fmt);
  useEffect(() => {
    const id = setInterval(() => setNow(fmt()), 15000);
    return () => clearInterval(id);
  }, []);
  return <time className={className}>{now}</time>;
}
```

- [ ] **Step 2: `TopBar.tsx` y `BottomNav.tsx`**

```tsx
// TopBar.tsx
import { modelLabel } from "../lib/route";
import Clock from "./Clock";
import ServicePill from "./ServicePill";

export type Page = "panel" | "ajustes";
export const PAGES: { id: Page; label: string }[] = [
  { id: "panel", label: "Panel" },
  { id: "ajustes", label: "Ajustes" },
];

interface Props { online: boolean; model: string; page: Page; onNavigate: (p: Page) => void }

export default function TopBar({ online, model, page, onNavigate }: Props) {
  return (
    <header className="flex h-16 shrink-0 items-center gap-5 border-b border-rule px-4 md:px-8">
      <span className="text-xl font-extrabold tracking-[0.14em]">JARVIS</span>
      <ServicePill online={online} />
      {model && <span className="label hidden lg:inline">{modelLabel(model)} · {model}</span>}
      <nav aria-label="Principal" className="ml-auto hidden gap-1 md:flex">
        {PAGES.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onNavigate(p.id)}
            aria-current={page === p.id ? "page" : undefined}
            className={`rounded-full px-4 py-2 text-sm font-semibold uppercase tracking-[0.12em] ${
              page === p.id ? "bg-porcelain text-enamel" : "text-mist hover:text-porcelain"
            }`}
          >
            {p.label}
          </button>
        ))}
      </nav>
      <Clock className="label ml-auto md:ml-4" />
    </header>
  );
}
```

```tsx
// BottomNav.tsx
import { PAGES, type Page } from "./TopBar";

export default function BottomNav({ page, onNavigate }: { page: Page; onNavigate: (p: Page) => void }) {
  return (
    <nav aria-label="Principal" className="flex border-t border-rule pb-[env(safe-area-inset-bottom)] md:hidden">
      {PAGES.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => onNavigate(p.id)}
          aria-current={page === p.id ? "page" : undefined}
          className={`flex-1 py-3 text-xs font-semibold uppercase tracking-[0.14em] ${
            page === p.id ? "text-porcelain shadow-[inset_0_3px_0_var(--color-line-model)]" : "text-mist"
          }`}
        >
          {p.label}
        </button>
      ))}
    </nav>
  );
}
```

- [ ] **Step 3: `PanelPage.tsx`**

```tsx
import { useState } from "react";
import Alerts from "../components/Alerts";
import ChatPanel from "../components/ChatPanel";
import MobileSheet from "../components/MobileSheet";
import NetworkMap from "../components/NetworkMap";
import NodeCard from "../components/NodeCard";
import { useChat } from "../hooks/useChat";
import { usePoll } from "../hooks/usePoll";
import { api } from "../lib/api";
import type { NodeId } from "../lib/nodes";

interface Props { online: boolean; model: string; onRetryServer: () => void; onOpenSettings: () => void }

export default function PanelPage({ online, model, onRetryServer, onOpenSettings }: Props) {
  const [selected, setSelected] = useState<NodeId>("pc");
  const [sheetOpen, setSheetOpen] = useState(false);
  const pc = usePoll(api.pcStatus, 5000);
  const approvals = usePoll(api.pendingApprovals, 10000);
  const chat = useChat(model);

  return (
    <div className="grid h-full min-h-0 md:grid-cols-[1fr_minmax(380px,520px)]">
      <section className="flex min-h-0 flex-col md:border-r md:border-rule">
        <div className="border-b border-rule md:hidden">
          <NetworkMap variant="strip" selected={selected} online={online}
            onSelect={(id) => { setSelected(id); setSheetOpen(true); }} />
        </div>
        <Alerts actions={approvals.data?.actions ?? []} onDecided={approvals.refresh} />
        <ChatPanel chat={chat} online={online} onRetryServer={onRetryServer} onOpenSettings={onOpenSettings} />
      </section>
      <aside className="hidden min-h-0 flex-col gap-6 overflow-y-auto p-7 md:flex">
        <p className="label">Red de dispositivos</p>
        <NetworkMap variant="map" selected={selected} online={online} onSelect={setSelected} />
        <NodeCard id={selected} pc={pc} model={model} online={online} />
      </aside>
      <MobileSheet open={sheetOpen} onClose={() => setSheetOpen(false)}>
        <NodeCard id={selected} pc={pc} model={model} online={online} />
      </MobileSheet>
    </div>
  );
}
```

- [ ] **Step 4: `SettingsPage.tsx`**

```tsx
import { useState } from "react";
import { api, errorText, getKey, setKey } from "../lib/api";
import { usePoll } from "../hooks/usePoll";

export default function SettingsPage({ model }: { model: string }) {
  const [key, setKeyDraft] = useState(getKey());
  const [check, setCheck] = useState<{ ok: boolean; text: string } | null>(null);
  const models = usePoll(api.models, 60000);

  const save = async () => {
    setKey(key.trim());
    try {
      await api.info();
      setCheck({ ok: true, text: key.trim() ? "Llave guardada y funcionando." : "Sin llave: funciona porque el servidor no la pide." });
    } catch (err) {
      setCheck({ ok: false, text: errorText(err) });
    }
  };

  return (
    <div className="mx-auto flex h-full max-w-2xl flex-col gap-10 overflow-y-auto px-4 py-8 md:px-0">
      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-extrabold uppercase tracking-[0.08em]">Llave de API</h2>
        <p className="text-mist">Solo hace falta si el servidor tiene <code>OPENJARVIS_API_KEY</code> (por ejemplo, al entrar desde el celular). Se guarda únicamente en este navegador.</p>
        <label htmlFor="key" className="label">Llave</label>
        <input id="key" type="password" autoComplete="off" value={key} onChange={(e) => setKeyDraft(e.target.value)}
          className="rounded-xl border border-rule bg-enamel-2 px-4 py-3 outline-none focus:border-mist" />
        <div className="flex gap-3">
          <button type="button" onClick={save} className="rounded-full bg-line-model px-5 py-2 font-semibold uppercase tracking-wider">Guardar →</button>
          <button type="button" onClick={() => { setKeyDraft(""); setKey(""); setCheck(null); }} className="rounded-full border border-porcelain px-5 py-2 font-semibold uppercase tracking-wider">Borrar</button>
        </div>
        {check && <p role="status" className={check.ok ? "text-line-pc" : "text-line-model"}>{check.text}</p>}
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-extrabold uppercase tracking-[0.08em]">Modelo</h2>
        <p>En uso: <strong>{model || "—"}</strong></p>
        <p className="text-sm text-mist">Se cambia en <code>~/.openjarvis/config.toml</code>. Disponibles:</p>
        <ul className="flex flex-wrap gap-2">
          {(models.data?.data ?? []).map((m) => (
            <li key={m.id} className={`rounded-full border px-3 py-1 text-sm ${m.id === model ? "border-line-model" : "border-rule text-mist"}`}>{m.id}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
```

- [ ] **Step 5: `App.tsx`**

```tsx
import { useState } from "react";
import BottomNav from "./components/BottomNav";
import TopBar, { type Page } from "./components/TopBar";
import { usePoll } from "./hooks/usePoll";
import { api } from "./lib/api";
import PanelPage from "./pages/PanelPage";
import SettingsPage from "./pages/SettingsPage";

export default function App() {
  const [page, setPage] = useState<Page>("panel");
  const health = usePoll(api.health, 15000);
  const info = usePoll(api.info, 60000);
  const online = !health.error && health.data?.status === "ok";
  const model = info.data?.model ?? "";

  return (
    <div className="flex h-dvh flex-col">
      <TopBar online={online} model={model} page={page} onNavigate={setPage} />
      <main className="min-h-0 flex-1">
        {page === "panel" ? (
          <PanelPage online={online} model={model}
            onRetryServer={() => { void health.refresh(); void info.refresh(); }}
            onOpenSettings={() => setPage("ajustes")} />
        ) : (
          <SettingsPage model={model} />
        )}
      </main>
      <BottomNav page={page} onNavigate={setPage} />
    </div>
  );
}
```

- [ ] **Step 6: Verificar todo** — Run: `npx tsc -b; npx vitest run; npm run build` → Expected: sin errores, todas las pruebas PASS, `dist/` generado

- [ ] **Step 7: Probar en vivo con el servidor**

Con el servidor reiniciado tras la Parte A (`scripts\windows\stop-jarvis.ps1` y luego `Start-ScheduledTask 'Jarvis - servidor'`), arrancar `npm run dev` en segundo plano y abrir `http://127.0.0.1:5173/` en el panel del navegador. Comprobar: píldora "Servicio normal"; medidores con valores; "Sube el volumen a 50" responde por **Atajo** (línea azul) en menos de 1 s; "¿Qué ventanas tengo abiertas?" pasa por **Gemini** con estación "Ventanas". Restaurar después el volumen al 64 % silenciado.

- [ ] **Step 8: Commit**

```bash
git add web/src
git commit -m "feat(web): panel and settings pages with top and bottom navigation"
```

---

# Parte C — Conectar, revisar y documentar

### Tarea C1: Servir el panel compilado desde `jarvis serve`

- [ ] **Step 1:** `cd web; npm run build`
- [ ] **Step 2:** Reiniciar el servidor: `scripts\windows\stop-jarvis.ps1` y `Start-ScheduledTask -TaskName 'Jarvis - servidor'`.
- [ ] **Step 3:** Verificar: `Invoke-WebRequest http://127.0.0.1:8000/ -UseBasicParsing` contiene `<div id="root">`; `http://127.0.0.1:8000/v1/pc/status` devuelve JSON; `Get-NetTCPConnection -LocalPort 8000 -State Listen` sigue en `127.0.0.1`.
- [ ] **Step 4:** Cambiar el acceso directo del escritorio para que abra el panel: crear `scripts/windows/jarvis-panel.cmd` con

```bat
@echo off
start "" http://127.0.0.1:8000/
```

y apuntar `Jarvis.lnk` a ese archivo (mismo código de `WScript.Shell` usado antes, `TargetPath` = la ruta del `.cmd`). Mantener `jarvis-chat.cmd` como alternativa de terminal.
- [ ] **Step 5: Commit**

```bash
git add scripts/windows/jarvis-panel.cmd
git commit -m "feat(scripts): desktop launcher opens the web panel"
```

### Tarea C2: Revisión de impeccable

- [ ] **Step 1:** Capturas y chequeo del primer viewport:

```powershell
& $env:USERPROFILE\.claude\skills\impeccable\scripts\impeccable.cmd first-viewport http://127.0.0.1:8000/ --thesis "main" --action "#msg" --capture .impeccable/review
& $env:USERPROFILE\.claude\skills\impeccable\scripts\impeccable.cmd detect --json web/src
```

Expected: `.impeccable/review/desktop.png` y `mobile.png`; abrir ambas y confirmar que muestran el panel completo, sin regiones en blanco.
- [ ] **Step 2:** Corregir en un solo lote lo mecánico que reporte `detect`.
- [ ] **Step 3:** Lanzar el agente `impeccable-finish-reviewer` (contexto nuevo) con: el pedido original, las respuestas confirmadas, `web/src`, las capturas, el contrato de dirección del spec, los hallazgos de `detect`, el tablero y la imagen hero de `.impeccable/reference/`, el boceto `.impeccable/mocks/decision/challenger-transit.html` como referencia de crítica, la ruta de `craft-floor.md` y la línea "code-led; sin generación de imágenes".
- [ ] **Step 4:** Actuar según la palabra que devuelva (`ship` / `fix` / `rebuild` / `recapture`), con a lo sumo una ronda de correcciones antes de consultar al usuario. Cada lote de correcciones: `npm run build`, recapturar y commit `fix(web): …`.

### Tarea C3: DESIGN.md y handoff

- [ ] **Step 1:** Lanzar el agente `impeccable-documenter` con la raíz del proyecto, `web/src`, el contrato de dirección, `PRODUCT.md` y la regla "DESIGN.md nuevo". Verificar que crea `DESIGN.md` con tokens y `.impeccable/design.json`.
- [ ] **Step 2:** Actualizar la sección 9 de `docs/HANDOFF.md` (y `docs/HANDOFF.private.md`): panel web hecho, cómo abrirlo (`http://127.0.0.1:8000/`, acceso directo), endpoints `/v1/pc/*`, el atajo en el servidor, `JARVIS_WEB_DIR`, y los siguientes pasos (Historial; voz en la fase 2).
- [ ] **Step 3:** Pruebas completas una vez: `uv run --no-sync pytest tests/server tests/tools tests/test_fastpath.py -q` y `cd web; npx vitest run`. Reportar cualquier falla que no sea de las ya conocidas.
- [ ] **Step 4: Commit**

```bash
git add DESIGN.md docs/HANDOFF.md
git commit -m "docs: DESIGN.md for the Jarvis panel and handoff update"
```
