"""Atajo sin LLM para órdenes cortas de control de la PC.

Una frase como "sube el volumen a 50" no necesita un modelo de lenguaje: se
reconoce con reglas, se ejecuta la herramienta de ``os_control`` y se responde
en menos de un segundo. Todo lo que no se reconozca sigue al agente normal
(LLM local o Claude).

Regla de oro: ante la duda, ``match`` devuelve ``None``. Un falso negativo
solo cuesta unos segundos de LLM; un falso positivo ejecuta algo que el
usuario no pidió.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass, field
from typing import Any, Dict, Optional


@dataclass(frozen=True)
class FastCommand:
    """Orden reconocida: qué herramienta llamar y con qué parámetros."""

    tool: str
    params: Dict[str, Any] = field(default_factory=dict)


def normalize(text: str) -> str:
    """Minúsculas, sin acentos ni signos, espacios simples.

    "¿Cuánta RAM estoy usando?" -> "cuanta ram estoy usando"
    """
    text = unicodedata.normalize("NFKD", text.lower())
    text = "".join(c for c in text if not unicodedata.combining(c))
    text = re.sub(r"[^\w%\s]", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def match(text: str) -> Optional[FastCommand]:
    """Reconoce una orden directa o devuelve ``None`` para que decida el LLM.

    Recibe el texto YA normalizado (ver ``normalize``). Herramientas y
    parámetros disponibles (ver ``tools/os_control.py``):

    - ``system_status``: sin parámetros (CPU, RAM, disco, batería).
    - ``system_volume``: ``action`` en get|set|up|down|mute|unmute;
      ``level`` 0-100 solo con ``set``.
    - ``screen_brightness``: ``action`` en get|set|up|down;
      ``level`` 0-100 solo con ``set``.

    ``window_manager`` queda fuera a propósito: elegir la ventana correcta
    por título es ambiguo y mejor lo resuelve el LLM.

    Las pruebas de ``tests/test_fastpath.py`` definen lo mínimo que debe
    reconocer y lo que debe rechazar.
    """
    words = text.split()
    # Frases largas o compuestas ("sube el volumen y dime un chiste") son
    # para el LLM: el atajo solo atiende órdenes cortas y de una sola cosa.
    if not words or len(words) > 8 or _COMPOUND & set(words):
        return None

    # Volumen. "quita el silencio" va antes que "silencia": ambas contienen
    # la raíz "silenci" y la de quitar ganaría la carrera al revés.
    if _UNMUTE.search(text):
        return FastCommand("system_volume", {"action": "unmute"})
    if _MUTE.search(text):
        return FastCommand("system_volume", {"action": "mute"})
    for word, tool in (("volumen", "system_volume"), ("brillo", "screen_brightness")):
        if word in words:
            return _level_command(tool, text)

    # Estado del sistema. "memoria" solo cuenta junto a uso/libre, para no
    # confundir "la memoria de los elefantes" con la RAM.
    if _STATUS.search(text) or ("memoria" in words and _USAGE & set(words)):
        return FastCommand("system_status")
    return None


_COMPOUND = {"y", "luego", "despues", "tambien", "ademas"}
_USAGE = {"uso", "usando", "usado", "libre", "ocupada", "queda"}
_UNMUTE = re.compile(
    r"\b(quita\w*|desactiva\w*)\s+(el\s+)?silencio\b|\bdesilencia|\bunmute\b"
)
_MUTE = re.compile(r"\bsilencia\w*\b|\bmute\b|\bcalla\w*\b")
_STATUS = re.compile(r"\b(ram|cpu|procesador|bateria|disco)\b")
_NUMBER = re.compile(r"\b(\d{1,3})\s*%?")
_UP = re.compile(r"\b(sube|subele|aumenta|mas)\b")
_DOWN = re.compile(r"\b(baja|bajale|reduce|disminuye|menos)\b")


def _level_command(tool: str, text: str) -> Optional[FastCommand]:
    """Número -> set; sube/baja sin número -> up/down; si no, que decida el LLM."""
    number = _NUMBER.search(text)
    if number:
        return FastCommand(
            tool, {"action": "set", "level": min(int(number.group(1)), 100)}
        )
    if _UP.search(text):
        return FastCommand(tool, {"action": "up"})
    if _DOWN.search(text):
        return FastCommand(tool, {"action": "down"})
    return None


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
    """Como :func:`run_with_tool`, pero solo el texto (lo usa ``jarvis ask``)."""
    result = run_with_tool(text)
    return result.content if result else None
