"""Contrato del atajo sin LLM (openjarvis.fastpath)."""

from unittest.mock import MagicMock, patch

import pytest

from openjarvis.fastpath import (
    FastCommand,
    FastResult,
    match,
    normalize,
    run,
    run_with_tool,
)


def test_normalize():
    assert normalize("¿Cuánta RAM estoy usando?") == "cuanta ram estoy usando"
    assert normalize("  Sube   el VOLUMEN al 50%!! ") == "sube el volumen al 50%"


# ── Lo que el atajo DEBE reconocer ────────────────────────────────
@pytest.mark.parametrize(
    ("frase", "esperado"),
    [
        (
            "sube el volumen a 50",
            FastCommand("system_volume", {"action": "set", "level": 50}),
        ),
        (
            "pon el volumen al 30%",
            FastCommand("system_volume", {"action": "set", "level": 30}),
        ),
        ("volumen 80", FastCommand("system_volume", {"action": "set", "level": 80})),
        ("sube el volumen", FastCommand("system_volume", {"action": "up"})),
        ("baja el volumen", FastCommand("system_volume", {"action": "down"})),
        ("silencia", FastCommand("system_volume", {"action": "mute"})),
        ("quita el silencio", FastCommand("system_volume", {"action": "unmute"})),
        (
            "brillo al 40",
            FastCommand("screen_brightness", {"action": "set", "level": 40}),
        ),
        ("baja el brillo", FastCommand("screen_brightness", {"action": "down"})),
        ("cuanta ram estoy usando?", FastCommand("system_status")),
        ("como esta la bateria", FastCommand("system_status")),
    ],
)
def test_match_reconoce(frase, esperado):
    assert match(normalize(frase)) == esperado


# ── Lo que DEBE ir al LLM (None) ──────────────────────────────────
@pytest.mark.parametrize(
    "frase",
    [
        "que hora es",
        "sube el volumen y dime un chiste",
        "cuentame algo sobre la memoria de los elefantes",
        "minimiza spotify",
        "",
    ],
)
def test_match_rechaza(frase):
    assert match(normalize(frase)) is None


# ── run(): ejecuta la herramienta solo si hubo match ──────────────
def test_run_sin_match_devuelve_none():
    with patch("openjarvis.fastpath.match", return_value=None):
        assert run("lo que sea") is None


def test_run_ejecuta_herramienta():
    fake_result = MagicMock(success=True, content="Volume: 50%")
    fake_tool = MagicMock()
    fake_tool.return_value.execute.return_value = fake_result
    cmd = FastCommand("system_volume", {"action": "set", "level": 50})
    with (
        patch("openjarvis.fastpath.match", return_value=cmd),
        patch("openjarvis.tools.os_control.SystemVolumeTool", fake_tool),
    ):
        assert run("sube el volumen a 50") == "Volume: 50%"
    fake_tool.return_value.execute.assert_called_once_with(action="set", level=50)


def test_run_si_falla_la_herramienta_cede_al_llm():
    fake_tool = MagicMock()
    fake_tool.return_value.execute.return_value = MagicMock(success=False)
    with (
        patch("openjarvis.fastpath.match", return_value=FastCommand("system_status")),
        patch("openjarvis.tools.os_control.SystemStatusTool", fake_tool),
    ):
        assert run("ram") is None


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
