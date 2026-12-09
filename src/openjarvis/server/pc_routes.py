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
    """Ejecuta una herramienta de ``os_control``.

    Es el punto único que las pruebas sustituyen.
    """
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
